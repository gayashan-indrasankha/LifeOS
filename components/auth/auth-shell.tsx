import Link from 'next/link';
import type { ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { LegalLinks } from '@/components/legal/legal-links';
import { BrandLogo } from '@/components/layout/brand-logo';

interface AuthShellProps {
  eyebrow: string;
  title: string;
  description: string;
  aside: { heading: string; text: string; note: string; footer: string };
  children: ReactNode;
  footer: ReactNode;
}

/** The two-column card every signed-out form sits in. */
export function AuthShell({
  eyebrow,
  title,
  description,
  aside,
  children,
  footer,
}: AuthShellProps) {
  return (
    <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl border bg-card shadow-xl lg:grid-cols-2">
      <aside className="hidden bg-[#1043d6] p-10 text-white lg:flex lg:flex-col lg:justify-between lg:gap-10">
        <Link href="/" className="flex justify-center pt-3">
          <BrandLogo className="h-24 w-96" inverted />
        </Link>
        <div className="space-y-6">
          <p className="text-4xl font-semibold leading-tight">{aside.heading}</p>
          <p className="text-white/85">{aside.text}</p>
          <p className="flex items-center gap-2 text-sm">
            <CheckCircle2 aria-hidden="true" className="h-5 w-5" /> {aside.note}
          </p>
        </div>
        <p className="text-sm text-white/80">{aside.footer}</p>
      </aside>
      <div className="px-6 py-9 sm:px-10 sm:py-12">
        <Link href="/" className="mb-8 inline-flex lg:hidden">
          <BrandLogo className="w-48" />
        </Link>
        <div className="mb-7 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {children}
        <p className="mt-7 text-center text-sm text-muted-foreground">{footer}</p>
        <LegalLinks className="mt-4 justify-center" />
      </div>
    </div>
  );
}
