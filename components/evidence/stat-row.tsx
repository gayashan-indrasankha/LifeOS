/** Key numbers of a view, side by side. */
export function StatRow({
  label,
  stats,
}: {
  label: string;
  stats: { name: string; value: number; alert?: boolean }[];
}) {
  return (
    <dl
      aria-label={label}
      className="grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-px overflow-hidden rounded-2xl border bg-border"
    >
      {stats.map((stat) => (
        <div key={stat.name} className="flex flex-col-reverse justify-end bg-card px-4 py-3">
          <dt className="text-xs text-muted-foreground">{stat.name}</dt>
          <dd
            className={`text-xl font-semibold tabular-nums ${stat.alert ? 'text-destructive' : ''}`}
          >
            {stat.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
