'use server';

import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { goals } from '@/lib/db/schema';
import { isForeignKeyViolation } from '@/lib/utils/db-errors';
import { GoalSchema } from '@/lib/validations/life';
import { fail, field, invalid, refreshPlan, userAction } from './shared';

export const createGoalAction = userAction('createGoal', async (userId, form) => {
  const parsed = GoalSchema.safeParse({
    area: field(form, 'area'),
    title: field(form, 'title'),
    description: field(form, 'description'),
    targetDate: field(form, 'targetDate'),
    priority: field(form, 'priority'),
    targetValue: field(form, 'targetValue'),
    targetUnit: field(form, 'targetUnit'),
  });
  if (!parsed.success) return invalid(parsed.error);
  await db.insert(goals).values({ userId, ...parsed.data });
  refreshPlan();
  return { success: 'Goal created.' };
});

export const editGoalAction = userAction('editGoal', async (userId, form) => {
  const id = z.uuid().safeParse(form.get('id'));
  if (!id.success) return fail('Goal not found.');
  const [current] = await db
    .select()
    .from(goals)
    .where(and(eq(goals.userId, userId), eq(goals.id, id.data)))
    .limit(1);
  if (!current) return fail('Goal not found.');
  const keep = (key: string, saved: string | number | null) =>
    form.has(key) ? field(form, key) : String(saved ?? '');
  const parsed = GoalSchema.safeParse({
    area: keep('area', current.area),
    title: keep('title', current.title),
    description: keep('description', current.description),
    targetDate: keep('targetDate', current.targetDate),
    priority: keep('priority', current.priority),
    targetValue: keep('targetValue', current.targetValue),
    targetUnit: keep('targetUnit', current.targetUnit),
  });
  const status = z
    .enum(['active', 'paused', 'completed', 'cancelled'])
    .safeParse(form.has('status') ? form.get('status') : current.status);
  if (!parsed.success) return invalid(parsed.error);
  if (!status.success) return invalid(status.error);
  await db
    .update(goals)
    .set({ ...parsed.data, status: status.data, updatedAt: new Date() })
    .where(and(eq(goals.userId, userId), eq(goals.id, id.data)));
  refreshPlan();
  return { success: 'Goal saved.' };
});

export const deleteGoalAction = userAction('deleteGoal', async (userId, form) => {
  const id = z.uuid().safeParse(form.get('id'));
  if (!id.success) return fail('Goal not found.');

  try {
    const deleted = await db
      .delete(goals)
      .where(and(eq(goals.userId, userId), eq(goals.id, id.data)))
      .returning({ id: goals.id });
    if (!deleted.length) return fail('Goal not found.');
  } catch (error) {
    // Foreign keys refuse the delete while tasks, projects or schedule use the goal.
    if (!isForeignKeyViolation(error)) throw error;
    return fail(
      'This goal has linked work. Reassign its tasks, projects, or schedule before deleting it.',
    );
  }

  refreshPlan();
  return { success: 'Goal deleted.' };
});

export const setGoalArchiveAction = userAction('setGoalArchive', async (userId, form) => {
  const parsed = z
    .object({ id: z.uuid(), archive: z.enum(['yes', 'no']) })
    .safeParse({ id: form.get('id'), archive: form.get('archive') });
  if (!parsed.success) return invalid(parsed.error);
  if (parsed.data.archive === 'yes' && form.get('confirm') !== 'yes')
    return fail('Confirm archiving this goal.');
  const changed = await db
    .update(goals)
    .set({ archivedAt: parsed.data.archive === 'yes' ? new Date() : null, updatedAt: new Date() })
    .where(and(eq(goals.userId, userId), eq(goals.id, parsed.data.id)))
    .returning({ id: goals.id });
  if (!changed.length) return fail('Goal not found.');
  refreshPlan();
  return { success: parsed.data.archive === 'yes' ? 'Goal archived.' : 'Goal restored.' };
});

export const updateGoalStatusAction = userAction('updateGoalStatus', async (userId, form) => {
  const parsed = z
    .object({ id: z.uuid(), status: z.enum(['active', 'paused', 'completed', 'cancelled']) })
    .safeParse({ id: form.get('id'), status: form.get('status') });
  if (!parsed.success) return invalid(parsed.error);
  const changed = await db
    .update(goals)
    .set({ status: parsed.data.status, updatedAt: new Date() })
    .where(and(eq(goals.userId, userId), eq(goals.id, parsed.data.id)))
    .returning({ id: goals.id });
  if (!changed.length) return fail('Goal not found.');
  refreshPlan();
  return { success: 'Goal updated.' };
});
