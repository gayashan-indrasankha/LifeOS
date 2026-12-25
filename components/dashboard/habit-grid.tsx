'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { HabitRow } from './habit-row';
import type { CalendarDay } from '@/lib/analytics/habit-month-progress';
import type { SelectHabit, SelectHabitEntry } from '@/types';

interface HabitGridProps {
  habits: SelectHabit[];
  entries: SelectHabitEntry[];
  days: CalendarDay[];
  today: string;
  timezone: string;
  clockStartedAt: string;
  weekStartsOn?: number;
}

function dateInTimezone(instant: Date, formatter: Intl.DateTimeFormat): string {
  const parts = formatter.formatToParts(instant);
  const value = (type: string) => parts.find((part) => part.type === type)?.value;
  return `${value('year')}-${value('month')}-${value('day')}`;
}

export function HabitGrid({
  habits,
  entries,
  days,
  today,
  timezone,
  clockStartedAt,
  weekStartsOn = 1,
}: HabitGridProps) {
  const [currentDay, setCurrentDay] = useState(today);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mountedAt = Date.now();
    const initialTime = Date.parse(clockStartedAt);
    const formatter = new Intl.DateTimeFormat('en', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const refreshDay = () => {
      if (document.hidden) return;
      setCurrentDay(dateInTimezone(new Date(initialTime + Date.now() - mountedAt), formatter));
    };
    refreshDay();
    const timer = window.setInterval(refreshDay, 1000);
    document.addEventListener('visibilitychange', refreshDay);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshDay);
    };
  }, [clockStartedAt, timezone]);

  useLayoutEffect(() => {
    const scrollArea = scrollRef.current;
    if (!scrollArea) return;
    const mobile = window.matchMedia('(max-width: 639px)');

    // Brings today into view, next to yesterday, which can still be checked off.
    const showCurrentDay = () => {
      if (mobile.matches) {
        // Only whole days fit between the fixed columns and the edge.
        const fixedWidth = Array.from(
          scrollArea.querySelectorAll<HTMLElement>('[data-fixed-column]'),
        ).reduce((width, header) => width + header.getBoundingClientRect().width, 0);
        const available = scrollArea.clientWidth - fixedWidth;
        const visibleDays = Math.max(1, Math.floor(available / 44));
        scrollArea.style.setProperty('--habit-day-width', `${available / visibleDays}px`);
      } else {
        scrollArea.style.removeProperty('--habit-day-width');
      }
      const dayHeader = Array.from(
        scrollArea.querySelectorAll<HTMLElement>('[data-habit-date]'),
      ).find((header) => header.dataset.habitDate === currentDay);
      if (!dayHeader) {
        scrollArea.scrollLeft = 0;
        return;
      }
      const dayRight =
        dayHeader.getBoundingClientRect().right -
        scrollArea.getBoundingClientRect().left +
        scrollArea.scrollLeft;
      scrollArea.scrollLeft = Math.max(0, dayRight - scrollArea.clientWidth);
    };

    showCurrentDay();
    const observer = new ResizeObserver(showCurrentDay);
    observer.observe(scrollArea);
    return () => observer.disconnect();
  }, [days, currentDay]);

  if (habits.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
        <h2 className="text-lg font-semibold">No habits in this month</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
          Add one to check it off here day by day.
        </p>
        <Button asChild className="mt-5">
          <Link href="/habits/new">Create a habit</Link>
        </Button>
      </section>
    );
  }

  const completedByHabit = new Map<string, string[]>();
  for (const entry of entries) {
    if (!entry.completed) continue;
    const dates = completedByHabit.get(entry.habitId) ?? [];
    dates.push(entry.date);
    completedByHabit.set(entry.habitId, dates);
  }

  const weeks: CalendarDay[][] = [];
  for (let index = 0; index < days.length; index += 7) {
    weeks.push(days.slice(index, index + 7));
  }

  return (
    <section
      aria-label="Monthly tracker"
      className="min-w-0 overflow-hidden rounded-2xl border bg-card"
    >
      <div className="border-b px-4 py-4 sm:px-5">
        <h2 className="text-base font-semibold tracking-tight">Monthly habits</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          You can check off today and yesterday. Older days are locked.
        </p>
      </div>
      <div
        ref={scrollRef}
        className="habit-grid-scroll relative themed-scrollbar w-full max-w-full overflow-x-auto overscroll-x-contain"
        tabIndex={0}
        role="region"
        aria-label="Scroll monthly tracker horizontally"
      >
        <table className="w-max min-w-full border-separate border-spacing-0 text-sm">
          <caption className="sr-only">
            Habits, monthly goals, progress, and daily completion for the selected month
          </caption>
          <thead>
            <tr className="bg-muted text-xs font-semibold text-muted-foreground">
              <th
                scope="col"
                rowSpan={2}
                data-fixed-column="habit"
                className="sticky left-0 z-20 w-36 min-w-36 max-w-36 border-b border-r bg-muted px-2 py-3 text-left sm:w-56 sm:min-w-56 sm:max-w-56 sm:px-4"
              >
                Habit
              </th>
              <th
                scope="col"
                rowSpan={2}
                data-fixed-column="goal"
                className="habit-grid-goal w-20 min-w-20 border-b border-r px-2 py-3 text-center max-sm:hidden"
              >
                Goal
              </th>
              <th
                scope="col"
                rowSpan={2}
                data-fixed-column="progress"
                className="habit-grid-progress w-24 min-w-24 border-b border-r bg-muted px-2 py-3 text-left sm:w-28 sm:min-w-28"
              >
                Progress
              </th>
              {weeks.map((week, index) => (
                <th
                  scope="colgroup"
                  key={week[0]?.date}
                  colSpan={week.length}
                  className="whitespace-nowrap border-b border-r px-1 py-2 text-center"
                >
                  Week {index + 1}
                </th>
              ))}
            </tr>
            <tr className="text-xs font-semibold text-muted-foreground">
              {days.map((day) => (
                <th
                  scope="col"
                  key={day.date}
                  data-habit-date={day.date}
                  title={day.date}
                  aria-current={day.date === currentDay ? 'date' : undefined}
                  className={`habit-grid-day w-11 min-w-11 border-b border-r px-0 py-2 text-center sm:w-10 sm:min-w-10 ${day.date === currentDay ? 'bg-primary/10 text-primary' : day.dayOfWeek === 0 || day.dayOfWeek === 6 ? 'bg-muted/60' : ''}`}
                >
                  <span className="block font-medium">{day.weekday}</span>
                  <span className="block font-bold text-foreground">{day.day}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {habits.map((habit) => (
              <HabitRow
                key={`${habit.id}:${days[0]?.date}`}
                habit={habit}
                days={days}
                today={currentDay}
                weekStartsOn={weekStartsOn}
                initialCompletedDates={completedByHabit.get(habit.id) ?? []}
              />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
