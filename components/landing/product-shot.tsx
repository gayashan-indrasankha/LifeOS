import Image from 'next/image';
import { cn } from '@/lib/utils';

interface ProductShotProps {
  /** File name in public/landing, without the theme and extension. */
  name: string;
  alt: string;
  width: number;
  height: number;
  sizes: string;
  className?: string;
  /** Zooms into the left part on phones, where the whole shot would be unreadable. */
  zoomOnPhone?: boolean;
}

/** A screenshot in the visitor's theme. The hidden one is lazy, so it never loads. */
export function ProductShot({
  name,
  alt,
  width,
  height,
  sizes,
  className,
  zoomOnPhone,
}: ProductShotProps) {
  const shared = { width, height, sizes };
  const zoom = zoomOnPhone && 'max-sm:w-[190%] max-sm:max-w-none';
  return (
    <div className={cn('overflow-hidden rounded-2xl border bg-card', className)}>
      <Image
        {...shared}
        alt={alt}
        src={`/landing/${name}-light.webp`}
        className={cn('h-auto w-full dark:hidden', zoom)}
      />
      <Image
        {...shared}
        alt={alt}
        src={`/landing/${name}-dark.webp`}
        className={cn('hidden h-auto w-full dark:block', zoom)}
      />
    </div>
  );
}
