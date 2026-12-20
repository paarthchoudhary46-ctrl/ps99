import type { MetadataRoute } from 'next';
import { getAllItems, getGuides, getSiteMeta, getUpdates } from '@/lib/data';
import { absoluteUrl } from '@/lib/seo';
import { NAV_LINKS } from '@/lib/site';

export const dynamic = 'force-static';

type SitemapEntry = MetadataRoute.Sitemap[number];
type Frequency = NonNullable<SitemapEntry['changeFrequency']>;

interface RouteMeta {
  changeFrequency: Frequency;
  priority: number;
}

const ROUTE_META: Record<string, RouteMeta> = {
  '/': { changeFrequency: 'daily', priority: 1 },
  '/values': { changeFrequency: 'daily', priority: 0.9 },
  '/calculator': { changeFrequency: 'monthly', priority: 0.8 },
  '/codes': { changeFrequency: 'daily', priority: 0.8 },
};

const DEFAULT_ROUTE_META: RouteMeta = { changeFrequency: 'weekly', priority: 0.6 };

export default function sitemap(): MetadataRoute.Sitemap {
  const { lastUpdated } = getSiteMeta();

  const staticEntries: MetadataRoute.Sitemap = NAV_LINKS.map(({ href }) => ({
    url: absoluteUrl(href),
    ...(ROUTE_META[href] ?? DEFAULT_ROUTE_META),
    ...(lastUpdated && (href === '/' || href === '/values') ? { lastModified: lastUpdated } : {}),
  }));

  const itemEntries: MetadataRoute.Sitemap = getAllItems().map((item) => ({
    url: absoluteUrl(`/values/${item.slug}`),
    lastModified: item.updatedAt,
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  const guideEntries: MetadataRoute.Sitemap = getGuides().map((guide) => ({
    url: absoluteUrl(`/guides/${guide.slug}`),
    lastModified: guide.publishedAt,
    changeFrequency: 'monthly',
    priority: 0.6,
  }));

  const updateEntries: MetadataRoute.Sitemap = getUpdates().map((update) => ({
    url: absoluteUrl(`/updates/${update.slug}`),
    lastModified: update.publishedAt,
    changeFrequency: 'monthly',
    priority: 0.5,
  }));

  return [...staticEntries, ...itemEntries, ...guideEntries, ...updateEntries];
}
