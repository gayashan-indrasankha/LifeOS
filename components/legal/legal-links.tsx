import Link from 'next/link';
import { cn } from '@/lib/utils/cn';

const LINKS = [
  { href: '/privacy', label: 'Privacy policy' },
  { href: '/delete-account', label: 'Delete your account' },
];

export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="Legal" className={cn('flex flex-wrap gap-x-6 gap-y-1 text-sm', className)}>
      {LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="inline-flex min-h-11 items-center text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
