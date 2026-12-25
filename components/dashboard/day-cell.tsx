'use client';

import { memo } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { formatDay } from '@/components/shared/format-day';
import { cn } from '@/lib/utils/cn';

interface DayCellProps {
  habitName: string;
  date: string;
  isCompleted: boolean;
  isToday: boolean;
  isEligible: boolean;
  isEditable: boolean;
  isPending: boolean;
  isBusy: boolean;
  onToggle: (date: string) => void;
}

const boxClass =
  'mx-auto flex size-10 items-center justify-center rounded-md border transition-colors sm:size-7';

export const DayCell = memo(function DayCell({
  habitName,
  date,
  isCompleted,
  isToday,
  isEligible,
  isEditable,
  isPending,
  isBusy,
  onToggle,
}: DayCellProps) {
  const label = `${isCompleted ? 'Remove completion' : 'Mark complete'} for ${habitName} on ${date}`;
  return (
    <td
      className={cn(
        'habit-grid-day w-11 min-w-11 border-b p-0.5 text-center sm:w-10 sm:min-w-10 sm:p-1',
        isToday && 'bg-primary/5',
      )}
    >
      {isEditable ? (
        <button
          type="button"
          aria-label={label}
          aria-pressed={isCompleted}
          title={label}
          disabled={isBusy}
          onClick={() => onToggle(date)}
          className={cn(
            boxClass,
            isCompleted
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-input bg-card hover:border-primary hover:bg-primary/5',
            isPending && 'opacity-65',
          )}
        >
          {isPending ? (
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          ) : isCompleted ? (
            <Check aria-hidden="true" className="size-4" strokeWidth={2.5} />
          ) : null}
        </button>
      ) : isEligible || isCompleted ? (
        // Locked and upcoming days are information, not controls.
        <span
          title={formatDay(date)}
          className={cn(
            boxClass,
            isCompleted ? 'border-transparent bg-primary/15 text-primary' : 'border-transparent',
          )}
        >
          {isCompleted ? (
            <Check aria-hidden="true" className="size-4" strokeWidth={2.5} />
          ) : (
            <span aria-hidden="true" className="size-1.5 rounded-full bg-muted-foreground/40" />
          )}
          <span className="sr-only">{isCompleted ? 'Completed' : 'Not completed'}</span>
        </span>
      ) : (
        <span className="sr-only">Not scheduled</span>
      )}
    </td>
  );
});
