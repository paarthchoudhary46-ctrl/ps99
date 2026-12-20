'use client';

import { usePathname } from 'next/navigation';
import { Container } from '@/components/ui/Container';
import { Skeleton } from '@/components/ui/Skeleton';

const POSTS = Array.from({ length: 5 }, (_, index) => index);
const LINE_WIDTHS = ['w-full', 'w-full', 'w-11/12', 'w-full', 'w-4/5', 'w-full', 'w-10/12', 'w-full', 'w-2/3'];

function UpdatesListSkeleton() {
  return (
    <>
      <div className="space-y-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-10 w-44" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>

      <div className="mt-8 space-y-4">
        {POSTS.map((post) => (
          <div key={post} className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-3">
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-4 w-28" />
            </div>
            <Skeleton className="mt-4 h-6 w-3/4 max-w-lg" />
            <div className="mt-3 space-y-2">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-5/6" />
            </div>
            <div className="mt-4 flex gap-2">
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-6 w-14 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function UpdateArticleSkeleton() {
  return (
    <div className="mx-auto max-w-3xl">
      <Skeleton className="h-4 w-56" />

      <div className="mt-8 space-y-4">
        <div className="flex items-center gap-3">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-4 w-28" />
        </div>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-2/3" />
      </div>

      <div className="mt-10 space-y-3">
        {LINE_WIDTHS.map((width, index) => (
          <Skeleton key={index} className={`h-4 ${width}`} />
        ))}
      </div>
    </div>
  );
}

export default function Loading() {
  const pathname = usePathname() ?? '';
  // /updates has two segments when split on "/", /updates/<slug> has three.
  const isArticle = pathname.replace(/\/+$/, '').split('/').length > 2;

  return (
    <Container className="py-8 sm:py-12">
      <div role="status" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading updates…</span>
        {isArticle ? <UpdateArticleSkeleton /> : <UpdatesListSkeleton />}
      </div>
    </Container>
  );
}
