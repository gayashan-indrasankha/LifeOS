export interface Bar {
  label: string;
  /** Null when nothing was planned, which is different from zero. */
  value: number | null;
}

/** A small bar chart whose numbers are also available as text. */
export function BarChart({
  title,
  bars,
  max,
  unit = '',
  barClassName = 'bg-primary',
}: {
  title: string;
  bars: Bar[];
  max: number;
  unit?: string;
  barClassName?: string;
}) {
  const text = (value: number | null) => (value === null ? '—' : `${value}${unit}`);
  const description = bars
    .map((bar) => `${bar.label}: ${bar.value === null ? 'nothing planned' : text(bar.value)}`)
    .join('; ');
  return (
    <div
      role="img"
      aria-label={`${title}. ${description}`}
      className="mt-5 grid grid-cols-5 gap-2 sm:gap-3"
    >
      {bars.map((bar) => (
        <div key={bar.label} className="flex min-w-0 flex-col items-center">
          <span className="mb-2 text-xs font-bold tabular-nums">{text(bar.value)}</span>
          <div className="flex h-28 w-full items-end rounded-lg bg-muted/50 p-1">
            <div
              className={`w-full rounded-md ${barClassName}`}
              style={{ height: `${max ? ((bar.value ?? 0) / max) * 100 : 0}%` }}
            />
          </div>
          <span className="mt-2 text-center text-xs leading-tight text-muted-foreground">
            {bar.label}
          </span>
        </div>
      ))}
    </div>
  );
}
