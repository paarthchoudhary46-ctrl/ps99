import Link from 'next/link';
import type { UpdatePost } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/format';
import { SectionHeader } from './SectionHeader';

export function UpdatesPreview({ updates }: { updates: UpdatePost[] }) {
  return (
    <section aria-labelledby="home-updates">
      <SectionHeader
        id="home-updates"
        title="Latest updates"
        description="Changes in the game itself."
        href="/updates/"
        linkLabel="All updates"
      />
      {updates.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border bg-surface px-6 py-10 text-center text-sm text-muted">
          No updates posted yet.
        </p>
      ) : (
        <ul className="grid gap-4">
          {updates.map((u) => (
            <li key={u.slug}>
              <Link
                href={`/updates/${u.slug}/`}
                className="group block rounded-2xl border border-border bg-surface p-5 transition duration-200 hover:border-primary/50 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 motion-safe:hover:-translate-y-0.5"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <Badge tone={u.source === 'official' ? 'primary' : 'neutral'}>
                    {u.source === 'official' ? 'Official' : 'Community'}
                  </Badge>
                  <time dateTime={u.publishedAt}>{formatDate(u.publishedAt)}</time>
                </div>
                <h3 className="mt-2 font-display text-base font-semibold text-foreground group-hover:text-accent">{u.title}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{u.summary}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
