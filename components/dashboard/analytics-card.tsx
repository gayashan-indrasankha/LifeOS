import type { ReactNode } from 'react';

export function AnalyticsCard({
  title,
  detail,
  children,
}: {
  title: string;
  detail?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      data-analytics-card
      className="flex min-w-0 flex-col rounded-2xl border bg-card p-4 sm:p-5"
    >
      <header className="mb-4">
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        {detail && <p className="mt-0.5 text-sm text-muted-foreground">{detail}</p>}
      </header>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </section>
  );
}

export function EmptyAnalytics({ children }: { children: ReactNode }) {
  return (
    <p className="flex min-h-32 flex-1 items-center justify-center px-4 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}
