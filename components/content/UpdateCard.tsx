import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type { UpdatePost } from '@/lib/types';
import { formatPostDate } from './dates';
import { SourceBadge } from './SourceBadge';
import { SourceLink } from './SourceLink';

interface UpdateCardProps {
  update: UpdatePost;
  /** When provided, tags become buttons that filter the timeline. */
  onTagClick?: (tag: string) => void;
  activeTag?: string;
}

export function UpdateCard({ update, onTagClick, activeTag }: UpdateCardProps) {
  const hasSourceLink = update.sourceUrl !== null && /^https?:\/\//i.test(update.sourceUrl);

  return (
    <article className="group relative rounded-2xl border border-border bg-surface p-5 transition-colors duration-200 hover:border-primary/40 focus-within:border-primary/40 sm:p-6">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <SourceBadge source={update.source} />
        {update.isSample && <Badge tone="neutral">Sample</Badge>}
        <time dateTime={update.publishedAt}>{formatPostDate(update.publishedAt)}</time>
      </div>

      <h3 className="mt-3 text-balance font-display text-lg font-semibold leading-snug tracking-tight text-foreground sm:text-xl">
        <Link
          href={`/updates/${update.slug}`}
          className="rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
        >
          {update.title}
        </Link>
      </h3>

      <p className="mt-2 text-sm leading-6 text-muted sm:text-base sm:leading-7">{update.summary}</p>

      {update.tags.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Tags">
          {update.tags.map((tag) => (
            <li key={tag}>
              {onTagClick ? (
                <button
                  type="button"
                  onClick={() => onTagClick(tag)}
                  aria-pressed={activeTag === tag}
                  aria-label={`Filter by tag ${tag}`}
                  className="relative z-10 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                >
                  <Badge tone={activeTag === tag ? 'primary' : 'neutral'}>#{tag}</Badge>
                </button>
              ) : (
                <Badge tone="neutral">#{tag}</Badge>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {hasSourceLink && update.sourceUrl ? (
          <SourceLink href={update.sourceUrl} className="relative z-10" />
        ) : update.source === 'official' ? (
          <span className="text-xs text-muted">No source link available</span>
        ) : (
          <span className="text-xs text-muted">Community post, not an official announcement</span>
        )}
        <span aria-hidden="true" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
          Read update
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
        </span>
      </div>
    </article>
  );
}
