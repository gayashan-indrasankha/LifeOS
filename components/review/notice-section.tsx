import type { MonthlyReview } from '@/lib/analytics/monthly-review';
import { BarChart } from './bar-chart';
import { reviewCard, ReviewSection, StatCard } from './review-section';

export function NoticeSection({ review }: { review: MonthlyReview }) {
  const { tasks, habits, evidence, buckets, outcomes } = review;
  const mostTasks = Math.max(1, ...buckets.map((bucket) => bucket.tasks));
  return (
    <ReviewSection id="notice" title="Notice what happened">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Tasks finished"
          value={tasks.finished}
          note={`${tasks.previous} in the previous 30 days`}
        />
        <StatCard
          label="Planned habit days completed"
          value={habits.rate === null ? '—' : `${habits.rate}%`}
          note={`${habits.done} of ${habits.planned} planned days · ${habits.checkIns} total check-ins`}
        />
        <StatCard
          label="Evidence recorded"
          value={evidence.total}
          note={
            outcomes.showPortfolio
              ? 'Practice, applications, and portfolio reviews'
              : 'Interview and English practice, and applications'
          }
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={reviewCard} aria-labelledby="task-chart-title">
          <h3 id="task-chart-title" className="font-bold">
            Tasks finished over time
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">Each bar covers six days.</p>
          <BarChart
            title="Tasks finished in each six-day period"
            bars={buckets.map((bucket) => ({ label: bucket.label, value: bucket.tasks }))}
            max={mostTasks}
          />
        </section>
        <section className={reviewCard} aria-labelledby="habit-chart-title">
          <h3 id="habit-chart-title" className="font-bold">
            Habit consistency
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Completed planned days in each six-day period.
          </p>
          <BarChart
            title="Percentage of planned habit days completed in each six-day period"
            bars={buckets.map((bucket) => ({ label: bucket.label, value: bucket.habitRate }))}
            max={100}
            unit="%"
          />
        </section>
      </div>
    </ReviewSection>
  );
}
