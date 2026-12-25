import { PageSkeleton } from '@/components/shared/loading-skeleton';

export default function Loading() {
  return <PageSkeleton layout="rows" className="mx-auto max-w-5xl" />;
}
