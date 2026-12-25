'use server';

import { and, eq, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { mealLogs, mealTemplates, userSettings, users } from '@/lib/db/schema';
import { getUserSettings } from '@/lib/dal/user-settings';
import { getTodayInTimezone, toDateString } from '@/lib/utils/date';
import { assertEditableDate } from '@/lib/utils/editable-date';
import { UserFacingError } from '@/lib/utils/user-facing-error';
import { calendarDate, text } from '@/lib/validations/common';
import { runAction } from './run-action';
import { refresh, userAction, type LifeActionState } from './shared';

export type NutritionActionState = LifeActionState;
const optionalNumber = (max: number) =>
  z.union([z.literal(''), z.coerce.number().int().min(0).max(max)]);
const mealInput = z.object({
  id: z.union([z.uuid(), z.literal('')]),
  name: text().min(1).max(100),
  notes: text().max(500),
  preferredTime: z.union([z.literal(''), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)]),
  plannedCalories: optionalNumber(6000),
  plannedProtein: optionalNumber(400),
  plannedCarbs: optionalNumber(1000),
  plannedFat: optionalNumber(500),
  active: z.boolean(),
});

const refreshNutrition = () => refresh('/dashboard', '/today', '/settings', '/review');

export const saveMealTemplateAction = userAction('saveMealTemplate', async (userId, form) => {
  const parsed = mealInput.safeParse({
    id: form.get('id') ?? '',
    name: form.get('name'),
    notes: form.get('notes') ?? '',
    preferredTime: form.get('preferredTime') ?? '',
    plannedCalories: form.get('plannedCalories') ?? '',
    plannedProtein: form.get('plannedProtein') ?? '',
    plannedCarbs: form.get('plannedCarbs') ?? '',
    plannedFat: form.get('plannedFat') ?? '',
    active: form.get('active') === 'on',
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check meal details.' };
  const input = parsed.data;
  const values = {
    name: input.name,
    notes: input.notes || null,
    preferredTime: input.preferredTime || null,
    plannedCalories: input.plannedCalories === '' ? null : input.plannedCalories,
    plannedProtein: input.plannedProtein === '' ? null : input.plannedProtein,
    plannedCarbs: input.plannedCarbs === '' ? null : input.plannedCarbs,
    plannedFat: input.plannedFat === '' ? null : input.plannedFat,
    active: input.active,
    updatedAt: new Date(),
  };
  if (input.id) {
    const [updated] = await db
      .update(mealTemplates)
      .set(values)
      .where(and(eq(mealTemplates.id, input.id), eq(mealTemplates.userId, userId)))
      .returning({ id: mealTemplates.id });
    if (!updated) return { error: 'Meal not found.' };
  } else {
    const added = await db.transaction(async (tx) => {
      // Lock the user, so two requests cannot both take the last slot.
      await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
      const [{ count }] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(mealTemplates)
        .where(eq(mealTemplates.userId, userId));
      if (count >= 6) return false;
      await tx.insert(mealTemplates).values({ userId, ...values, sortOrder: count });
      return true;
    });
    if (!added) return { error: 'Keep the checklist to six meals or fewer.' };
  }
  refreshNutrition();
  return { success: 'Meal plan saved.' };
});

export const setNutritionEnabledAction = userAction('setNutritionEnabled', async (userId, form) => {
  const enabled = form.get('enabled');
  if (enabled !== 'true' && enabled !== 'false') return { error: 'Choose a valid setting.' };
  await db
    .insert(userSettings)
    .values({ userId, nutritionEnabled: enabled === 'true' })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: { nutritionEnabled: enabled === 'true' },
    });
  refreshNutrition();
  return {
    success:
      enabled === 'true'
        ? 'Nutrition checklist enabled.'
        : 'Nutrition checklist paused; history kept.',
  };
});

/** Check that a meal belongs to the user and that its day may still change. */
async function assertMealDay(userId: string, mealId: string, date: string) {
  if (!z.uuid().safeParse(mealId).success || !calendarDate.safeParse(date).success)
    throw new UserFacingError('Invalid meal entry.');
  const [meal] = await db
    .select({ id: mealTemplates.id })
    .from(mealTemplates)
    .where(and(eq(mealTemplates.id, mealId), eq(mealTemplates.userId, userId)))
    .limit(1);
  if (!meal) throw new UserFacingError('Meal not found.');
  const settings = await getUserSettings(userId);
  if (!settings.nutritionEnabled)
    throw new UserFacingError('Enable the nutrition checklist in Settings first.');
  assertEditableDate(date, toDateString(getTodayInTimezone(settings.timezone)));
}

const logFor = (userId: string, mealId: string, date: string) =>
  and(eq(mealLogs.userId, userId), eq(mealLogs.mealId, mealId), eq(mealLogs.date, date));

export async function setMealStatusAction(
  mealId: string,
  date: string,
  status: string,
): Promise<NutritionActionState> {
  return runAction<NutritionActionState>('setMealStatus', async () => {
    const userId = (await requireUser()).id;
    if (!['followed', 'not_followed', 'missed', 'not_recorded'].includes(status))
      return { error: 'Invalid meal entry.' };
    await assertMealDay(userId, mealId, date);
    if (status === 'not_recorded') {
      // Keep the row only while it still holds actual amounts.
      const amounts = [
        mealLogs.actualCalories,
        mealLogs.actualProtein,
        mealLogs.actualCarbs,
        mealLogs.actualFat,
      ];
      const log = logFor(userId, mealId, date);
      await db.delete(mealLogs).where(and(log, ...amounts.map((amount) => isNull(amount))));
      await db.update(mealLogs).set({ status: null, updatedAt: new Date() }).where(log);
    } else {
      await db
        .insert(mealLogs)
        .values({ userId, mealId, date, status })
        .onConflictDoUpdate({
          target: [mealLogs.mealId, mealLogs.date],
          set: { status, updatedAt: new Date() },
        });
    }
    refreshNutrition();
    return { success: 'Meal status saved.' };
  });
}

const actualMealInput = z.object({
  actualCalories: optionalNumber(6000),
  actualProtein: optionalNumber(400),
  actualCarbs: optionalNumber(1000),
  actualFat: optionalNumber(500),
});

export async function saveMealActualAction(
  mealId: string,
  date: string,
  form: FormData,
): Promise<NutritionActionState> {
  return runAction<NutritionActionState>('saveMealActual', async () => {
    const userId = (await requireUser()).id;
    const parsed = actualMealInput.safeParse({
      actualCalories: form.get('actualCalories') ?? '',
      actualProtein: form.get('actualProtein') ?? '',
      actualCarbs: form.get('actualCarbs') ?? '',
      actualFat: form.get('actualFat') ?? '',
    });
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check meal amounts.' };
    await assertMealDay(userId, mealId, date);
    const orNull = (value: number | '') => (value === '' ? null : value);
    const amounts = {
      actualCalories: orNull(parsed.data.actualCalories),
      actualProtein: orNull(parsed.data.actualProtein),
      actualCarbs: orNull(parsed.data.actualCarbs),
      actualFat: orNull(parsed.data.actualFat),
    };
    if (Object.values(amounts).every((amount) => amount === null)) {
      const log = logFor(userId, mealId, date);
      await db.delete(mealLogs).where(and(log, isNull(mealLogs.status)));
      await db
        .update(mealLogs)
        .set({ ...amounts, updatedAt: new Date() })
        .where(log);
    } else {
      await db
        .insert(mealLogs)
        .values({ userId, mealId, date, status: null, ...amounts })
        .onConflictDoUpdate({
          target: [mealLogs.mealId, mealLogs.date],
          set: { ...amounts, updatedAt: new Date() },
        });
    }
    refreshNutrition();
    return { success: 'Actual amounts saved.' };
  });
}
