import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { UpdatePost } from '@/lib/types';
import { formatPostDate } from './dates';

interface UpdateNavProps {
  /** The update published just before this one. */
  previous: UpdatePost | null;
  /** The update published just after this one. */
  next: UpdatePost | null;
}

const CARD =
  'group flex h-full flex-col gap-1.5 rounded-2xl border border-border bg-surface p-5 transition-colors duration-200 hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60';

export function UpdateNav({ previous, next }: UpdateNavProps) {
  if (!previous && !next) return null;

  return (
    <nav aria-label="More updates" className="grid gap-4 sm:grid-cols-2">
      {previous ? (
        <Link href={`/updates/${previous.slug}`} rel="prev" className={CARD}>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
            <ArrowLeft
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-1"
              aria-hidden="true"
            />
            Previous update
          </span>
          <span className="line-clamp-2 font-display text-base font-semibold leading-snug text-foreground">
            {previous.title}
          </span>
          <time dateTime={previous.publishedAt} className="text-xs text-muted">
            {formatPostDate(previous.publishedAt)}
          </time>
        </Link>
      ) : (
        <div aria-hidden="true" className="hidden sm:block" />
      )}

      {next && (
        <Link href={`/updates/${next.slug}`} rel="next" className={`${CARD} sm:items-end sm:text-right`}>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
            Next update
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1"
              aria-hidden="true"
            />
          </span>
          <span className="line-clamp-2 font-display text-base font-semibold leading-snug text-foreground">
            {next.title}
          </span>
          <time dateTime={next.publishedAt} className="text-xs text-muted">
            {formatPostDate(next.publishedAt)}
          </time>
        </Link>
      )}
    </nav>
  );
}
