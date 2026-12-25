'use client';

import dynamic from 'next/dynamic';

const loading = () => <div aria-hidden="true" className="h-52 animate-pulse rounded-lg bg-muted" />;

export const LazyDailyLineChart = dynamic(
  () => import('@/components/analytics/daily-line-chart').then((module) => module.DailyLineChart),
  { loading },
);
export const LazyWeeklyBarChart = dynamic(
  () => import('@/components/analytics/weekly-bar-chart').then((module) => module.WeeklyBarChart),
  { loading },
);
