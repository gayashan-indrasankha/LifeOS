import type { Metadata } from 'next';
import Link from 'next/link';
import { BrandLogo } from '@/components/layout/brand-logo';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-start justify-center gap-4 px-4">
      <BrandLogo className="h-10 w-40" />
      <h1 className="mt-4 text-3xl font-bold tracking-tight">Page not found</h1>
      <p className="text-muted-foreground">
        The address may be mistyped, or the page may have moved.
      </p>
      {/* The start page sends signed-in visitors on to their dashboard. */}
      <Button asChild>
        <Link href="/">Go to LifeOS</Link>
      </Button>
    </main>
  );
}
