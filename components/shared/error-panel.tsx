'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

/** Shared content of the route error boundaries. */
export function ErrorPanel({
  error,
  retry,
  home,
}: {
  error: unknown;
  retry: () => void;
  home: { href: string; label: string };
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  // Next adds a digest to server errors. It is the only detail that helps find the log line.
  const digest = error instanceof Error && 'digest' in error ? String(error.digest) : null;

  return (
    <div className="mx-auto flex max-w-md flex-col items-start gap-4 py-16">
      <h1 className="text-2xl font-bold tracking-tight">This page could not load</h1>
      <p className="text-muted-foreground">
        Nothing you saved is lost. Check your connection and try again.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => retry()}>Try again</Button>
        <Button asChild variant="outline">
          <Link href={home.href}>{home.label}</Link>
        </Button>
      </div>
      {digest && <p className="text-xs text-muted-foreground">Error reference: {digest}</p>}
    </div>
  );
}
