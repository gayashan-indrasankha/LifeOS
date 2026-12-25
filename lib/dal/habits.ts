import { cache } from 'react';
import { eq, and, asc, gt, gte, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { dayPlans, habitScheduleRevisions, habits, lifeOsSeedItems } from '@/lib/db/schema';
import type { HabitCreateInput, HabitUpdateInput } from '@/lib/validations/habit';
import { habitRuleOn } from '@/lib/analytics/habit-month-progress';
import { UserFacingError } from '@/lib/utils/user-facing-error';

// Deduplicate within one server render only; mutations and other devices always
// read fresh data on the next request.
export const getHabitScheduleRevisions = cache(async (userId: string) =>
  db.select().from(habitScheduleRevisions).where(eq(habitScheduleRevisions.userId, userId)),
);

async function withRevisions(userId: string, activeOnly: boolean) {
  const [rows, revisions] = await Promise.all([
    db
      .select()
      .from(habits)
      .where(
        activeOnly
          ? and(eq(habits.userId, userId), eq(habits.archived, false))
          : eq(habits.userId, userId),
      )
      .orderBy(asc(habits.sortOrder), asc(habits.createdAt)),
    getHabitScheduleRevisions(userId),
  ]);
  const revisionsByHabit = new Map<string, typeof revisions>();
  for (const revision of revisions) {
    const group = revisionsByHabit.get(revision.habitId) ?? [];
    group.push(revision);
    revisionsByHabit.set(revision.habitId, group);
  }
  return rows.map((habit) => ({
    ...habit,
    scheduleRevisions: revisionsByHabit.get(habit.id) ?? [],
  }));
}

export const getHistoricalHabitsByUser = (userId: string) => withRevisions(userId, false);

/**
 * Get all active (non-archived) habits for a user, ordered by sort_order.
 */
export const getActiveHabitsByUser = (userId: string) => withRevisions(userId, true);

/**
 * Get all habits (including archived) for a user.
 */
export async function getAllHabitsByUser(userId: string) {
  return db
    .select()
    .from(habits)
    .where(eq(habits.userId, userId))
    .orderBy(asc(habits.archived), asc(habits.sortOrder), asc(habits.createdAt));
}

/**
 * Get a single habit by ID, scoped to the user.
 */
export async function getHabitByIdAndUser(habitId: string, userId: string) {
  if (!z.uuid().safeParse(habitId).success) return null;
  const [result, revisions] = await Promise.all([
    db
      .select()
      .from(habits)
      .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
      .limit(1),
    db
      .select()
      .from(habitScheduleRevisions)
      .where(
        and(eq(habitScheduleRevisions.habitId, habitId), eq(habitScheduleRevisions.userId, userId)),
      ),
  ]);
  if (!result[0]) return null;
  return { ...result[0], scheduleRevisions: revisions };
}

/**
 * Create a new habit for a user.
 */
export async function createHabit(userId: string, input: HabitCreateInput) {
  return db.transaction(async (tx) => {
    const [habit] = await tx
      .insert(habits)
      .values({
        userId,
        name: input.name,
        description: input.description || null,
        icon: input.icon || null,
        category: input.category || null,
        monthlyTarget: input.monthlyTarget,
        schedule: input.schedule,
        startDate: input.startDate,
        endDate: input.endDate || null,
      })
      .returning();
    await tx.insert(habitScheduleRevisions).values({
      userId,
      habitId: habit.id,
      effectiveDate: input.startDate,
      schedule: input.schedule,
      startDate: input.startDate,
      endDate: input.endDate || null,
      status: 'active',
    });
    return habit;
  });
}

/**
 * Update an existing habit (scoped to user).
 */
export async function updateHabit(
  habitId: string,
  userId: string,
  input: HabitUpdateInput,
  effectiveDate: string,
) {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(habits)
      .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
      .for('update');
    if (!existing || existing.archived) return null;
    const scheduleRevisions = await tx
      .select()
      .from(habitScheduleRevisions)
      .where(
        and(eq(habitScheduleRevisions.habitId, habitId), eq(habitScheduleRevisions.userId, userId)),
      );
    // Compare with the rule in force on that day. The habit row already holds
    // the last planned schedule, which may only start later.
    const rule = habitRuleOn({ ...existing, scheduleRevisions }, effectiveDate) ?? existing;
    const schedule = input.schedule ?? rule.schedule;
    const startDate = input.startDate ?? rule.startDate;
    const endDate = input.endDate === undefined ? (rule.endDate ?? null) : input.endDate || null;
    const scheduleChanged =
      schedule !== rule.schedule ||
      startDate !== rule.startDate ||
      endDate !== (rule.endDate ?? null);
    if (scheduleChanged) {
      // The newest decision replaces changes that were planned for later days.
      await tx
        .delete(habitScheduleRevisions)
        .where(
          and(
            eq(habitScheduleRevisions.habitId, habitId),
            eq(habitScheduleRevisions.userId, userId),
            gt(habitScheduleRevisions.effectiveDate, effectiveDate),
          ),
        );
      await tx
        .insert(habitScheduleRevisions)
        .values({
          userId,
          habitId,
          effectiveDate,
          schedule,
          startDate,
          endDate,
          status: 'active',
        })
        .onConflictDoUpdate({
          target: [habitScheduleRevisions.habitId, habitScheduleRevisions.effectiveDate],
          set: { schedule, startDate, endDate, status: 'active', source: 'recorded' },
        });
    }
    const [updated] = await tx
      .update(habits)
      .set({
        name: input.name,
        monthlyTarget: input.monthlyTarget,
        ...(scheduleChanged ? { schedule, startDate, endDate } : {}),
        ...(input.description !== undefined ? { description: input.description || null } : {}),
        ...(input.icon !== undefined ? { icon: input.icon || null } : {}),
        ...(input.category !== undefined ? { category: input.category || null } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
      .returning();
    return updated;
  });
}

/**
 * Archive (soft-delete) a habit.
 */
async function setArchived(
  habitId: string,
  userId: string,
  archived: boolean,
  effectiveDate: string,
) {
  return db.transaction(async (tx) => {
    const [habit] = await tx
      .select()
      .from(habits)
      .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
      .for('update');
    if (!habit) return null;
    if (habit.archived === archived) return habit;
    const revisions = await tx
      .select()
      .from(habitScheduleRevisions)
      .where(
        and(eq(habitScheduleRevisions.habitId, habitId), eq(habitScheduleRevisions.userId, userId)),
      );
    const current = habitRuleOn({ ...habit, scheduleRevisions: revisions }, effectiveDate);
    const schedule = current?.schedule ?? habit.schedule;
    const startDate = current?.startDate ?? habit.startDate;
    const endDate = current?.endDate ?? habit.endDate;
    await tx
      .insert(habitScheduleRevisions)
      .values({
        userId,
        habitId,
        effectiveDate,
        schedule,
        startDate,
        endDate,
        status: archived ? 'archived' : 'active',
      })
      .onConflictDoUpdate({
        target: [habitScheduleRevisions.habitId, habitScheduleRevisions.effectiveDate],
        set: { status: archived ? 'archived' : 'active' },
      });
    await tx
      .update(habitScheduleRevisions)
      .set({ status: archived ? 'archived' : 'active' })
      .where(
        and(
          eq(habitScheduleRevisions.habitId, habitId),
          eq(habitScheduleRevisions.userId, userId),
          gte(habitScheduleRevisions.effectiveDate, effectiveDate),
        ),
      );
    const [updated] = await tx
      .update(habits)
      .set({ archived, updatedAt: new Date() })
      .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
      .returning();
    return updated;
  });
}

export const archiveHabit = (habitId: string, userId: string, effectiveDate: string) =>
  setArchived(habitId, userId, true, effectiveDate);

/**
 * Unarchive a habit.
 */
export const unarchiveHabit = (habitId: string, userId: string, effectiveDate: string) =>
  setArchived(habitId, userId, false, effectiveDate);

/** Permanently remove an owned habit and its history. Preserve preset deletion intent. */
export async function deleteHabit(habitId: string, userId: string) {
  return db.transaction(async (tx) => {
    const [habit] = await tx
      .select({ id: habits.id, templateKey: habits.templateKey })
      .from(habits)
      .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
      .limit(1);
    if (!habit) return null;

    await tx
      .update(dayPlans)
      .set({ minimumHabitId: null, updatedAt: new Date() })
      .where(and(eq(dayPlans.userId, userId), eq(dayPlans.minimumHabitId, habitId)));
    if (habit.templateKey) {
      await tx
        .insert(lifeOsSeedItems)
        .values({ userId, itemType: 'Habit', templateKey: habit.templateKey })
        .onConflictDoNothing();
    }
    const [deleted] = await tx
      .delete(habits)
      .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
      .returning({ id: habits.id });
    return deleted ?? null;
  });
}

/**
 * Reorder habits by updating sort_order.
 */
export async function reorderHabits(userId: string, orderedIds: string[]) {
  const ids = new Set(orderedIds);
  if (ids.size !== orderedIds.length)
    throw new UserFacingError('Invalid habit order. Refresh and try again.');
  await db.transaction(async (tx) => {
    const owned = await tx
      .select({ id: habits.id })
      .from(habits)
      .where(and(eq(habits.userId, userId), eq(habits.archived, false)));
    if (owned.length !== orderedIds.length || owned.some(({ id }) => !ids.has(id)))
      throw new UserFacingError('Invalid habit order. Refresh and try again.');
    if (!orderedIds.length) return;
    // One parameterized update instead of a network round trip for every habit.
    const order = sql`case ${habits.id} ${sql.join(
      orderedIds.map((id, index) => sql`when ${id}::uuid then ${index}::integer`),
      sql` `,
    )} end`;
    await tx
      .update(habits)
      .set({ sortOrder: order, updatedAt: new Date() })
      .where(and(eq(habits.userId, userId), inArray(habits.id, orderedIds)));
  });
}
