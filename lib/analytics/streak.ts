import {
  isBeforeRecordedSchedule,
  isFixedOccurrence,
  isFlexibleHabitOn,
  isGridApplicable,
  isHabitActiveOn,
  type DatedHabit,
} from './habit-month-progress';

export type StreakCompletion = DatedHabit & {
  date: string;
};

/** A fixed schedule is due at least once in any seven days, so a longer gap means no active habit. */
const MAX_IDLE_DAYS = 6;

/**
 * An activity streak counts days with at least one completed habit.
 *
 * - A day with a habit due and nothing completed ends the streak.
 * - A day with nothing scheduled is skipped, so a weekday habit keeps its streak
 *   over the weekend. After a full week with nothing scheduled the streak ends.
 * - Flexible weekly habits have no due days. They count when completed, and
 *   only a user without any fixed habit needs one of them every day.
 * - Check-ins older than the first recorded schedule count, like in month totals.
 * - Today has until midnight: while it is empty, the streak ending yesterday stands.
 *
 * Pass `habits` so that a habit which was never completed can end a streak too.
 */
export function calculateStreaks(
  entries: StreakCompletion[],
  cutoff: string,
  habits: DatedHabit[] = distinctHabits(entries),
) {
  const completedDates = new Set<string>();
  for (const entry of entries)
    if (entry.date <= cutoff && !completedDates.has(entry.date) && counts(entry, entry.date))
      completedDates.add(entry.date);
  if (!completedDates.size) return { current: 0, best: 0 };

  let best = 0;
  let run = 0;
  let idle = 0;
  const first = [...completedDates].reduce((a, b) => (a < b ? a : b));
  for (let date = first; date <= cutoff; date = nextDay(date)) {
    if (completedDates.has(date)) {
      run++;
      idle = 0;
      best = Math.max(best, run);
    } else if (date === cutoff) {
      break;
    } else if (isDue(habits, date) || ++idle > MAX_IDLE_DAYS) {
      run = 0;
    }
  }
  return { current: run, best };
}

const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

function counts(habit: DatedHabit, date: string) {
  const day = { date, day: Number(date.slice(8)), weekday: '', dayOfWeek: weekdayOf(date) };
  return isGridApplicable(habit, day, [], new Set()) || isBeforeRecordedSchedule(habit, date);
}

function isDue(habits: DatedHabit[], date: string) {
  const weekday = weekdayOf(date);
  let hasFlexible = false;
  let hasFixed = false;
  for (const habit of habits) {
    // An unknown old schedule is not proof that the day was free.
    if (isFixedOccurrence(habit, date, weekday) || isBeforeRecordedSchedule(habit, date))
      return true;
    if (isFlexibleHabitOn(habit, date)) hasFlexible = true;
    else if (isHabitActiveOn(habit, date)) hasFixed = true;
  }
  return hasFlexible && !hasFixed;
}

/** Entries repeat their habit's schedule once per day; the revision list is shared. */
function distinctHabits(entries: StreakCompletion[]): DatedHabit[] {
  const seen = new Map<unknown, DatedHabit>();
  for (const entry of entries)
    seen.set(
      entry.scheduleRevisions ?? JSON.stringify([entry.schedule, entry.startDate, entry.endDate]),
      entry,
    );
  return [...seen.values()];
}

function nextDay(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}
