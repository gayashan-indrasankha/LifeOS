const bone = 'animate-pulse rounded-lg bg-muted';

function Header() {
  return (
    <div className="space-y-2.5">
      <div className={`h-8 w-44 ${bone}`} />
      <div className={`h-4 w-72 max-w-full ${bone}`} />
    </div>
  );
}

function Rows({ count }: { count: number }) {
  return (
    <div className="divide-y rounded-2xl border bg-card">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex h-15 items-center gap-3 px-5">
          <div className={`size-5 shrink-0 ${bone}`} />
          <div className={`h-4 ${index % 2 ? 'w-2/5' : 'w-3/5'} ${bone}`} />
        </div>
      ))}
    </div>
  );
}

/** Placeholder in the shape of the page that is loading, so the content does not jump. */
export function PageSkeleton({
  layout,
  className = '',
}: {
  layout: 'rows' | 'columns' | 'cards' | 'form';
  className?: string;
}) {
  return (
    <div role="status" aria-label="Loading page" className={`space-y-5 ${className}`}>
      <Header />
      {layout === 'rows' && (
        <>
          <div className={`h-11 w-full ${bone}`} />
          <Rows count={7} />
        </>
      )}
      {layout === 'columns' && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <Rows count={5} />
          <Rows count={4} />
        </div>
      )}
      {layout === 'cards' && (
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="h-36 animate-pulse rounded-2xl border bg-card" />
          ))}
        </div>
      )}
      {layout === 'form' && (
        <>
          <div className="h-64 animate-pulse rounded-2xl border bg-card" />
          <div className="h-44 animate-pulse rounded-2xl border bg-card" />
        </>
      )}
    </div>
  );
}
