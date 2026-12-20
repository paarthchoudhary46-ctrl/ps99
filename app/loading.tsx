import { Container } from '@/components/ui/Container';
import { Skeleton } from '@/components/ui/Skeleton';

const CARDS = Array.from({ length: 6 }, (_, index) => index);

export default function Loading() {
  return (
    <Container className="py-8 sm:py-12">
      <div role="status" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading page…</span>

        <div className="space-y-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-72 max-w-full" />
          <Skeleton className="h-4 w-full max-w-xl" />
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CARDS.map((card) => (
            <div key={card} className="space-y-4 rounded-2xl border border-border bg-surface p-5">
              <div className="flex items-center gap-3">
                <Skeleton className="h-12 w-12 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-5/6" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Container>
  );
}
