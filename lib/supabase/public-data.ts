/**
 * Typed, paginated PUBLIC reads for the static-export site (browser only).
 *
 * - Uses only the shared publishable-key client; call from client components after mount.
 * - Explicit column lists (never `select('*')`); internal columns such as source_id, import_run_id,
 *   created_at and the is_active / is_published flags are never requested.
 * - RAP / Exists values come from `value_text` (exact decimal string). "0" is an explicitly
 *   reported zero; a missing observation is `null` / an absent row. Never test values by
 *   truthiness and never convert them to JS numbers.
 * - Sources are never merged: every market row and attribution entry carries its own source_key.
 * - Empty results (`ok: true`, no rows) are distinct from failures (`ok: false`). Nothing here
 *   fabricates a fallback value.
 *
 * Row visibility is decided by the database (RLS / bounded RPCs); this module only reads.
 */
import type { Database, Json } from './database.types';
import { getSupabaseClient } from './client';

// ---------------------------------------------------------------------------------------------
// Limits
// ---------------------------------------------------------------------------------------------

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 200;
/** Maximum variants per market_latest request. */
export const MAX_VARIANT_IDS = 100;
/** The RPC accepts at most 100 source keys per call. */
export const MAX_ATTRIBUTION_BATCH = 100;
/** Total keys per fetchSourceAttribution call (sent as sequential batches of 100). */
export const MAX_ATTRIBUTION_KEYS = 500;

const SOURCE_KEY_PATTERN = /^[a-z0-9]+(_[a-z0-9]+)*$/;
const VALUE_TEXT_PATTERN = /^(0|[1-9][0-9]{0,19})$/; // exact whole number, up to 20 digits

// ---------------------------------------------------------------------------------------------
// Result types
// ---------------------------------------------------------------------------------------------

export type PublicDataErrorKind =
  | 'client_unavailable' // Supabase env not configured / not in the browser
  | 'invalid_input' // rejected before any request was made
  | 'request_failed' // Supabase returned an error or the request threw
  | 'malformed_response'; // response did not match the expected public shape

export interface PublicDataError {
  kind: PublicDataErrorKind;
  message: string;
  /** Postgres / PostgREST error code when available. */
  code?: string;
}

export type PublicDataResult<T> = { ok: true; data: T } | { ok: false; error: PublicDataError };

export interface PageOptions {
  /** 1 to MAX_PAGE_SIZE (default DEFAULT_PAGE_SIZE). */
  limit?: number;
  /** Keyset cursor: return rows with id greater than this (use the previous page's nextCursor). */
  after?: number;
}

export interface Page<T> {
  rows: T[];
  /** Pass as `after` to fetch the next page; null when there are no further rows. */
  nextCursor: number | null;
}

// ---------------------------------------------------------------------------------------------
// Public row shapes (derived from the generated types; column lists are compile-time checked)
// ---------------------------------------------------------------------------------------------

type Tables = Database['public']['Tables'];

const ITEM_COLUMNS = [
  'id',
  'canonical_key',
  'slug',
  'display_name',
  'game_category',
  'catalogue_art',
  'rarity',
  'kind',
  'tier',
  'tradeable',
  'description',
  'first_seen_at',
  'last_seen_at',
] as const satisfies readonly (keyof Tables['items']['Row'])[];

const ITEM_VARIANT_COLUMNS = [
  'id',
  'item_id',
  'variant_key',
  'pet_type',
  'shiny',
  'tier',
  'modifiers',
  'first_seen_at',
  'last_seen_at',
] as const satisfies readonly (keyof Tables['item_variants']['Row'])[];

const MARKET_LATEST_COLUMNS = [
  'id',
  'variant_id',
  'source_key',
  'metric',
  'value_text',
  'provider_observed_at',
  'fetched_at',
  'updated_at',
] as const satisfies readonly (keyof Tables['market_latest']['Row'])[];

export type PublicItem = Pick<Tables['items']['Row'], (typeof ITEM_COLUMNS)[number]>;
export type PublicItemVariant = Pick<
  Tables['item_variants']['Row'],
  (typeof ITEM_VARIANT_COLUMNS)[number]
>;

export type MarketMetric = 'rap' | 'exists';

/**
 * One latest observation for one variant, source and metric.
 * `value_text`: exact decimal string. "0" = explicitly reported zero. `null` = no usable value
 * (the generated type allows null for the generated column; the database never stores a missing
 * value as zero).
 */
export type PublicMarketLatest = Omit<
  Pick<Tables['market_latest']['Row'], (typeof MARKET_LATEST_COLUMNS)[number]>,
  'metric' | 'value_text'
> & {
  metric: MarketMetric;
  value_text: string | null;
};

export interface PublicSourceAttribution {
  source_key: string;
  display_name: string;
  attribution_required: boolean;
  /** Null when no text applies (generated types say string; the database returns null when not required). */
  attribution_text: string | null;
}

// ---------------------------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------------------------

/** Minimal structural view of the PostgREST builder, so this file does not depend on its generics. */
interface FilterQuery
  extends PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }> {
  eq(column: string, value: string | number): FilterQuery;
  ilike(column: string, pattern: string): FilterQuery;
  in(column: string, values: readonly (string | number)[]): FilterQuery;
  gt(column: string, value: number): FilterQuery;
  order(column: string, options: { ascending: boolean }): FilterQuery;
  limit(count: number): FilterQuery;
}

type RpcResponse = PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;

function fail<T = never>(kind: PublicDataErrorKind, message: string, code?: string): PublicDataResult<T> {
  return { ok: false, error: code ? { kind, message, code } : { kind, message } };
}

function isPositiveInt(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function resolvePage(options?: PageOptions): PublicDataResult<{ limit: number; after: number }> {
  const limit = options?.limit === undefined ? DEFAULT_PAGE_SIZE : options.limit;
  const after = options?.after === undefined ? 0 : options.after;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE) {
    return fail('invalid_input', `limit must be an integer from 1 to ${MAX_PAGE_SIZE}.`);
  }
  if (!Number.isSafeInteger(after) || after < 0) {
    return fail('invalid_input', 'after must be a non-negative integer.');
  }
  return { ok: true, data: { limit, after } };
}

function validSourceKey(key: unknown): key is string {
  return typeof key === 'string' && key.length <= 100 && SOURCE_KEY_PATTERN.test(key);
}

async function fetchPage<Row extends { id: number }>(args: {
  table: keyof Tables;
  columns: readonly string[];
  options: PageOptions | undefined;
  refine?: (query: FilterQuery) => FilterQuery;
  parseRow: (raw: unknown) => Row | null;
}): Promise<PublicDataResult<Page<Row>>> {
  const page = resolvePage(args.options);
  if (!page.ok) return page;
  const { limit, after } = page.data;

  let data: unknown;
  try {
    const client = getSupabaseClient();
    if (!client) {
      return fail('client_unavailable', 'Supabase is not configured or not available in this context.');
    }
    let query = client.from(args.table).select(args.columns.join(',')) as unknown as FilterQuery;
    if (args.refine) query = args.refine(query);
    if (after > 0) query = query.gt('id', after);
    // Keyset pagination: fetch one extra row to learn whether another page exists.
    query = query.order('id', { ascending: true }).limit(limit + 1);
    const response = await query;
    if (response.error) {
      return fail('request_failed', response.error.message, response.error.code);
    }
    data = response.data;
  } catch (err) {
    return fail('request_failed', err instanceof Error ? err.message : 'Request failed.');
  }

  if (!Array.isArray(data) || data.length > limit + 1) {
    return fail('malformed_response', `Expected a bounded array of ${args.table} rows.`);
  }

  const hasMore = data.length > limit;
  const rows: Row[] = [];
  let previousId = after;
  // Validate the lookahead row too, and reject unordered or duplicate IDs.
  for (const raw of data) {
    const row = args.parseRow(raw);
    if (!row || row.id <= previousId) {
      return fail('malformed_response', `Unexpected or unordered ${args.table} row.`);
    }
    previousId = row.id;
    if (rows.length < limit) rows.push(row);
  }
  const last = rows.length > 0 ? rows[rows.length - 1] : undefined;
  return { ok: true, data: { rows, nextCursor: hasMore && last ? last.id : null } };
}

// Validate all selected fields and project them explicitly, rather than trusting a cast.
function isText(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}
function isNullableText(v: unknown): v is string | null {
  return v === null || typeof v === 'string';
}
function isNullableBoolean(v: unknown): v is boolean | null {
  return v === null || typeof v === 'boolean';
}
function isNullableTier(v: unknown): v is number | null {
  return v === null || (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0);
}
function isTimestamp(v: unknown): v is string {
  return typeof v === 'string' && Number.isFinite(Date.parse(v));
}
function parseItem(raw: unknown): PublicItem | null {
  if (!isRecord(raw) || !isPositiveInt(raw.id) ||
      !isText(raw.canonical_key) || !isText(raw.slug) || !isText(raw.display_name) ||
      !isText(raw.game_category) || !isNullableText(raw.rarity) || !isNullableText(raw.kind) ||
      !isNullableTier(raw.tier) || !isNullableBoolean(raw.tradeable) ||
      !isNullableText(raw.description) || !isTimestamp(raw.first_seen_at) ||
      !isTimestamp(raw.last_seen_at)) return null;
  return {
    id: raw.id, canonical_key: raw.canonical_key, slug: raw.slug,
    display_name: raw.display_name, game_category: raw.game_category,
    catalogue_art: typeof raw.catalogue_art==='string' ? raw.catalogue_art : null, rarity: raw.rarity, kind: raw.kind, tier: raw.tier, tradeable: raw.tradeable,
    description: raw.description, first_seen_at: raw.first_seen_at, last_seen_at: raw.last_seen_at,
  };
}

function parseItemVariant(raw: unknown): PublicItemVariant | null {
  if (!isRecord(raw) || !isPositiveInt(raw.id) || !isPositiveInt(raw.item_id) ||
      !isText(raw.variant_key) || !isNullableText(raw.pet_type) ||
      !isNullableBoolean(raw.shiny) || !isNullableTier(raw.tier) ||
      !isRecord(raw.modifiers) || !isTimestamp(raw.first_seen_at) ||
      !isTimestamp(raw.last_seen_at)) return null;
  if (raw.pet_type !== null && !['normal', 'golden', 'rainbow'].includes(raw.pet_type)) return null;
  return {
    id: raw.id, item_id: raw.item_id, variant_key: raw.variant_key,
    pet_type: raw.pet_type, shiny: raw.shiny, tier: raw.tier,
    modifiers: raw.modifiers as NonNullable<Json>,
    first_seen_at: raw.first_seen_at, last_seen_at: raw.last_seen_at,
  };
}

function parseMarketLatest(raw: unknown): PublicMarketLatest | null {
  if (!isRecord(raw) || !isPositiveInt(raw.id) || !isPositiveInt(raw.variant_id)) return null;
  if (!validSourceKey(raw.source_key)) return null;
  if (raw.metric !== 'rap' && raw.metric !== 'exists') return null;
  const valueText = raw.value_text;
  if (valueText !== null && (typeof valueText !== 'string' || !VALUE_TEXT_PATTERN.test(valueText))) {
    return null; // never coerce or repair a malformed value
  }
  if (!isTimestamp(raw.fetched_at) || !isTimestamp(raw.updated_at)) return null;
  if (raw.provider_observed_at !== null && !isTimestamp(raw.provider_observed_at)) return null;
  return {
    id: raw.id,
    variant_id: raw.variant_id,
    source_key: raw.source_key,
    metric: raw.metric,
    value_text: valueText,
    provider_observed_at: raw.provider_observed_at,
    fetched_at: raw.fetched_at,
    updated_at: raw.updated_at,
  };
}

// ---------------------------------------------------------------------------------------------
// items
// ---------------------------------------------------------------------------------------------

export interface ItemFilters extends PageOptions {
  /** Official category (items.game_category). */
  category?: string;
  kind?: string;
  slug?: string;
  search?: string;
  ids?: readonly number[];
}

export async function fetchPublicItems(filters: ItemFilters = {}): Promise<PublicDataResult<Page<PublicItem>>> {
  if (!isRecord(filters)) return fail('invalid_input', 'Expected item filters.');
  const { category, kind, slug, search, ids } = filters;
  for (const value of [category, kind, slug]) {
    if (value !== undefined && (typeof value !== 'string' || !value.trim() || value.length > 200 || /[\x00-\x1f]/.test(value))) {
      return fail('invalid_input', 'Expected a non-empty filter of at most 200 characters.');
    }
  }
  if (search !== undefined && (typeof search !== 'string' || !search.trim() || search.length > 80 || /[\x00-\x1f*]/.test(search))) {
    return fail('invalid_input', 'Search must be 1–80 characters without wildcards.');
  }
  if (ids !== undefined && (!Array.isArray(ids) || ids.length < 1 || ids.length > MAX_VARIANT_IDS || !Array.from(ids).every(isPositiveInt))) {
    return fail('invalid_input', 'ids must contain 1 to 100 positive integers.');
  }
  const pattern = search === undefined ? undefined : '%' + search.replace(/[\\%_]/g, (character) => '\\' + character) + '%';
  return fetchPage<PublicItem>({
    table: 'items',
    columns: ITEM_COLUMNS,
    options: filters,
    refine: (q) => {
      let query = q;
      if (ids !== undefined) query = query.in('id', ids);
      if (typeof category === 'string') query = query.eq('game_category', category);
      if (typeof kind === 'string') query = query.eq('kind', kind);
      if (typeof slug === 'string') query = query.eq('slug', slug);
      if (pattern !== undefined) query = query.ilike('display_name', pattern);
      return query;
    },
    parseRow: (raw) => {
      const row = parseItem(raw);
      return row && (category === undefined || row.game_category === category)
        && (kind === undefined || row.kind === kind) && (slug === undefined || row.slug === slug)
        && (ids === undefined || ids.includes(row.id)) ? row : null;
    },
  });
}

// ---------------------------------------------------------------------------------------------
// item_variants
// ---------------------------------------------------------------------------------------------

export interface ItemVariantFilters extends PageOptions {
  /** Restrict to the variants of one item. */
  itemId?: number;
  itemIds?: readonly number[];
  variantIds?: readonly number[];
}

export async function fetchPublicItemVariants(
  filters: ItemVariantFilters = {},
): Promise<PublicDataResult<Page<PublicItemVariant>>> {
  if (!isRecord(filters)) return fail('invalid_input', 'Expected variant filters.');
  const { itemId, itemIds, variantIds } = filters;
  if (itemId !== undefined && !isPositiveInt(itemId)) {
    return fail('invalid_input', 'itemId must be a positive integer.');
  }
  if (itemIds !== undefined && (itemId !== undefined || !Array.isArray(itemIds) || itemIds.length < 1 ||
      itemIds.length > MAX_VARIANT_IDS || !Array.from(itemIds).every(isPositiveInt))) {
    return fail('invalid_input', 'itemIds must contain 1 to 100 positive integers and not be combined with itemId.');
  }
  if (variantIds !== undefined && (itemId !== undefined || itemIds !== undefined || !Array.isArray(variantIds) || variantIds.length < 1 ||
      variantIds.length > MAX_VARIANT_IDS || !Array.from(variantIds).every(isPositiveInt))) {
    return fail('invalid_input', 'variantIds must contain 1 to 100 positive integers and be the only variant filter.');
  }
  return fetchPage<PublicItemVariant>({
    table: 'item_variants',
    columns: ITEM_VARIANT_COLUMNS,
    options: filters,
    refine: itemId !== undefined ? (q) => q.eq('item_id', itemId)
      : itemIds !== undefined ? (q) => q.in('item_id', itemIds) : variantIds !== undefined ? (q) => q.in('id', variantIds) : undefined,
    parseRow: (raw) => {
      const row = parseItemVariant(raw);
      return row && (itemId === undefined || row.item_id === itemId)
        && (itemIds === undefined || itemIds.includes(row.item_id)) && (variantIds === undefined || variantIds.includes(row.id)) ? row : null;
    },
  });
}

// ---------------------------------------------------------------------------------------------
// market_latest
// ---------------------------------------------------------------------------------------------

export interface MarketLatestFilters extends PageOptions {
  /** 1 to MAX_VARIANT_IDS variants (required: the table is never read unbounded). */
  variantIds: readonly number[];
  metric?: MarketMetric;
  sourceKey?: string;
}

/**
 * Latest published observations, one row per variant, source and metric. Sources are returned
 * separately; a metric a source did not publish is simply absent (never zero).
 */
export async function fetchMarketLatest(
  filters: MarketLatestFilters,
): Promise<PublicDataResult<Page<PublicMarketLatest>>> {
  if (!isRecord(filters)) return fail('invalid_input', 'Expected market filters.');
  const { metric, sourceKey } = filters;
  const input = filters.variantIds;
  if (!Array.isArray(input) || input.length < 1 || input.length > MAX_VARIANT_IDS ||
      !Array.from(input).every(isPositiveInt)) {
    return fail('invalid_input', `variantIds must contain 1 to ${MAX_VARIANT_IDS} positive integers.`);
  }
  const variantIds = Array.from(new Set(input));
  if (metric !== undefined && metric !== 'rap' && metric !== 'exists') {
    return fail('invalid_input', "metric must be 'rap' or 'exists'.");
  }
  if (sourceKey !== undefined && !validSourceKey(sourceKey)) {
    return fail('invalid_input', 'sourceKey must be a lowercase slug of at most 100 characters.');
  }
  return fetchPage<PublicMarketLatest>({
    table: 'market_latest',
    columns: MARKET_LATEST_COLUMNS,
    options: filters,
    refine: (q) => {
      let query = q.in('variant_id', variantIds);
      if (metric !== undefined) query = query.eq('metric', metric);
      if (sourceKey !== undefined) query = query.eq('source_key', sourceKey);
      return query;
    },
    parseRow: parseMarketLatest,
  });
}

export interface MarketObservation {
  /** Exact decimal string. "0" is an explicitly reported zero. */
  value_text: string;
  provider_observed_at: string | null;
  fetched_at: string;
  updated_at: string;
}

export interface SourceMarketLatest {
  source_key: string;
  /** null = this source has no usable RAP observation (NOT zero). */
  rap: MarketObservation | null;
  /** null = this source has no usable Exists observation (NOT zero). */
  exists: MarketObservation | null;
}

/**
 * Groups rows (from one or several pages) by variant, then by source. Sources stay separate and
 * no value is combined, averaged or defaulted. Rows without a usable value_text are skipped, so a
 * missing value never turns into zero. Variants/sources with no rows do not appear.
 */
export function groupMarketLatestByVariant(
  rows: readonly PublicMarketLatest[],
): Map<number, SourceMarketLatest[]> {
  const byVariant = new Map<number, Map<string, SourceMarketLatest>>();
  for (const row of rows) {
    if (row.value_text === null) continue;
    let sources = byVariant.get(row.variant_id);
    if (!sources) {
      sources = new Map();
      byVariant.set(row.variant_id, sources);
    }
    let entry = sources.get(row.source_key);
    if (!entry) {
      entry = { source_key: row.source_key, rap: null, exists: null };
      sources.set(row.source_key, entry);
    }
    entry[row.metric] = {
      value_text: row.value_text,
      provider_observed_at: row.provider_observed_at,
      fetched_at: row.fetched_at,
      updated_at: row.updated_at,
    };
  }
  const result = new Map<number, SourceMarketLatest[]>();
  for (const [variantId, sources] of byVariant) {
    result.set(
      variantId,
      Array.from(sources.values()).sort((a, b) => (a.source_key < b.source_key ? -1 : a.source_key > b.source_key ? 1 : 0)),
    );
  }
  return result;
}

// ---------------------------------------------------------------------------------------------
// get_public_source_attribution
// ---------------------------------------------------------------------------------------------

type AttributionArgs = Database['public']['Functions']['get_public_source_attribution']['Args'];

export interface SourceAttributionResult {
  sources: PublicSourceAttribution[];
  /** Unknown/unapproved keys. Withhold their source data; never assume attribution is optional. */
  unknownKeys: string[];
}

function parseAttribution(raw: unknown): PublicSourceAttribution | null {
  if (!isRecord(raw) || !validSourceKey(raw.source_key)) return null;
  if (!isText(raw.display_name) || typeof raw.attribution_required !== 'boolean') return null;
  const text = raw.attribution_text;
  // A required credit must be present; an optional credit must be null per the RPC contract.
  if (raw.attribution_required ? !isText(text) : text !== null) return null;
  return {
    source_key: raw.source_key,
    display_name: raw.display_name,
    attribution_required: raw.attribution_required,
    attribution_text: text as string | null,
  };
}

/**
 * Public attribution for approved sources. Keys are de-duplicated and sent in batches of at most
 * MAX_ATTRIBUTION_BATCH (100); at most MAX_ATTRIBUTION_KEYS keys per call. If any batch fails the
 * whole call fails (no partial attribution).
 */
export async function fetchSourceAttribution(
  sourceKeys: readonly string[],
): Promise<PublicDataResult<SourceAttributionResult>> {
  if (!Array.isArray(sourceKeys) || sourceKeys.length > MAX_ATTRIBUTION_KEYS) {
    return fail('invalid_input', `Expected an array of at most ${MAX_ATTRIBUTION_KEYS} source keys per call.`);
  }
  if (!Array.from(sourceKeys).every(validSourceKey)) {
    return fail('invalid_input', 'Source keys must be lowercase slugs of at most 100 characters.');
  }
  const keys = Array.from(new Set(sourceKeys));
  if (keys.length === 0) {
    return { ok: true, data: { sources: [], unknownKeys: [] } };
  }

  const sources: PublicSourceAttribution[] = [];
  const returned = new Set<string>();
  try {
    const client = getSupabaseClient();
    if (!client) {
      return fail('client_unavailable', 'Supabase is not configured or not available in this context.');
    }
    for (let i = 0; i < keys.length; i += MAX_ATTRIBUTION_BATCH) {
      const args: AttributionArgs = { p_source_keys: keys.slice(i, i + MAX_ATTRIBUTION_BATCH) };
      const response = await (client.rpc('get_public_source_attribution', args) as unknown as RpcResponse);
      if (response.error) {
        return fail('request_failed', response.error.message, response.error.code);
      }
      if (!Array.isArray(response.data) || response.data.length > args.p_source_keys.length) {
        return fail('malformed_response', 'Expected an array of attribution rows.');
      }
      for (const raw of response.data) {
        const parsed = parseAttribution(raw);
        if (!parsed || !args.p_source_keys.includes(parsed.source_key) || returned.has(parsed.source_key)) {
          return fail('malformed_response', 'Unexpected or duplicate attribution row.');
        }
        returned.add(parsed.source_key);
        sources.push(parsed);
      }
    }
  } catch (err) {
    return fail('request_failed', err instanceof Error ? err.message : 'Request failed.');
  }

  return { ok: true, data: { sources, unknownKeys: keys.filter((k) => !returned.has(k)) } };
}
