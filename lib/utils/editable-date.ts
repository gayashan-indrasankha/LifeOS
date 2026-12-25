import { addCalendarDays } from '@/lib/planning/time-blocks';
import { UserFacingError } from './user-facing-error';

/** Today and yesterday can change, so a late-evening miss can still be recorded. */
export const isEditableDate = (date: string, today: string) =>
  date <= today && date >= addCalendarDays(today, -1);

/** The one rule for recording habits, meals and repeating tasks on a day. */
export function assertEditableDate(date: string, today: string) {
  if (date > today) throw new UserFacingError('Future days cannot be recorded yet.');
  if (!isEditableDate(date, today))
    throw new UserFacingError('Past days are locked. Only today and yesterday can be changed.');
}
