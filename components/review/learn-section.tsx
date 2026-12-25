import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { LazyWeightTrend } from '@/components/life/lazy-weight-trend';
import type { MonthlyReview } from '@/lib/analytics/monthly-review';
import { shortDate } from '@/lib/utils/date';
import { reviewCard, ReviewSection } from './review-section';

const learnCard = `android-learn-card ${reviewCard}`;
const cardLink = 'android-secondary-action text-sm font-semibold text-primary hover:underline';

export function LearnSection({ review }: { review: MonthlyReview }) {
  return (
    <ReviewSection id="learn" title="Learn from the pattern" className="android-learn-section">
      <div className="android-learn-grid grid gap-4 lg:grid-cols-2">
        <AreasCard areas={review.areas} />
        <EvidenceCard review={review} />
      </div>
      <div className="android-learn-grid grid gap-4 lg:grid-cols-2">
        <GoalsCard goals={review.goals} />
        <OutcomesCard review={review} />
      </div>
      <Comparisons review={review} />
    </ReviewSection>
  );
}

function AreasCard({ areas }: { areas: MonthlyReview['areas'] }) {
  const most = Math.max(1, ...areas.map((area) => area.count));
  return (
    <section className={learnCard} aria-labelledby="areas-heading">
      <h3 id="areas-heading" className="font-bold">
        Tasks finished by life area
      </h3>
      <p className="mt-1 text-xs text-muted-foreground">Only areas you use are shown.</p>
      {areas.length ? (
        <ul className="mt-5 space-y-4">
          {areas.map(({ area, count }) => (
            <li key={area}>
              <div className="mb-1.5 flex justify-between gap-3 text-sm">
                <span className="min-w-0 break-words font-medium">{area}</span>
                <span className="font-bold tabular-nums">{count}</span>
              </div>
              <div className="h-2 rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${(count / most) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 text-sm text-muted-foreground">No life areas are being tracked yet.</p>
      )}
    </section>
  );
}

function EvidenceCard({ review: { buckets, evidence } }: { review: MonthlyReview }) {
  const { scoredStudy, portfolioNeedsWork } = evidence;
  return (
    <section className={learnCard} aria-labelledby="evidence-heading">
      <div className="android-review-heading flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="evidence-heading" className="font-bold">
            Evidence by period
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Entries recorded in each six-day period.
          </p>
        </div>
        <Link href="/goals/evidence" className={cardLink}>
          Open Career <ArrowRight className="inline size-4" aria-hidden="true" />
        </Link>
      </div>
      {evidence.total === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          No evidence entries were recorded in this period.
        </p>
      ) : (
        <div
          role="region"
          aria-label="Evidence by period, scrollable"
          tabIndex={0}
          className="android-evidence-scroll themed-scrollbar mt-4 overflow-x-auto"
        >
          <table className="w-full min-w-[410px] border-separate border-spacing-y-1 text-xs">
            <caption className="sr-only">Recorded evidence across five six-day periods</caption>
            <thead className="text-muted-foreground">
              <tr>
                <th scope="col" className="pr-2 text-left font-medium">
                  Activity
                </th>
                {buckets.map((bucket) => (
                  <th key={bucket.start} scope="col" className="px-1 text-center font-medium">
                    {shortDate(bucket.start)}
                  </th>
                ))}
                <th scope="col" className="pl-2 text-right font-medium">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {evidence.rows.map((row) => (
                <tr key={row.key}>
                  <th scope="row" className="pr-2 text-left font-medium">
                    {row.label}
                  </th>
                  {buckets.map((bucket) => {
                    const count = bucket.evidence[row.key];
                    return (
                      <td key={bucket.start} className="px-1 py-1 text-center">
                        <span
                          className={`block rounded-md py-2 font-semibold tabular-nums ${count ? 'bg-primary/15 text-primary' : 'bg-muted/40 text-muted-foreground'}`}
                        >
                          {count}
                        </span>
                      </td>
                    );
                  })}
                  <td className="pl-2 text-right font-bold tabular-nums">{row.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {scoredStudy.total > 0 && (
        <p className="mt-3 text-xs text-muted-foreground">
          Scored study practice: {scoredStudy.correct} of {scoredStudy.total} questions correct.
        </p>
      )}
      {portfolioNeedsWork > 0 && (
        <p className="mt-3 text-xs text-muted-foreground">
          Portfolio reviews needing improvement now: {portfolioNeedsWork}.
        </p>
      )}
    </section>
  );
}

function GoalsCard({ goals }: { goals: MonthlyReview['goals'] }) {
  return (
    <section className={learnCard} aria-labelledby="goal-heading">
      <div className="android-review-heading flex items-start justify-between gap-3">
        <div>
          <h3 id="goal-heading" className="font-bold">
            Goals in motion
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Linked tasks finished in the past 30 days.
          </p>
        </div>
        <Link href="/goals?view=goals" className={cardLink}>
          View goals
        </Link>
      </div>
      {goals.length ? (
        <ul className="mt-4 divide-y">
          {goals.slice(0, 5).map((goal) => (
            <li key={goal.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <span className="min-w-0 break-words font-semibold">{goal.title}</span>
                <span className="text-muted-foreground">
                  {goal.linked ? `${goal.finished} finished` : 'No linked tasks'}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{goal.area}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">No active goals yet.</p>
      )}
    </section>
  );
}

function OutcomesCard({ review: { outcomes, weight } }: { review: MonthlyReview }) {
  return (
    <section className={learnCard} aria-labelledby="outcomes-heading">
      <h3 id="outcomes-heading" className="font-bold">
        Recorded outcomes
      </h3>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Outcome value={outcomes.submitted}>Applications submitted</Outcome>
        <Outcome value={outcomes.activeApplications}>Applications active now</Outcome>
        {outcomes.showPortfolio && (
          <Outcome value={outcomes.portfolioAccepted}>Portfolio reviews meeting criteria</Outcome>
        )}
        <Outcome value={weight.points.length}>Days with weight readings</Outcome>
        {outcomes.mealsFollowed !== null && (
          <Outcome value={outcomes.mealsFollowed}>Meals eaten as planned</Outcome>
        )}
      </div>
      {weight.points.length >= 2 && (
        <div className="mt-5 border-t pt-4">
          <p className="text-sm font-semibold">Body-weight readings</p>
          <LazyWeightTrend points={weight.points} target={weight.target} />
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        These are recorded results; missing entries do not mean no progress.
      </p>
    </section>
  );
}

function Outcome({ value, children }: { value: number; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-muted/40 p-3">
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{children}</p>
    </div>
  );
}

function Comparisons({ review }: { review: MonthlyReview }) {
  const { tasks, habits, evidence, journalDays } = review;
  const items = [
    {
      title: 'Task pace',
      text: `${tasks.finished} finished now, compared with ${tasks.previous} in the prior 30 days.`,
    },
    {
      title: 'Habit pattern',
      text:
        habits.rate === null
          ? 'No set-day habit schedule to compare.'
          : habits.previousRate === null
            ? `${habits.rate}% now.`
            : `${habits.rate}% now, compared with ${habits.previousRate}% previously.`,
    },
    {
      title: 'Evidence spread',
      text: `Activity was recorded in ${evidence.activePeriods} of 5 periods; journal entries on ${journalDays} ${journalDays === 1 ? 'day' : 'days'}.`,
    },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {items.map((item) => (
        <div key={item.title} className="rounded-xl border bg-card p-4 text-sm">
          <p className="font-semibold">{item.title}</p>
          <p className="mt-1 text-muted-foreground">{item.text}</p>
        </div>
      ))}
    </div>
  );
}
