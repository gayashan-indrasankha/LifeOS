'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { axisProps, tooltipProps } from '@/components/analytics/chart-theme';
import { formatDay, formatShortDay } from '@/components/shared/format-day';

/** Evenly spaced whole kilograms around the values, about four lines. */
function wholeKilogramTicks(values: number[]) {
  const low = Math.floor(Math.min(...values) - 0.5);
  const high = Math.ceil(Math.max(...values) + 0.5);
  const step = Math.ceil((high - low) / 4);
  const count = Math.ceil((high - low) / step) + 1;
  return Array.from({ length: count }, (_, index) => low + index * step);
}

export function WeightTrend({
  points,
  target,
}: {
  points: { date: string; value: number }[];
  target: number | null;
}) {
  if (!points.length) return <p className="text-sm text-muted-foreground">No measurements yet.</p>;
  const ticks = wholeKilogramTicks([
    ...points.map((point) => point.value),
    ...(target == null ? [] : [target]),
  ]);
  const data = points.map((point) => ({ ...point, target }));
  return (
    <div
      className="h-56 w-full min-w-0 overflow-hidden"
      role="img"
      aria-label={`Recorded body weight from ${formatDay(points[0].date)} to ${formatDay(points.at(-1)!.date)}${target == null ? '' : `, target ${target} kg`}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis
            {...axisProps}
            dataKey="date"
            tickFormatter={formatShortDay}
            interval="preserveStartEnd"
            minTickGap={16}
          />
          <YAxis
            {...axisProps}
            domain={[ticks[0], ticks[ticks.length - 1]]}
            ticks={ticks}
            tickFormatter={(value: number) => `${value} kg`}
            width={60}
          />
          <Tooltip
            {...tooltipProps}
            labelFormatter={(date) => formatDay(String(date))}
            formatter={(value, name) => [
              `${Number(value).toFixed(1)} kg`,
              name === 'value' ? 'Weight' : 'Target',
            ]}
          />
          <Line
            isAnimationActive={false}
            type="linear"
            dataKey="value"
            stroke="var(--primary)"
            strokeWidth={2}
            dot={{ r: 3, fill: 'var(--primary)', strokeWidth: 0 }}
          />
          {target != null && (
            <Line
              isAnimationActive={false}
              type="linear"
              dataKey="target"
              stroke="var(--muted-foreground)"
              strokeDasharray="4 4"
              dot={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
