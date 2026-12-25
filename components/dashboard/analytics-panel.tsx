import type { SelectHabit, SelectHabitEntry, CompletionStats } from '@/types';
import { calculateDailyProgress } from '@/lib/analytics/daily-progress';
import { calculateEightWeekSummary } from '@/lib/analytics/weekly-summary';
import { calculateTopHabits } from '@/lib/analytics/top-habits';
import {
  LazyDailyLineChart,
  LazyWeeklyBarChart,
} from '@/components/dashboard/lazy-analytics-charts';
import { AnalyticsCard, EmptyAnalytics } from '@/components/dashboard/analytics-card';
import { TopHabitsList } from '@/components/analytics/top-habits-list';
import { ProgressSummary } from '@/components/dashboard/progress-summary';

interface AnalyticsPanelProps {
  habits: SelectHabit[];
  entries: SelectHabitEntry[];
  weeklyHabits: SelectHabit[];
  weeklyEntries: SelectHabitEntry[];
  weeklyCutoff: string;
  weekStartsOn: number;
  daysInMonth: Date[];
  today: Date;
  stats: CompletionStats;
  currentStreak: number;
  bestStreak: number;
  monthLabel: string;
}

export function AnalyticsPanel({
  habits,
  entries,
  weeklyHabits,
  weeklyEntries,
  weeklyCutoff,
  weekStartsOn,
  daysInMonth,
  today,
  stats,
  currentStreak,
  bestStreak,
  monthLabel,
}: AnalyticsPanelProps) {
  const dailyProgress = calculateDailyProgress(habits, entries, daysInMonth, today);
  const weeklySummary = calculateEightWeekSummary(
    weeklyHabits,
    weeklyEntries,
    weeklyCutoff,
    weekStartsOn,
  );
  const topHabits = calculateTopHabits(habits, entries, daysInMonth, today, 5);

  return (
    <section aria-label="Habit analytics" className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-3">
      <AnalyticsCard title={monthLabel} detail="A streak counts days with at least one check-in.">
        <ProgressSummary
          stats={stats}
          currentStreak={currentStreak}
          bestStreak={bestStreak}
          habitCount={habits.length}
        />
      </AnalyticsCard>
      <div className="grid min-w-0 lg:col-span-2">
        <AnalyticsCard title="Day by day" detail="Share of planned habits done each day">
          {dailyProgress.some((day) => day.total > 0) ? (
            <LazyDailyLineChart data={dailyProgress} />
          ) : (
            <EmptyAnalytics>Check off a habit to see your days here.</EmptyAnalytics>
          )}
        </AnalyticsCard>
      </div>
      <AnalyticsCard title="Most consistent habits" detail="Habits with a fixed schedule">
        {topHabits.length ? (
          <TopHabitsList topHabits={topHabits} />
        ) : (
          <EmptyAnalytics>No check-ins this month yet.</EmptyAnalytics>
        )}
      </AnalyticsCard>
      <div className="grid min-w-0 lg:col-span-2">
        <AnalyticsCard title="Last 8 weeks" detail="Share of planned habits done each week">
          {weeklySummary.some((week) => week.total > 0) ? (
            <LazyWeeklyBarChart data={weeklySummary} />
          ) : (
            <EmptyAnalytics>No planned habits in these weeks.</EmptyAnalytics>
          )}
        </AnalyticsCard>
      </div>
    </section>
  );
}
