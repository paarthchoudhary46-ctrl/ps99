import type { Metadata } from 'next';
import { RARITY_STYLES } from '@/lib/rarity';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import { CATEGORY_LABELS } from '@/lib/types';
import type { Item } from '@/lib/types';

export type JsonLd = Record<string, unknown>;

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BuildMetadataInput {
  title: string;
  description: string;
  path: string;
  image?: string;
}

/** Site origin without a trailing slash. */
export const SITE_ORIGIN = SITE_URL.replace(/\/+$/, '');

const DEFAULT_IMAGE_PATH = '/opengraph-image';
const OG_WIDTH = 1200;
const OG_HEIGHT = 630;
const DESCRIPTION_MAX = 160;

/** Absolute page URL. Pages end with a slash because the site exports with trailingSlash. */
export function absoluteUrl(path = '/'): string {
  const withLeading = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_ORIGIN}${withLeading.endsWith('/') ? withLeading : `${withLeading}/`}`;
}

/** Absolute URL for a file (image, icon). Never gets a trailing slash. */
function assetUrl(src: string): string {
  if (/^https?:\/\//i.test(src)) return src;
  return `${SITE_ORIGIN}${src.startsWith('/') ? src : `/${src}`}`;
}

function withSiteName(title: string): string {
  return title.toLowerCase().includes(SITE_NAME.toLowerCase()) ? title : `${title} | ${SITE_NAME}`;
}

function tidyDescription(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= DESCRIPTION_MAX) return clean;
  const cut = clean.slice(0, DESCRIPTION_MAX - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/**
 * Canonical, OpenGraph and Twitter metadata for a page.
 * The title is set as absolute ("Title | PS99 Values") so it does not depend on a layout template.
 */
export function buildMetadata({ title, description, path, image }: BuildMetadataInput): Metadata {
  const fullTitle = withSiteName(title);
  const summary = tidyDescription(description);
  const url = absoluteUrl(path);
  const imageUrl = assetUrl(image ?? DEFAULT_IMAGE_PATH);
  const ogImage = image
    ? { url: imageUrl, alt: fullTitle }
    : { url: imageUrl, width: OG_WIDTH, height: OG_HEIGHT, alt: fullTitle };

  return {
    title: { absolute: fullTitle },
    description: summary,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      locale: 'en_US',
      title: fullTitle,
      description: summary,
      url,
      images: [ogImage],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description: summary,
      images: [imageUrl],
    },
  };
}

/** Structured data for an item page. Placeholder (sample) items never publish a modified date. */
export function itemJsonLd(item: Item): JsonLd {
  const url = absoluteUrl(`/values/${item.slug}`);
  const description =
    item.description ?? `${item.name} trading value, demand and price trend in Pet Simulator 99.`;

  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    url,
    name: `${item.name} value`,
    description,
    inLanguage: 'en',
    keywords: [item.name, CATEGORY_LABELS[item.category], RARITY_STYLES[item.rarity].label, 'Pet Simulator 99', 'value'].join(', '),
    ...(item.isSample ? {} : { dateModified: item.updatedAt }),
    isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${SITE_ORIGIN}/` },
    about: {
      '@type': 'Thing',
      name: item.name,
      description,
      ...(item.imageUrl ? { image: assetUrl(item.imageUrl) } : {}),
    },
    ...(item.imageUrl ? { primaryImageOfPage: { '@type': 'ImageObject', url: assetUrl(item.imageUrl) } } : {}),
  };
}

/** BreadcrumbList structured data. Items without an href (the current page) omit the `item` URL. */
export function breadcrumbJsonLd(items: BreadcrumbItem[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((entry, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: entry.label,
      ...(entry.href ? { item: absoluteUrl(entry.href) } : {}),
    })),
  };
}

/** Serialises JSON-LD for a <script type="application/ld+json"> tag without allowing "</script>" to break out. */
export function jsonLdString(data: JsonLd): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
