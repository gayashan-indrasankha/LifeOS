import { describe, expect, it } from 'vitest';
import type { DatedHabit } from '@/lib/analytics/habit-month-progress';
import { calculateStreaks } from '@/lib/analytics/streak';

const habit = (schedule: string, startDate = '2026-09-01'): DatedHabit => ({ schedule, startDate });
const done = (rule: DatedHabit, ...dates: string[]) => dates.map((date) => ({ ...rule, date }));

describe('streaks', () => {
  it('lets a weekday habit continue over the weekend', () => {
    const weekdays = habit('weekdays');
    // Friday, then Monday to Wednesday.
    const entries = done(weekdays, '2026-10-02', '2026-10-05', '2026-10-06', '2026-10-07');
    expect(calculateStreaks(entries, '2026-10-07')).toEqual({ current: 4, best: 4 });
  });

  it('ends on a planned day without any completion', () => {
    const daily = habit('daily');
    const entries = done(daily, '2026-10-01', '2026-10-02', '2026-10-04');
    expect(calculateStreaks(entries, '2026-10-04')).toEqual({ current: 1, best: 2 });
  });

  it('keeps yesterday’s streak while today is still open', () => {
    const entries = done(habit('daily'), '2026-10-06', '2026-10-07');
    expect(calculateStreaks(entries, '2026-10-08').current).toBe(2);
    expect(calculateStreaks(entries, '2026-10-09').current).toBe(0);
  });

  it('notices a missed habit that was never completed', () => {
    const weekdays = habit('weekdays');
    const entries = done(weekdays, '2026-10-02', '2026-10-05');
    expect(calculateStreaks(entries, '2026-10-05').current).toBe(2);
    // The daily habit was due on the weekend.
    expect(calculateStreaks(entries, '2026-10-05', [weekdays, habit('daily')]).current).toBe(1);
  });

  it('needs an active day every day when only flexible habits exist', () => {
    const flexible = habit('weekly:3');
    const entries = done(flexible, '2026-10-05', '2026-10-07');
    expect(calculateStreaks(entries, '2026-10-07')).toEqual({ current: 1, best: 1 });
  });

  it('counts check-ins older than the first recorded schedule', () => {
    const legacy: DatedHabit = {
      schedule: 'daily',
      startDate: '2026-09-01',
      scheduleRevisions: [
        {
          effectiveDate: '2026-10-06',
          schedule: 'daily',
          startDate: '2026-09-01',
          endDate: null,
          status: 'active',
        },
      ],
    };
    const entries = done(legacy, '2026-10-04', '2026-10-05', '2026-10-06');
    expect(calculateStreaks(entries, '2026-10-06')).toEqual({ current: 3, best: 3 });
  });

  it('ends when nothing is scheduled for a whole week', () => {
    const ended = { ...habit('daily'), endDate: '2026-10-01' };
    const entries = done(ended, '2026-09-30', '2026-10-01');
    expect(calculateStreaks(entries, '2026-10-20')).toEqual({ current: 0, best: 2 });
  });

  it('is zero without completions', () => {
    expect(calculateStreaks([], '2026-10-07', [habit('daily')])).toEqual({ current: 0, best: 0 });
  });
});
