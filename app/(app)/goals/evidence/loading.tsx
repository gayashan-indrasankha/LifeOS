import { PageSkeleton } from '@/components/shared/loading-skeleton';

export default function Loading() {
  return <PageSkeleton layout="cards" className="mx-auto max-w-5xl" />;
}
