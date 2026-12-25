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
import { formatDay } from '@/components/shared/format-day';
import type { DailyProgress } from '@/types';

export function DailyLineChart({ data }: { data: DailyProgress[] }) {
  const days = data.filter((day) => day.total > 0);
  const average = Math.round(days.reduce((sum, day) => sum + (day.rate ?? 0), 0) / days.length);

  return (
    <div
      className="h-52 w-full min-w-0 overflow-hidden"
      role="img"
      aria-label={`Share of planned habits completed on each of ${days.length} days, ${average}% on average`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={days} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis
            {...axisProps}
            dataKey="date"
            tickFormatter={(date: string) => String(Number(date.slice(8)))}
            interval="preserveStartEnd"
            minTickGap={16}
          />
          <YAxis
            {...axisProps}
            domain={[0, 100]}
            ticks={[0, 50, 100]}
            width={44}
            tickFormatter={(value) => `${value}%`}
          />
          <Tooltip
            {...tooltipProps}
            labelFormatter={(date) => formatDay(String(date))}
            formatter={(value, _name, item) => [
              `${item.payload.count} of ${item.payload.total} (${value ?? 0}%)`,
              'Completed',
            ]}
          />
          <Line
            isAnimationActive={false}
            type="linear"
            dataKey="rate"
            stroke="var(--primary)"
            strokeWidth={2}
            dot={{ r: 3, fill: 'var(--primary)', strokeWidth: 0 }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
