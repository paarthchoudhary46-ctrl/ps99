import type { Metadata } from 'next';
import Link from 'next/link';
import {LegacyRedirect} from '@/components/layout/LegacyRedirect';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, CalendarDays, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Container } from '@/components/ui/Container';
import { JsonLd } from '@/components/content/JsonLd';
import { MarkdownRenderer } from '@/components/content/MarkdownRenderer';
import { ShareButtons } from '@/components/content/ShareButtons';
import { TableOfContents } from '@/components/content/TableOfContents';
import { compareNewest, formatPostDate } from '@/components/content/dates';
import { extractHeadings } from '@/components/content/headings';
import { getGuideBySlug, getGuides } from '@/lib/data';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import { cn } from '@/lib/utils';

interface GuidePageProps {
  params: { slug: string };
}

export const dynamicParams = false;

export function generateStaticParams() {
  return getGuides().map((guide) => ({ slug: guide.slug }));
}

export function generateMetadata({ params }: GuidePageProps): Metadata {
  const guide = getGuideBySlug(params.slug);
  if (!guide) return { title: { absolute: `Guide not found | ${SITE_NAME}` } };

  if (guide.isSample) return {robots:{index:false,follow:false}};
  const title = `${guide.title} | ${SITE_NAME}`;
  const url = `${SITE_URL}/guides/${guide.slug}/`;

  return {
    title: { absolute: title },
    description: guide.summary,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      title,
      description: guide.summary,
      url,
      siteName: SITE_NAME,
      publishedTime: guide.publishedAt,
      modifiedTime: guide.publishedAt,
      section: guide.category,
    },
    twitter: { card: 'summary', title, description: guide.summary },
  };
}

export default function GuidePage({ params }: GuidePageProps) {
  const guide = getGuideBySlug(params.slug);
  if (!guide) notFound();
  if (guide.isSample) return <LegacyRedirect href="/guides/"/>;

  const guides = [...getGuides()].sort(compareNewest);
  const index = guides.findIndex((entry) => entry.slug === guide.slug);
  const next = guides.length > 1 ? guides[(index + 1) % guides.length] : null;

  const headings = extractHeadings(guide.body);
  const showToc = headings.length >= 2;
  const url = `${SITE_URL}/guides/${guide.slug}/`;

  return (
    <Container className="py-8 sm:py-12">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: guide.title,
          description: guide.summary,
          articleSection: guide.category,
          datePublished: guide.publishedAt,
          dateModified: guide.publishedAt,
          mainEntityOfPage: url,
          publisher: { '@type': 'Organization', name: SITE_NAME },
        }}
      />

      <Link
        href="/guides"
        className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All guides
      </Link>

      <article className="mt-6">
        <header className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="primary">{guide.category}</Badge>
            {guide.isSample && <Badge tone="neutral">Sample content</Badge>}
          </div>
          <h1 className="mt-4 text-balance font-display text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
            {guide.title}
          </h1>
          <p className="mt-4 text-lg leading-8 text-muted">{guide.summary}</p>
          <p className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              <time dateTime={guide.publishedAt}>{formatPostDate(guide.publishedAt)}</time>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4" aria-hidden="true" />
              {guide.readMinutes} min read
            </span>
          </p>
        </header>

        <div
          className={cn(
            'mt-10 grid gap-8 border-t border-border pt-8 lg:gap-14',
            showToc && 'lg:grid-cols-[minmax(0,70ch)_16rem] lg:justify-between',
          )}
        >
          {showToc && (
            <aside className="lg:order-2">
              <TableOfContents headings={headings} className="lg:sticky lg:top-24" />
            </aside>
          )}

          <div className="min-w-0 lg:order-1">
            <MarkdownRenderer source={guide.body} />

            <section aria-label="Share this guide" className="mt-12 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted">Found this useful? Send it to a trading buddy.</p>
              <ShareButtons url={url} title={guide.title} />
            </section>

            {next && (
              <section aria-label="Next guide" className="mt-8">
                <Link
                  href={`/guides/${next.slug}`}
                  className="group flex items-center justify-between gap-6 rounded-2xl border border-border bg-surface p-5 transition-colors duration-200 hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 sm:p-6"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">Read next</p>
                    <p className="mt-1.5 line-clamp-2 font-display text-lg font-semibold leading-snug text-foreground sm:text-xl">
                      {next.title}
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-muted">{next.summary}</p>
                    <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <Badge tone="primary">{next.category}</Badge>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {next.readMinutes} min read
                      </span>
                    </p>
                  </div>
                  <ArrowRight
                    className="h-5 w-5 shrink-0 text-primary transition-transform duration-200 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
              </section>
            )}
          </div>
        </div>
      </article>
    </Container>
  );
}
