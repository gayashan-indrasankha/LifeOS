import Link from 'next/link';
import { Button } from '@/components/ui/button';

export function Pagination({
  label,
  page,
  pages,
  href,
}: {
  label: string;
  page: number;
  pages: number;
  href: (page: number) => string;
}) {
  if (pages < 2) return null;
  return (
    <nav aria-label={label} className="flex items-center justify-center gap-3 text-sm">
      {page > 1 && (
        <Button asChild variant="outline" size="sm">
          <Link href={href(page - 1)}>Newer</Link>
        </Button>
      )}
      <span className="tabular-nums text-muted-foreground">
        Page {page} of {pages}
      </span>
      {page < pages && (
        <Button asChild variant="outline" size="sm">
          <Link href={href(page + 1)}>Older</Link>
        </Button>
      )}
    </nav>
  );
}
