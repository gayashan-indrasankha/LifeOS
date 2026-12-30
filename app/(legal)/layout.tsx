import Link from 'next/link';
import { LegalLinks } from '@/components/legal/legal-links';
import { BrandLogo } from '@/components/layout/brand-logo';
import { Button } from '@/components/ui/button';

/** Public pages that must open for everyone, signed in or not. */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col px-4 sm:px-6">
      <header className="flex items-center justify-between gap-3 py-4">
        <Link href="/">
          <BrandLogo className="h-10 w-32 sm:h-12 sm:w-44" />
        </Link>
        <Button asChild variant="ghost">
          <Link href="/settings">Open settings</Link>
        </Button>
      </header>
      <main className="flex-1 py-8 sm:py-12">{children}</main>
      <footer className="border-t py-6">
        <LegalLinks />
      </footer>
    </div>
  );
}
