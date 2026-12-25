import type { ReactNode } from 'react';
import { Pencil } from 'lucide-react';

/** The edit form of a card, opened by a button in its footer. */
export function EditPanel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="min-w-0 open:basis-full">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-3 text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-foreground sm:min-h-9 [&::-webkit-details-marker]:hidden">
        <Pencil aria-hidden="true" className="size-4" />
        {label}
      </summary>
      <div className="mt-2 rounded-xl border bg-background p-4">{children}</div>
    </details>
  );
}

const statusTone: Record<string, string> = {
  active: 'bg-primary/10 text-primary',
  completed: 'bg-success/10 text-success',
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${statusTone[status] ?? 'bg-muted text-muted-foreground'}`}
    >
      {status}
    </span>
  );
}

export function StatusSelect({ defaultValue }: { defaultValue: string }) {
  return (
    <label className="text-sm font-medium">
      Status
      <select name="status" defaultValue={defaultValue} className="field mt-1.5">
        <option value="active">Active</option>
        <option value="paused">Paused</option>
        <option value="completed">Completed</option>
        <option value="cancelled">Cancelled</option>
      </select>
    </label>
  );
}
