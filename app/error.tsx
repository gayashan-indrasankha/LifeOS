'use client';

import { ErrorPanel } from '@/components/shared/error-panel';

export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="px-4">
      <ErrorPanel error={error} retry={retry} home={{ href: '/', label: 'Go to the start page' }} />
    </main>
  );
}
