import Link from 'next/link';
import { ArrowRight, CalendarDays, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';
import type { Guide } from '@/lib/types';
import { formatPostDate } from './dates';

interface GuideCardProps {
  guide: Guide;
  variant?: 'default' | 'featured';
}

function GuideMeta({ guide }: { guide: Guide }) {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
      <span className="inline-flex items-center gap-1.5">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        {guide.readMinutes} min read
      </span>
      <span className="inline-flex items-center gap-1.5">
        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
        <time dateTime={guide.publishedAt}>{formatPostDate(guide.publishedAt)}</time>
      </span>
    </p>
  );
}

export function GuideCard({ guide, variant = 'default' }: GuideCardProps) {
  const featured = variant === 'featured';
  const href = `/guides/${guide.slug}`;

  return (
    <article
      className={cn(
        'group relative flex flex-col overflow-hidden border border-border bg-surface transition-colors duration-200 hover:border-primary/50 focus-within:border-primary/50',
        featured ? 'rounded-3xl p-6 sm:p-10' : 'h-full rounded-2xl p-5 sm:p-6',
      )}
    >
      {featured && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/20 blur-3xl transition-opacity duration-300 group-hover:opacity-80"
        />
      )}

      <div className={cn('relative flex flex-1 flex-col', featured && 'max-w-2xl')}>
        <div className="flex flex-wrap items-center gap-2">
          {featured && <Badge tone="primary">Featured</Badge>}
          <Badge tone={featured ? 'accent' : 'primary'}>{guide.category}</Badge>
          {guide.isSample && <Badge tone="neutral">Sample</Badge>}
        </div>

        {featured ? (
          <h2 className="mt-4 text-balance font-display text-2xl font-semibold tracking-tight text-foreground sm:text-4xl">
            <Link
              href={href}
              className="rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            >
              {guide.title}
            </Link>
          </h2>
        ) : (
          <h3 className="mt-3 text-balance font-display text-lg font-semibold leading-snug tracking-tight text-foreground sm:text-xl">
            <Link
              href={href}
              className="rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            >
              {guide.title}
            </Link>
          </h3>
        )}

        <p className={cn('mt-3 text-muted', featured ? 'text-base leading-7 sm:text-lg sm:leading-8' : 'line-clamp-3 text-sm leading-6')}>
          {guide.summary}
        </p>

        <div className={cn('flex flex-wrap items-center justify-between gap-3', featured ? 'mt-8' : 'mt-auto pt-5')}>
          <GuideMeta guide={guide} />
          <span
            aria-hidden="true"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary"
          >
            {featured ? 'Read guide' : 'Read'}
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </article>
  );
}
