'use client';

import { useId, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

interface AccountRowProps {
  title: string;
  description: ReactNode;
  /** The button that opens and closes the form below the row. */
  actionLabel?: string;
  open?: boolean;
  onToggle?: () => void;
  destructive?: boolean;
  children?: ReactNode;
}

export function AccountRow({
  title,
  description,
  actionLabel,
  open = false,
  onToggle,
  destructive = false,
  children,
}: AccountRowProps) {
  const id = useId();
  return (
    <div className="px-4 py-5 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3 className="font-semibold">{title}</h3>
          <div className="mt-0.5 break-words text-sm text-muted-foreground">{description}</div>
        </div>
        {actionLabel && (
          <Button
            type="button"
            variant="outline"
            className={destructive && !open ? 'text-destructive hover:text-destructive' : undefined}
            aria-expanded={open}
            aria-controls={open ? id : undefined}
            onClick={onToggle}
          >
            {open ? 'Cancel' : actionLabel}
          </Button>
        )}
      </div>
      {open && (
        <div id={id} className="mt-4 max-w-md">
          {children}
        </div>
      )}
    </div>
  );
}
