'use client';

import { usePathname } from 'next/navigation';
import { Container } from '@/components/ui/Container';
import { Skeleton } from '@/components/ui/Skeleton';

const ROWS = Array.from({ length: 12 }, (_, index) => index);
const CHIPS = Array.from({ length: 8 }, (_, index) => index);
const STATS = Array.from({ length: 4 }, (_, index) => index);

function ValuesListSkeleton() {
  return (
    <>
      <div className="space-y-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Skeleton className="h-11 flex-1 rounded-xl" />
        <Skeleton className="h-11 w-full rounded-xl sm:w-44" />
        <Skeleton className="h-11 w-full rounded-xl sm:w-44" />
      </div>

      <div className="mt-4 flex gap-2 overflow-hidden">
        {CHIPS.map((chip) => (
          <Skeleton key={chip} className="h-8 w-24 shrink-0 rounded-full" />
        ))}
      </div>

      <Skeleton className="mt-6 h-4 w-32" />

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {ROWS.map((row) => (
          <div key={row} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4">
            <Skeleton className="h-14 w-14 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <div className="space-y-2">
              <Skeleton className="ml-auto h-4 w-14" />
              <Skeleton className="ml-auto h-3 w-10" />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function ItemDetailSkeleton() {
  return (
    <>
      <Skeleton className="h-4 w-48" />

      <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-center">
        <Skeleton className="h-28 w-28 shrink-0 rounded-2xl" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-9 w-64 max-w-full" />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
        </div>
        <Skeleton className="h-11 w-full rounded-xl sm:w-48" />
      </div>

      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {STATS.map((stat) => (
          <Skeleton key={stat} className="h-24 rounded-2xl" />
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-2xl lg:col-span-2" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </>
  );
}

export default function Loading() {
  const pathname = usePathname() ?? '';
  // /values has two segments when split on "/", /values/<slug> has three.
  const isDetail = pathname.replace(/\/+$/, '').split('/').length > 2;

  return (
    <Container className="py-8 sm:py-12">
      <div role="status" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading values…</span>
        {isDetail ? <ItemDetailSkeleton /> : <ValuesListSkeleton />}
      </div>
    </Container>
  );
}
