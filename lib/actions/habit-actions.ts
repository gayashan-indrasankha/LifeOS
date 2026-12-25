'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth/session';
import { todayFor } from '@/lib/dal/user-settings';
import { UserFacingError } from '@/lib/utils/user-facing-error';
import { calendarDate } from '@/lib/validations/common';
import { HabitCreateSchema, HabitUpdateSchema } from '@/lib/validations/habit';
import {
  createHabit,
  updateHabit,
  archiveHabit,
  unarchiveHabit,
  deleteHabit,
  reorderHabits,
  getHabitByIdAndUser,
} from '@/lib/dal/habits';
import { runAction } from './run-action';

export type HabitActionState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  success?: boolean;
};

const habitAction = (name: string, body: (userId: string) => Promise<HabitActionState>) =>
  runAction<HabitActionState>(name, async () => {
    const user = await getCurrentUser();
    return user ? body(user.id) : { error: 'Unauthorized' };
  });

const isHabitId = (value: string) => z.uuid().safeParse(value).success;

function refreshHabits() {
  for (const path of ['/habits', '/dashboard', '/today', '/review']) revalidatePath(path);
}

export async function createHabitAction(
  _prevState: HabitActionState,
  formData: FormData,
): Promise<HabitActionState> {
  return habitAction('createHabit', async (userId) => {
    const parsed = HabitCreateSchema.safeParse({
      name: formData.get('name'),
      description: formData.get('description') || undefined,
      icon: formData.get('icon') || undefined,
      category: formData.get('category') || undefined,
      monthlyTarget: Number(formData.get('monthlyTarget')),
      schedule: formData.get('schedule'),
      startDate: formData.get('startDate'),
      endDate: formData.get('endDate') || undefined,
    });
    if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

    await createHabit(userId, parsed.data);
    refreshHabits();
    redirect('/habits');
  });
}

export async function updateHabitAction(
  habitId: string,
  _prevState: HabitActionState,
  formData: FormData,
): Promise<HabitActionState> {
  return habitAction('updateHabit', async (userId) => {
    const optional = (key: string) => (formData.has(key) ? formData.get(key) : undefined);
    const parsed = HabitUpdateSchema.safeParse({
      name: optional('name'),
      description: optional('description'),
      icon: optional('icon'),
      category: optional('category'),
      monthlyTarget: formData.get('monthlyTarget')
        ? Number(formData.get('monthlyTarget'))
        : undefined,
      schedule: formData.get('schedule') || undefined,
      startDate: formData.get('startDate') || undefined,
      endDate: optional('endDate'),
    });
    if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

    const existing = await getHabitByIdAndUser(habitId, userId);
    if (!existing) return { error: 'Habit not found' };
    const effectiveDate = calendarDate.safeParse(formData.get('effectiveDate'));
    if (!effectiveDate.success || effectiveDate.data < (await todayFor(userId)))
      return { fieldErrors: { effectiveDate: ['Choose today or a future effective date.'] } };
    const nextStart = parsed.data.startDate ?? existing.startDate;
    const nextEnd = parsed.data.endDate === undefined ? existing.endDate : parsed.data.endDate;
    if (nextEnd && nextEnd < nextStart)
      return { fieldErrors: { endDate: ['End date must be on or after the start date'] } };
    if (!(await updateHabit(habitId, userId, parsed.data, effectiveDate.data)))
      return { error: 'Habit not found' };

    refreshHabits();
    redirect('/habits');
  });
}

export async function archiveHabitAction(habitId: string): Promise<HabitActionState> {
  return habitAction('archiveHabit', async (userId) => {
    if (!isHabitId(habitId) || !(await archiveHabit(habitId, userId, await todayFor(userId))))
      return { error: 'Habit not found' };
    refreshHabits();
    return { success: true };
  });
}

export async function unarchiveHabitAction(habitId: string): Promise<HabitActionState> {
  return habitAction('unarchiveHabit', async (userId) => {
    if (!isHabitId(habitId) || !(await unarchiveHabit(habitId, userId, await todayFor(userId))))
      return { error: 'Habit not found' };
    refreshHabits();
    return { success: true };
  });
}

export async function deleteHabitAction(habitId: string): Promise<HabitActionState> {
  return habitAction('deleteHabit', async (userId) => {
    if (!isHabitId(habitId)) return { error: 'Invalid habit.' };
    if (!(await deleteHabit(habitId, userId))) return { error: 'Habit not found.' };
    refreshHabits();
    revalidatePath('/settings/life-os');
    return { success: true };
  });
}

export async function reorderHabitsAction(orderedIds: string[]): Promise<HabitActionState> {
  return habitAction('reorderHabits', async (userId) => {
    if (!z.array(z.uuid()).max(500).safeParse(orderedIds).success)
      throw new UserFacingError('Invalid habit order.');
    await reorderHabits(userId, orderedIds);
    refreshHabits();
    return { success: true };
  });
}
