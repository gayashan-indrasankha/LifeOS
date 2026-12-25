import type { ReactNode } from 'react';
import { ChevronDown, Plus } from 'lucide-react';

const hideMarker = 'list-none [&::-webkit-details-marker]:hidden';

/** A titled row that opens to show more. */
export function Disclosure({
  id,
  summary,
  count,
  open,
  children,
}: {
  id?: string;
  summary: ReactNode;
  count?: ReactNode;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details id={id} open={open} className="group/disclosure rounded-2xl border bg-card">
      <summary
        className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold hover:bg-muted/40 sm:px-5 ${hideMarker}`}
      >
        <span className="min-w-0 flex-1">{summary}</span>
        {count !== undefined && (
          <span className="shrink-0 font-medium tabular-nums text-muted-foreground">{count}</span>
        )}
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open/disclosure:rotate-180"
        />
      </summary>
      <div className="border-t">{children}</div>
    </details>
  );
}

/** Keeps a page's "add" form behind a button, so the list comes first. */
export function AddPanel({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <details className="group/add min-w-0 open:basis-full">
      <summary
        className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 group-open/add:border group-open/add:border-input/70 group-open/add:bg-card group-open/add:text-foreground group-open/add:hover:bg-accent sm:min-h-10 ${hideMarker}`}
      >
        <Plus aria-hidden="true" className="size-4 transition-transform group-open/add:rotate-45" />
        <span className="group-open/add:hidden">{label}</span>
        <span className="hidden group-open/add:inline">Close form</span>
      </summary>
      <div className="mt-3 rounded-2xl border bg-card p-4 sm:p-6">
        {description && <p className="mb-4 text-sm text-muted-foreground">{description}</p>}
        {children}
      </div>
    </details>
  );
}
