import type { TopHabit } from '@/types';

export function TopHabitsList({ topHabits }: { topHabits: TopHabit[] }) {
  return (
    <ol className="space-y-3.5">
      {topHabits.map((item) => (
        <li key={item.habit.id}>
          <div className="mb-1.5 flex items-start justify-between gap-3 text-sm">
            <span className="line-clamp-2 min-w-0 break-words">{item.habit.name}</span>
            <span className="shrink-0 font-medium tabular-nums">{item.rate}%</span>
          </div>
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-track"
            role="progressbar"
            aria-valuenow={item.rate}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${item.habit.name} completion rate`}
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${item.rate}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}
