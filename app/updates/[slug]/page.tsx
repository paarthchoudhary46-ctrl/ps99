import type { Metadata } from 'next';
import Link from 'next/link';
import {LegacyRedirect} from '@/components/layout/LegacyRedirect';
import { notFound } from 'next/navigation';
import { ArrowLeft, CalendarDays, ShieldCheck, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Container } from '@/components/ui/Container';
import { JsonLd } from '@/components/content/JsonLd';
import { MarkdownRenderer } from '@/components/content/MarkdownRenderer';
import { ShareButtons } from '@/components/content/ShareButtons';
import { SourceBadge } from '@/components/content/SourceBadge';
import { SourceLink } from '@/components/content/SourceLink';
import { UpdateNav } from '@/components/content/UpdateNav';
import { compareNewest, formatPostDate } from '@/components/content/dates';
import { getUpdateBySlug, getUpdates } from '@/lib/data';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import { cn } from '@/lib/utils';

interface UpdatePageProps {
  params: { slug: string };
}

export const dynamicParams = false;

export function generateStaticParams() {
  return getUpdates().map((update) => ({ slug: update.slug }));
}

export function generateMetadata({ params }: UpdatePageProps): Metadata {
  const update = getUpdateBySlug(params.slug);
  if (!update) return { title: { absolute: `Update not found | ${SITE_NAME}` } };

  if (update.isSample) return {robots:{index:false,follow:false}};
  const title = `${update.title} | ${SITE_NAME}`;
  const url = `${SITE_URL}/updates/${update.slug}/`;

  return {
    title: { absolute: title },
    description: update.summary,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      title,
      description: update.summary,
      url,
      siteName: SITE_NAME,
      publishedTime: update.publishedAt,
      modifiedTime: update.publishedAt,
      section: update.source === 'official' ? 'Official updates' : 'Community updates',
      tags: update.tags,
    },
    twitter: { card: 'summary', title, description: update.summary },
  };
}

export default function UpdatePage({ params }: UpdatePageProps) {
  const update = getUpdateBySlug(params.slug);
  if (!update) notFound();
  if (update.isSample) return <LegacyRedirect href="/updates/"/>;

  const updates = [...getUpdates()].sort(compareNewest);
  const index = updates.findIndex((entry) => entry.slug === update.slug);
  const next = index > 0 ? updates[index - 1] : null;
  const previous = index >= 0 && index < updates.length - 1 ? updates[index + 1] : null;

  const url = `${SITE_URL}/updates/${update.slug}/`;
  const official = update.source === 'official';
  const hasSourceLink = update.sourceUrl !== null && /^https?:\/\//i.test(update.sourceUrl);
  const SourceIcon = official ? ShieldCheck : Users;

  return (
    <Container className="py-8 sm:py-12">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: update.title,
          description: update.summary,
          keywords: update.tags.join(', '),
          datePublished: update.publishedAt,
          dateModified: update.publishedAt,
          mainEntityOfPage: url,
          publisher: { '@type': 'Organization', name: SITE_NAME },
        }}
      />

      <Link
        href="/updates"
        className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All updates
      </Link>

      <article className="mt-6 max-w-[70ch]">
        <header>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <SourceBadge source={update.source} />
            {update.isSample && <Badge tone="neutral">Sample content</Badge>}
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              <time dateTime={update.publishedAt}>{formatPostDate(update.publishedAt)}</time>
            </span>
          </div>

          <h1 className="mt-4 text-balance font-display text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
            {update.title}
          </h1>
          <p className="mt-4 text-lg leading-8 text-muted">{update.summary}</p>

          {update.tags.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-1.5" aria-label="Tags">
              {update.tags.map((tag) => (
                <li key={tag}>
                  <Badge tone="neutral">#{tag}</Badge>
                </li>
              ))}
            </ul>
          )}
        </header>

        <aside
          aria-label="Source of this update"
          className={cn(
            'mt-8 flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5',
            official ? 'border-success/30 bg-success/5' : 'border-warning/30 bg-warning/5',
          )}
        >
          <div className="flex items-start gap-3">
            <SourceIcon
              className={cn('mt-0.5 h-5 w-5 shrink-0', official ? 'text-success' : 'text-warning')}
              aria-hidden="true"
            />
            <div className="min-w-0 text-sm leading-6">
              <p className="font-semibold text-foreground">{official ? 'Official announcement' : 'Community post'}</p>
              <p className="text-muted">
                {official
                  ? hasSourceLink
                    ? 'Summarised from the game’s own announcement. The original has the full details.'
                    : 'Summarised from the game’s own announcements, but no source link is available for this post.'
                  : 'Written by the community. This is not an official announcement from the game.'}
              </p>
            </div>
          </div>
          {hasSourceLink && update.sourceUrl && <SourceLink href={update.sourceUrl} variant="button" className="shrink-0" />}
        </aside>

        <div className="mt-10">
          <MarkdownRenderer source={update.body} />
        </div>

        <section
          aria-label="Share this update"
          className="mt-12 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm text-muted">Share this update with your friends.</p>
          <ShareButtons url={url} title={update.title} />
        </section>

        <div className="mt-8">
          <UpdateNav previous={previous} next={next} />
        </div>
      </article>
    </Container>
  );
}
