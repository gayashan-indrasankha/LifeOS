'use client';

import { useEffect } from 'react';
import './globals.css';

/** Replaces the root layout, so it brings its own document and follows the system theme. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
    document.documentElement.classList.toggle(
      'dark',
      window.matchMedia('(prefers-color-scheme: dark)').matches,
    );
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground">
        <title>Something went wrong | LifeOS</title>
        <main className="mx-auto flex max-w-md flex-col items-start gap-4 px-4 py-24">
          <h1 className="text-2xl font-bold">LifeOS could not start</h1>
          <p className="text-muted-foreground">Nothing you saved is lost. Try again in a moment.</p>
          <button
            type="button"
            onClick={() => retry()}
            className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
