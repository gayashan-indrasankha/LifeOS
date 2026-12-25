'use client';

import { useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

type Panel = 'edit' | 'stage' | 'history';

export function ApplicationActionPanels({
  edit,
  stage,
  history,
  remove,
}: {
  edit: ReactNode;
  stage: ReactNode;
  history: ReactNode;
  /** The delete button, at the end of the row. */
  remove: ReactNode;
}) {
  const [open, setOpen] = useState<Panel | null>(null);
  const id = useId();

  function toggle(panel: Panel) {
    setOpen((current) => (current === panel ? null : panel));
  }

  function trigger(panel: Panel, label: string) {
    const expanded = open === panel;
    return (
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={`${id}-${panel}`}
        onClick={() => toggle(panel)}
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 sm:px-3 font-semibold hover:bg-accent sm:min-h-9 ${expanded ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
      >
        {label}
        <ChevronDown
          aria-hidden="true"
          className={`size-4 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
    );
  }

  return (
    <div className="mt-3 min-w-0 border-t pt-2">
      <div className="-mx-2 -mb-2 flex flex-wrap items-center gap-1">
        {trigger('edit', 'Edit')}
        {trigger('stage', 'Update stage')}
        {trigger('history', 'History')}
        <span className="ml-auto">{remove}</span>
      </div>
      <div
        id={`${id}-edit`}
        hidden={open !== 'edit'}
        className="mt-4 min-w-0 rounded-xl border bg-background p-4"
      >
        {edit}
      </div>
      <div
        id={`${id}-stage`}
        hidden={open !== 'stage'}
        className="mt-4 min-w-0 rounded-xl border bg-background p-4"
      >
        {stage}
      </div>
      <div
        id={`${id}-history`}
        hidden={open !== 'history'}
        className="mt-4 min-w-0 rounded-xl border bg-background p-4"
      >
        {history}
      </div>
    </div>
  );
}
