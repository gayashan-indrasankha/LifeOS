import type { tasks } from '@/lib/db/schema';
import { addCalendarDays } from '@/lib/planning/time-blocks';
import { getTodayInTimezone, toDateString } from '@/lib/utils/date';
import { formatInTimeZone } from 'date-fns-tz';

export type Task = typeof tasks.$inferSelect;
export type TaskOccurrence = Task & {
  occurrenceDate: string;
  /** An unfinished one-time task whose last day has passed, shown on today instead. */
  carriedOver: boolean;
};

/** No further work is expected: closed, or a repeating series past its last day. */
export function isTaskFinished(
  task: Pick<Task, 'status' | 'recurrence' | 'dueDate'>,
  today: string,
): boolean {
  if (task.status === 'done' || task.status === 'cancelled') return true;
  return task.recurrence !== 'once' && Boolean(task.dueDate && task.dueDate < today);
}

/** Moving a task past its end date moves the end date too, so it stays in the plan. */
export const dueDateAfterMove = (dueDate: string | null, scheduledDate: string | null) =>
  dueDate && scheduledDate && dueDate < scheduledDate ? scheduledDate : dueDate;

/** Whether a task's own schedule places it on a day, ignoring carry-over. */
export function occursOn(task: Task, date: string): boolean {
  if (task.recurrence === 'once') return task.scheduledDate === date;
  if (!task.scheduledDate || !task.dueDate || date < task.scheduledDate || date > task.dueDate)
    return false;
  if (task.recurrence === 'daily') return true;
  if (task.recurrence !== 'weekly' || !task.weekdays) return false;
  const weekday = (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
  return task.weekdays[weekday] === '1';
}

/** The single day a one-time task belongs to within a range, if any. */
function oneTimeDate(task: Task, start: string, end: string, today: string, timeZone: string) {
  const within = (date: string | null) => (date && date >= start && date <= end ? date : null);
  if (task.status === 'done')
    return within(
      task.completedAt
        ? formatInTimeZone(task.completedAt, timeZone, 'yyyy-MM-dd')
        : task.scheduledDate,
    );
  if (!task.scheduledDate || task.scheduledDate >= today) return within(task.scheduledDate);
  const overdue = (task.dueDate ?? task.scheduledDate) < today;
  // A task still inside its own date range stays on its scheduled day in a week
  // view, and appears on today in a view that does not include that day.
  return (overdue ? null : within(task.scheduledDate)) ?? within(today);
}

export function taskOccurrences(
  source: Task[],
  start: string,
  end: string,
  completed: ReadonlySet<string>,
  timeZone = 'UTC',
  today = toDateString(getTodayInTimezone(timeZone)),
): TaskOccurrence[] {
  const occurrences: TaskOccurrence[] = [];
  for (const task of source) {
    if (task.status === 'cancelled') continue;
    const once = task.recurrence === 'once';
    const onceDate = once ? oneTimeDate(task, start, end, today, timeZone) : null;
    for (let date = start; date <= end; date = addCalendarDays(date, 1)) {
      // A recorded day stays visible even if the schedule was edited afterwards.
      const recorded = completed.has(`${task.id}:${date}`);
      if (!recorded && !(once ? date === onceDate : occursOn(task, date))) continue;
      occurrences.push({
        ...task,
        scheduledDate: date,
        occurrenceDate: date,
        dailyPriority: once && date === task.scheduledDate ? task.dailyPriority : null,
        status: recorded ? 'done' : once ? task.status : 'todo',
        carriedOver:
          once &&
          !recorded &&
          task.status !== 'done' &&
          date === today &&
          (task.dueDate ?? task.scheduledDate ?? date) < today,
      });
    }
  }
  return occurrences;
}
