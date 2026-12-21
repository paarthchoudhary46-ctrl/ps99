import { CODES } from '@/data/codes';
import { GUIDES } from '@/data/guides';
import { ITEMS } from '@/data/items';
import { UPDATES } from '@/data/updates';
import { VIDEOS } from '@/data/videos';
import { CATEGORIES, CATEGORY_LABELS } from '@/lib/types';
import type {
  Category,
  Code,
  Guide,
  Item,
  Rarity,
  SortKey,
  UpdatePost,
  VariantKey,
  VideoEntry,
} from '@/lib/types';

/**
 * Pure, synchronous data helpers. Safe to import from both server and client components
 * (no Node-only APIs). All data comes from the static files in /data.
 */

export interface ItemQuery {
  search?: string;
  category?: Category | 'all';
  rarity?: Rarity | 'all';
  sort?: SortKey;
  variant?: VariantKey;
  limit?: number;
  offset?: number;
}

// ---------- internals ----------

const ACTIVE_ITEMS: Item[] = ITEMS.filter((item) => item.isActive);
const ITEM_BY_SLUG: Map<string, Item> = new Map(ACTIVE_ITEMS.map((item) => [item.slug, item]));

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/** Pre-computed lowercase search text per item (name + rarity + category label). */
const SEARCH_TEXT: Map<string, string> = new Map(
  ACTIVE_ITEMS.map((item) => [item.slug, normalize(`${item.name} ${item.rarity} ${CATEGORY_LABELS[item.category]} ${item.category}`)]),
);

function matchesSearch(item: Item, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const haystack = SEARCH_TEXT.get(item.slug) ?? '';
  return tokens.every((token) => haystack.includes(token));
}

function tokenize(search: string | undefined): string[] {
  if (!search) return [];
  return search
    .split(/\s+/)
    .map(normalize)
    .filter((token) => token.length > 0);
}

function variantValue(item: Item, variant: VariantKey): number | null {
  const v = item.values[variant];
  return typeof v === 'number' ? v : null;
}

function compareByName(a: Item, b: Item): number {
  return a.name.localeCompare(b.name);
}

function sortItems(items: Item[], sort: SortKey, variant: VariantKey): Item[] {
  const list = items.slice();
  switch (sort) {
    case 'value-desc':
    case 'value-asc': {
      const dir = sort === 'value-desc' ? -1 : 1;
      list.sort((a, b) => {
        const av = variantValue(a, variant);
        const bv = variantValue(b, variant);
        if (av === null && bv === null) return compareByName(a, b);
        if (av === null) return 1; // missing variants always last
        if (bv === null) return -1;
        return av === bv ? compareByName(a, b) : (av - bv) * dir;
      });
      break;
    }
    case 'name-asc':
      list.sort(compareByName);
      break;
    case 'change-desc':
      list.sort((a, b) => b.change7d - a.change7d || compareByName(a, b));
      break;
    case 'change-asc':
      list.sort((a, b) => a.change7d - b.change7d || compareByName(a, b));
      break;
    case 'updated-desc':
      list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || compareByName(a, b));
      break;
  }
  return list;
}

// Small cache so paging/filtering repeatedly in the browser stays instant.
const SORTED_CACHE = new Map<string, Item[]>();
const SORTED_CACHE_LIMIT = 60;

function filteredAndSorted(q: ItemQuery): Item[] {
  const category = q.category ?? 'all';
  const rarity = q.rarity ?? 'all';
  const sort: SortKey = q.sort ?? 'value-desc';
  const variant: VariantKey = q.variant ?? 'n';
  const tokens = tokenize(q.search);
  const key = JSON.stringify([category, rarity, sort, variant, tokens]);

  const cached = SORTED_CACHE.get(key);
  if (cached) return cached;

  const filtered = ACTIVE_ITEMS.filter(
    (item) =>
      (category === 'all' || item.category === category) &&
      (rarity === 'all' || item.rarity === rarity) &&
      matchesSearch(item, tokens),
  );
  const result = sortItems(filtered, sort, variant);

  if (SORTED_CACHE.size >= SORTED_CACHE_LIMIT) {
    const oldest = SORTED_CACHE.keys().next().value;
    if (oldest !== undefined) SORTED_CACHE.delete(oldest);
  }
  SORTED_CACHE.set(key, result);
  return result;
}

// ---------- items ----------

/** All active items (unsorted, as written in data/items.ts). */
export function getAllItems(): Item[] {
  return ACTIVE_ITEMS.slice();
}

export function getItemBySlug(slug: string): Item | null {
  return ITEM_BY_SLUG.get(slug) ?? null;
}

export function queryItems(q: ItemQuery = {}): { items: Item[]; total: number } {
  const all = filteredAndSorted(q);
  const offset = Math.max(0, Math.floor(q.offset ?? 0));
  const items =
    q.limit === undefined ? all.slice(offset) : all.slice(offset, offset + Math.max(0, Math.floor(q.limit)));
  return { items, total: all.length };
}

export function getTopItems(limit = 8, variant: VariantKey = 'n'): Item[] {
  return filteredAndSorted({ sort: 'value-desc', variant })
    .filter((item) => item.category !== 'currency' && variantValue(item, variant) !== null)
    .slice(0, Math.max(0, limit));
}

export function getBiggestMovers(limit = 5, direction: 'up' | 'down' = 'up'): Item[] {
  const movers = ACTIVE_ITEMS.filter((item) => item.category !== 'currency').filter((item) =>
    direction === 'up' ? item.change7d > 0 : item.change7d < 0,
  );
  movers.sort((a, b) => (direction === 'up' ? b.change7d - a.change7d : a.change7d - b.change7d) || compareByName(a, b));
  return movers.slice(0, Math.max(0, limit));
}

export function getRelatedItems(item: Item, limit = 6): Item[] {
  const base = variantValue(item, 'n') ?? 1;
  const distance = (other: Item): number => {
    const v = variantValue(other, 'n');
    return v === null ? Number.POSITIVE_INFINITY : Math.abs(Math.log((v + 1) / (base + 1)));
  };
  const others = ACTIVE_ITEMS.filter((other) => other.slug !== item.slug);
  const sameCategory = others.filter((other) => other.category === item.category).sort((a, b) => distance(a) - distance(b));
  const result = sameCategory.slice(0, limit);
  if (result.length < limit) {
    const taken = new Set(result.map((r) => r.slug));
    const sameRarity = others
      .filter((other) => other.rarity === item.rarity && !taken.has(other.slug))
      .sort((a, b) => distance(a) - distance(b));
    result.push(...sameRarity.slice(0, limit - result.length));
  }
  return result;
}

export function getSiteMeta(): {
  itemCount: number;
  categoryCounts: Record<Category, number>;
  lastUpdated: string | null;
  isSampleData: boolean;
} {
  const categoryCounts = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;
  let lastUpdated: string | null = null;
  for (const item of ACTIVE_ITEMS) {
    categoryCounts[item.category] += 1;
    if (lastUpdated === null || item.updatedAt > lastUpdated) lastUpdated = item.updatedAt;
  }
  const isSampleData =
    ITEMS.some((i) => i.isSample) ||
    CODES.some((c) => c.isSample) ||
    VIDEOS.some((v) => v.isSample) ||
    UPDATES.some((u) => u.isSample) ||
    GUIDES.some((g) => g.isSample);
  return { itemCount: ACTIVE_ITEMS.length, categoryCounts, lastUpdated, isSampleData };
}

// ---------- codes, videos, updates, guides ----------

const STATUS_RANK: Record<Code['status'], number> = { active: 0, unknown: 1, expired: 2 };

/** Active first, then unknown, then expired; newest first within each group. */
export function getCodes(): Code[] {
  return CODES.filter(c=>!c.isSample).sort(
    (a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || b.addedAt.localeCompare(a.addedAt),
  );
}

/** Featured first, then newest. */
export function getVideos(): VideoEntry[] {
  return VIDEOS.filter(v=>!v.isSample).sort(
    (a, b) => Number(b.featured) - Number(a.featured) || b.publishedAt.localeCompare(a.publishedAt),
  );
}

/** Newest first. */
export function getUpdates(limit?: number): UpdatePost[] {
  const sorted = UPDATES.slice().sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return limit === undefined ? sorted : sorted.slice(0, Math.max(0, limit));
}

export function getUpdateBySlug(slug: string): UpdatePost | null {
  return UPDATES.find((u) => u.slug === slug) ?? null;
}

/** Newest first. */
export function getGuides(): Guide[] {
  return GUIDES.slice().sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export function getGuideBySlug(slug: string): Guide | null {
  return GUIDES.find((g) => g.slug === slug) ?? null;
}
