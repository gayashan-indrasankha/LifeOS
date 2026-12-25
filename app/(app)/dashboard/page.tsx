import { Suspense } from 'react';
import { requireUser } from '@/lib/auth/session';
import { getUserSettings } from '@/lib/dal/user-settings';
import { getHistoricalHabitsByUser } from '@/lib/dal/habits';
import {
  getEntriesByUserAndDateRange,
  getActiveHabitCompletionsThrough,
} from '@/lib/dal/habit-entries';
import { MonthNavigator } from '@/components/layout/month-navigator';
import { HabitGrid } from '@/components/dashboard/habit-grid';
import { AnalyticsPanel } from '@/components/dashboard/analytics-panel';
import { HomeWeightCard } from '@/components/dashboard/home-weight-card';
import { AnalyticsCard } from '@/components/dashboard/analytics-card';
import { NotesPreview } from '@/components/dashboard/notes-preview';
import { WelcomeCard } from '@/components/dashboard/welcome-card';
import { PageHeader } from '@/components/shared/page-header';
import { getGoals } from '@/lib/dal/life';
import { weightTrend } from '@/lib/evidence/summary';
import { normalizeLifeArea } from '@/lib/life-areas';
import { addCalendarDays } from '@/lib/planning/time-blocks';
import { db } from '@/lib/db';
import { metricEntries, tasks } from '@/lib/db/schema';
import { and, desc, eq, gte, lte } from 'drizzle-orm';
import {
  getDaysInMonth,
  getTodayInTimezone,
  currentYearMonth,
  formatMonthLabel,
  parseYearMonth,
  toDateString,
  isValidYearMonth,
  serverNow,
} from '@/lib/utils/date';
import { calculateCompletionRate } from '@/lib/analytics/completion';
import { calculateStreaks } from '@/lib/analytics/streak';
import { getNoteByUserAndDate } from '@/lib/dal/notes';
import { format } from 'date-fns';
import { isHabitActiveOn, weekStart } from '@/lib/analytics/habit-month-progress';

interface DashboardPageProps {
  searchParams: Promise<{ month?: string }>;
}

export const metadata = { title: 'Dashboard' };

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const user = await requireUser();
  const userId = user.id;
  const settings = await getUserSettings(userId);

  const params = await searchParams;
  const today = getTodayInTimezone(settings.timezone);
  const selectedMonth =
    params.month && isValidYearMonth(params.month)
      ? params.month
      : currentYearMonth(settings.timezone);

  const { year, month } = parseYearMonth(selectedMonth);
  const daysInMonth = getDaysInMonth(year, month);
  const calendarDays = daysInMonth.map((day) => ({
    date: toDateString(day),
    day: day.getDate(),
    weekday: format(day, 'EEE'),
    dayOfWeek: day.getDay(),
  }));

  // Fetch habits + month entries in parallel
  const todayStr = toDateString(today);
  const expandedStart = weekStart(calendarDays[0].date, settings.weekStartsOn);
  const lastWeekStart = weekStart(calendarDays.at(-1)!.date, settings.weekStartsOn);
  const [wy, wm, wd] = lastWeekStart.split('-').map(Number);
  const expandedEnd = new Date(Date.UTC(wy, wm - 1, wd + 6)).toISOString().slice(0, 10);
  const monthEnd = calendarDays.at(-1)?.date ?? todayStr;
  const streakCutoff = monthEnd < todayStr ? monthEnd : todayStr;
  const chartWeekStart = weekStart(streakCutoff, settings.weekStartsOn);
  const eightWeekStart = addCalendarDays(chartWeekStart, -49);
  const weightSince = addCalendarDays(todayStr, -29);
  const [allHabits, rangeEntries, todayNote, goals, recentWeights, latestWeight, streakEntries] =
    await Promise.all([
      getHistoricalHabitsByUser(userId),
      getEntriesByUserAndDateRange(
        userId,
        expandedStart < eightWeekStart ? expandedStart : eightWeekStart,
        expandedEnd > streakCutoff ? expandedEnd : streakCutoff,
      ),
      getNoteByUserAndDate(userId, todayStr),
      getGoals(userId),
      db
        .select({ date: metricEntries.date, value: metricEntries.value })
        .from(metricEntries)
        .where(
          and(
            eq(metricEntries.userId, userId),
            eq(metricEntries.type, 'Body weight'),
            eq(metricEntries.unit, 'kg'),
            gte(metricEntries.date, weightSince),
            lte(metricEntries.date, todayStr),
          ),
        ),
      db
        .select({ date: metricEntries.date, value: metricEntries.value })
        .from(metricEntries)
        .where(
          and(
            eq(metricEntries.userId, userId),
            eq(metricEntries.type, 'Body weight'),
            eq(metricEntries.unit, 'kg'),
            lte(metricEntries.date, todayStr),
          ),
        )
        .orderBy(desc(metricEntries.date), desc(metricEntries.createdAt))
        .limit(1),
      getActiveHabitCompletionsThrough(userId, streakCutoff),
    ]);
  const entries = rangeEntries.filter(
    (entry) => entry.date >= expandedStart && entry.date <= expandedEnd,
  );
  const weeklyEntries = rangeEntries.filter(
    (entry) => entry.date >= eightWeekStart && entry.date <= streakCutoff,
  );
  const weightPoints = weightTrend(recentWeights, settings.weekStartsOn, null).daily;
  const fitnessGoal = goals.find(
    (goal) =>
      !goal.archivedAt && normalizeLifeArea(goal.area) === 'Fitness' && goal.targetUnit === 'kg',
  );
  const habits = allHabits.filter(
    (habit) =>
      calendarDays.some((day) => isHabitActiveOn(habit, day.date)) ||
      entries.some(
        (entry) =>
          entry.habitId === habit.id && calendarDays.some((day) => day.date === entry.date),
      ),
  );

  const stats = calculateCompletionRate(habits, entries, daysInMonth, today);
  const streaks = calculateStreaks(streakEntries, streakCutoff, allHabits);

  // Nothing recorded yet: show how to start instead of a page of empty charts.
  const isNewAccount =
    !allHabits.length && !goals.length && !latestWeight.length && !(await hasTasks(user.id));
  if (isNewAccount) {
    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" />
        <WelcomeCard name={user.name?.split(' ')[0] || null} />
      </div>
    );
  }

  const hasUnknownSchedules = habits.some((habit) =>
    habit.scheduleRevisions.some((revision) => revision.source === 'legacy'),
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description="Your habits and progress this month.">
        <Suspense fallback={null}>
          <MonthNavigator
            currentMonth={selectedMonth}
            todayMonth={currentYearMonth(settings.timezone)}
          />
        </Suspense>
      </PageHeader>

      <HabitGrid
        habits={habits}
        entries={entries}
        days={calendarDays}
        today={todayStr}
        timezone={settings.timezone}
        clockStartedAt={serverNow().toISOString()}
        weekStartsOn={settings.weekStartsOn}
      />
      {hasUnknownSchedules && (
        <p className="text-sm text-muted-foreground">
          Some habits have check-ins from before their schedule was saved. Those days are shown but
          do not count towards your rates.
        </p>
      )}

      {allHabits.length > 0 && (
        <AnalyticsPanel
          habits={habits}
          entries={entries}
          weeklyHabits={allHabits}
          weeklyEntries={weeklyEntries}
          weeklyCutoff={streakCutoff}
          weekStartsOn={settings.weekStartsOn}
          daysInMonth={daysInMonth}
          today={today}
          stats={stats}
          currentStreak={streaks.current}
          bestStreak={streaks.best}
          monthLabel={formatMonthLabel(selectedMonth)}
        />
      )}
      <div className="grid min-w-0 gap-4 lg:grid-cols-3">
        <AnalyticsCard title="Journal">
          <NotesPreview content={todayNote?.content ?? ''} />
        </AnalyticsCard>
        <div className="grid min-w-0 lg:col-span-2">
          <HomeWeightCard
            points={weightPoints}
            latest={latestWeight[0] ?? null}
            target={fitnessGoal?.targetValue ?? null}
            today={todayStr}
          />
        </div>
      </div>
    </div>
  );
}

async function hasTasks(userId: string) {
  const [row] = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(eq(tasks.userId, userId))
    .limit(1);
  return Boolean(row);
}
