export function ProgressBar({
  label,
  value,
  max,
  className = '',
}: {
  label: string;
  value: number;
  max: number;
  className?: string;
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={`h-1.5 overflow-hidden rounded-full bg-track ${className}`}
    >
      <div
        className="h-full rounded-full bg-primary transition-[width]"
        style={{ width: max ? `${(value / max) * 100}%` : 0 }}
      />
    </div>
  );
}
