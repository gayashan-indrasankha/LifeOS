'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { prevMonth, nextMonth, formatMonthLabel } from '@/lib/utils/date';
import { useCallback } from 'react';

interface MonthNavigatorProps {
  /** Months are YYYY-MM. */
  currentMonth: string;
  todayMonth: string;
}

export function MonthNavigator({ currentMonth, todayMonth }: MonthNavigatorProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const navigate = useCallback(
    (month: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('month', month);
      router.push(`${pathname}?${params.toString()}`);
    },
    [router, pathname, searchParams],
  );

  const isCurrentMonth = currentMonth === todayMonth;

  return (
    <div className="flex w-full min-w-0 items-center justify-between gap-1 sm:w-auto sm:justify-start sm:gap-1.5">
      <Button
        variant="outline"
        size="icon"
        className="shrink-0"
        onClick={() => navigate(prevMonth(currentMonth))}
        aria-label="Previous month"
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>

      <div className="min-w-0 flex-1 whitespace-nowrap text-center sm:min-w-[180px] sm:flex-none">
        <span aria-live="polite" className="text-sm font-semibold sm:text-lg">
          {formatMonthLabel(currentMonth)}
        </span>
      </div>

      <Button
        variant="outline"
        size="icon"
        className="shrink-0"
        onClick={() => navigate(nextMonth(currentMonth))}
        aria-label="Next month"
      >
        <ChevronRight className="h-4 w-4" />
      </Button>

      <Button
        variant="ghost"
        size="sm"
        onClick={() => navigate(todayMonth)}
        disabled={isCurrentMonth}
        className="shrink-0 gap-1 px-2 text-muted-foreground"
        aria-label="Current month"
      >
        <CalendarDays className="h-3.5 w-3.5" />
        <span className="sm:hidden">Today</span>
        <span className="hidden sm:inline">Current month</span>
      </Button>
    </div>
  );
}
