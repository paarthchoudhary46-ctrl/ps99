'use client';

import { usePathname } from 'next/navigation';
import { Container } from '@/components/ui/Container';
import { Skeleton } from '@/components/ui/Skeleton';

const CARDS = Array.from({ length: 6 }, (_, index) => index);
const CHIPS = Array.from({ length: 5 }, (_, index) => index);
const LINE_WIDTHS = ['w-full', 'w-full', 'w-11/12', 'w-full', 'w-4/5', 'w-full', 'w-10/12', 'w-full', 'w-2/3'];

function GuidesListSkeleton() {
  return (
    <>
      <div className="space-y-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>

      <div className="mt-8 flex gap-2 overflow-hidden">
        {CHIPS.map((chip) => (
          <Skeleton key={chip} className="h-8 w-24 shrink-0 rounded-full" />
        ))}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CARDS.map((card) => (
          <div key={card} className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-4 w-16" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-5 w-11/12" />
              <Skeleton className="h-5 w-2/3" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-4/5" />
            </div>
            <Skeleton className="mt-auto h-4 w-24" />
          </div>
        ))}
      </div>
    </>
  );
}

function GuideArticleSkeleton() {
  return (
    <div className="mx-auto max-w-3xl">
      <Skeleton className="h-4 w-56" />

      <div className="mt-8 space-y-4">
        <Skeleton className="h-5 w-24 rounded-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-3/4" />
        <div className="flex gap-4">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-20" />
        </div>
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
  // /guides has two segments when split on "/", /guides/<slug> has three.
  const isArticle = pathname.replace(/\/+$/, '').split('/').length > 2;

  return (
    <Container className="py-8 sm:py-12">
      <div role="status" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading guides…</span>
        {isArticle ? <GuideArticleSkeleton /> : <GuidesListSkeleton />}
      </div>
    </Container>
  );
}
