import type { CompletionStats } from '@/types';

interface ProgressSummaryProps {
  stats: CompletionStats;
  currentStreak: number;
  bestStreak: number;
  habitCount: number;
}

export function ProgressSummary({
  stats,
  currentStreak,
  bestStreak,
  habitCount,
}: ProgressSummaryProps) {
  const figures = [
    { label: 'Streak', value: `${currentStreak} ${currentStreak === 1 ? 'day' : 'days'}` },
    { label: 'Best', value: `${bestStreak} ${bestStreak === 1 ? 'day' : 'days'}` },
    { label: 'Habits', value: habitCount },
  ];
  return (
    <div className="flex flex-1 flex-col justify-between gap-6">
      <div>
        <p className="text-4xl font-bold tracking-tight tabular-nums">
          {stats.total ? `${stats.rate}%` : '—'}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {stats.total
            ? `${stats.completed} of ${stats.total} planned check-ins done`
            : 'No planned check-ins yet'}
        </p>
        <div
          role="progressbar"
          aria-label="Planned check-ins done"
          aria-valuenow={stats.rate}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-4 h-2 overflow-hidden rounded-full bg-track"
        >
          <div className="h-full rounded-full bg-primary" style={{ width: `${stats.rate}%` }} />
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-3 border-t pt-4">
        {figures.map((figure) => (
          <div key={figure.label}>
            <dt className="text-xs text-muted-foreground">{figure.label}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{figure.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
