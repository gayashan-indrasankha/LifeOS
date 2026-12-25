'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Ellipsis, X } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { isActivePath, navigation } from '@/components/layout/navigation';

const tabPaths = ['/today', '/week', '/habits', '/goals'];
const tabs = navigation.filter((item) => tabPaths.includes(item.href));
const moreItems = navigation.filter((item) => !tabPaths.includes(item.href));
const tabClass =
  'flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors';

export function MobileNav() {
  const pathname = usePathname();
  const router = useRouter();
  const sheetRef = useRef<HTMLDialogElement>(null);
  const moreActive = moreItems.some((item) => isActivePath(pathname, item.href));

  useEffect(() => {
    if (!window.matchMedia('(max-width: 1023px)').matches) return;
    // Warm the remaining destinations gradually after the current page settles.
    const timers = ['/goals', '/review', '/notes', '/settings'].map((href, index) =>
      window.setTimeout(
        () => {
          if (!document.hidden && navigator.onLine) router.prefetch(href);
        },
        1000 + index * 400,
      ),
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [router]);

  useEffect(() => sheetRef.current?.close(), [pathname]);

  const prefetchOn = (href: string) => ({
    onMouseEnter: () => router.prefetch(href),
    onFocus: () => router.prefetch(href),
    onTouchStart: () => router.prefetch(href),
  });

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-card px-1 pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {tabs.map((item) => {
        const active = isActivePath(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={true}
            {...prefetchOn(item.href)}
            aria-current={active ? 'page' : undefined}
            className={cn(tabClass, active ? 'text-primary' : 'text-muted-foreground')}
          >
            <item.icon className="size-5" aria-hidden="true" />
            {item.shortName ?? item.name}
          </Link>
        );
      })}
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => sheetRef.current?.showModal()}
        className={cn(tabClass, moreActive ? 'text-primary' : 'text-muted-foreground')}
      >
        <Ellipsis className="size-5" aria-hidden="true" />
        More
      </button>

      <dialog
        ref={sheetRef}
        aria-label="More pages"
        onClick={(event) => {
          // The dialog itself is only hit when the backdrop is pressed.
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="mx-auto mb-0 mt-auto w-full max-w-lg rounded-t-2xl border-t bg-card text-foreground backdrop:bg-black/50 open:animate-[surface-in_160ms_ease-out]"
      >
        <div className="px-3 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
          <div className="flex items-center justify-between pl-3">
            <p className="text-sm font-semibold">More</p>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => sheetRef.current?.close()}
              className="grid size-11 place-items-center rounded-lg text-muted-foreground"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
          <ul className="mt-1">
            {moreItems.map((item) => {
              const active = isActivePath(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    {...prefetchOn(item.href)}
                    onClick={() => sheetRef.current?.close()}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex min-h-12 items-center gap-3 rounded-lg px-3 text-base font-medium',
                      active ? 'bg-primary/10 text-primary' : 'hover:bg-muted',
                    )}
                  >
                    <item.icon className="size-5" aria-hidden="true" />
                    {item.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </dialog>
    </nav>
  );
}
