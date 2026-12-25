import type { ReactNode } from 'react';
import { AddPanel } from '@/components/shared/disclosure';
import { Pagination } from '@/components/shared/pagination';
import { StatRow } from './stat-row';

/** Shared layout of the interview and English practice logs. */
export function PracticeView({
  id,
  title,
  stats,
  form,
  emptyText,
  page,
  pages,
  children,
}: {
  id: 'interviews' | 'english';
  title: string;
  stats: { name: string; value: number }[];
  form: ReactNode;
  emptyText: string;
  page: number;
  pages: number;
  children: ReactNode[];
}) {
  return (
    <section id={id} aria-label={title} className="space-y-4">
      <AddPanel
        label="Record practice"
        description="You can edit or delete a session until midnight on the day you add it."
      >
        {form}
      </AddPanel>
      {children.length ? (
        <>
          <StatRow label={`${title} in the last 180 days`} stats={stats} />
          <div className="grid items-start gap-3 md:grid-cols-2">{children}</div>
          <Pagination
            label={`${title} pages`}
            page={page}
            pages={pages}
            href={(next) => `/goals/evidence?tab=${id}&page=${next}`}
          />
        </>
      ) : (
        <p className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          {emptyText}
        </p>
      )}
    </section>
  );
}
