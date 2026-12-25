'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { axisProps, tooltipProps } from '@/components/analytics/chart-theme';
import type { WeeklySummary } from '@/types';

export function WeeklyBarChart({ data }: { data: WeeklySummary[] }) {
  return (
    <div
      className="h-52 w-full min-w-0 overflow-hidden"
      role="img"
      aria-label="Share of planned habits completed in each of the last eight weeks"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
          barCategoryGap="24%"
        >
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis {...axisProps} dataKey="weekLabel" interval="preserveStartEnd" minTickGap={8} />
          <YAxis
            {...axisProps}
            domain={[0, 100]}
            ticks={[0, 50, 100]}
            width={44}
            tickFormatter={(value) => `${value}%`}
          />
          <Tooltip
            {...tooltipProps}
            cursor={{ fill: 'var(--muted)' }}
            formatter={(value, _name, item) => [
              `${item.payload.completed} of ${item.payload.total} (${value ?? 0}%)`,
              'Completed',
            ]}
          />
          <Bar
            isAnimationActive={false}
            dataKey="rate"
            fill="var(--primary)"
            radius={[4, 4, 0, 0]}
            maxBarSize={48}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
