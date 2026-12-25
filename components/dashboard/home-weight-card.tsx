import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { LazyWeightTrend } from '@/components/life/lazy-weight-trend';
import { formatDay } from '@/components/shared/format-day';

type WeightPoint = { date: string; value: number };

export function HomeWeightCard({
  points,
  latest,
  target,
  today,
}: {
  points: WeightPoint[];
  latest: WeightPoint | null;
  target: number | null;
  today: string;
}) {
  return (
    <section
      id="home-weight"
      aria-labelledby="home-weight-heading"
      className="flex min-w-0 scroll-mt-20 flex-col rounded-2xl border bg-card p-4 sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="home-weight-heading" className="text-base font-semibold tracking-tight">
            Weight over time
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {latest ? (
              <>
                <span className="font-semibold text-foreground">{latest.value.toFixed(1)} kg</span>{' '}
                · {formatDay(latest.date, today)}
                {target != null && ` · Goal ${target} kg`}
              </>
            ) : (
              'The last 30 days'
            )}
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/today#today-weight">Record weight</Link>
        </Button>
      </div>
      {points.length >= 2 ? (
        <LazyWeightTrend points={points} target={target} />
      ) : (
        <p className="flex min-h-32 flex-1 items-center justify-center px-6 text-center text-sm text-muted-foreground">
          {points.length === 1
            ? 'Add another measurement on a different day to see your trend.'
            : latest
              ? 'No measurements in the last 30 days.'
              : 'Record your first weight to start a trend.'}
        </p>
      )}
    </section>
  );
}
