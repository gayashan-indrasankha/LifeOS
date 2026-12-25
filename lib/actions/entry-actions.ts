'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/lib/auth/session';
import { ToggleEntrySchema } from '@/lib/validations/entry';
import { upsertHabitEntry, deleteHabitEntry } from '@/lib/dal/habit-entries';
import { getHabitByIdAndUser } from '@/lib/dal/habits';
import { getUserSettings } from '@/lib/dal/user-settings';
import { getTodayInTimezone, toDateString } from '@/lib/utils/date';
import { assertEditableDate } from '@/lib/utils/editable-date';
import { isGridApplicable } from '@/lib/analytics/habit-month-progress';
import { runAction } from './run-action';

export type ToggleEntryState = {
  error?: string;
  success?: boolean;
};

export async function toggleEntryAction(
  _prevState: ToggleEntryState,
  formData: FormData,
): Promise<ToggleEntryState> {
  return runAction<ToggleEntryState>('toggleEntry', async () => {
    const user = await getCurrentUser();
    if (!user) return { error: 'Unauthorized' };

    const completedValue = String(formData.get('completed'));
    const parsed = ToggleEntrySchema.safeParse({
      habitId: formData.get('habitId'),
      date: formData.get('date'),
      completed: ['true', 'false'].includes(completedValue) ? completedValue === 'true' : null,
    });
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
    const { habitId, date, completed } = parsed.data;

    const [habit, settings] = await Promise.all([
      getHabitByIdAndUser(habitId, user.id),
      getUserSettings(user.id),
    ]);
    if (!habit || habit.archived) return { error: 'Habit not found' };

    assertEditableDate(date, toDateString(getTodayInTimezone(settings.timezone)));
    const day = {
      date,
      day: Number(date.slice(8)),
      weekday: '',
      dayOfWeek: new Date(`${date}T00:00:00Z`).getUTCDay(),
    };
    if (!isGridApplicable(habit, day, [], new Set()))
      return { error: 'This date is not available for this habit' };

    if (completed) await upsertHabitEntry(user.id, habitId, date, true);
    else await deleteHabitEntry(user.id, habitId, date);

    for (const path of ['/dashboard', '/today', '/review']) revalidatePath(path);
    return { success: true };
  });
}
