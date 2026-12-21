/**
 * Typed, paginated PUBLIC metadata reads for the static-export site (browser only).
 *
 * Tables: item_images and game_releases (row visibility is decided by the database via RLS;
 * this module only reads).
 *
 * - Uses only the shared publishable-key client (getSupabaseClient); call from client components.
 * - Explicit column lists (never `select('*')`). Private provenance columns are never requested:
 *     item_images:   source_id, permission_status, permission_evidence, reviewed_at,
 *                    is_published, published_at, created_at
 *     game_releases: source_id, import_run_id, import_run_dataset, is_published,
 *                    created_at
 * - Image URLs and release source URLs are validated (absolute https, no credentials, no
 *   private/loopback hosts, no control characters). A row with an invalid URL fails the whole
 *   response as `malformed_response`; it is never repaired, dropped silently or replaced.
 * - Nothing is invented: a missing image or release is an absent row, `official_released_at`
 *   and `source_url` stay null when the database has none.
 * - Empty results (`ok: true`, no rows) are distinct from failures (`ok: false`).
 */
import type { Database } from './database.types';
import { getSupabaseClient } from './client';
import { parseTimestampMicros } from './public-history';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, MAX_VARIANT_IDS } from './public-data';
import type { Page, PageOptions, PublicDataErrorKind, PublicDataResult } from './public-data';

type Tables = Database['public']['Tables'];

// ---------------------------------------------------------------------------------------------
// Public columns (compile-time checked against the generated types)
// ---------------------------------------------------------------------------------------------

const ITEM_IMAGE_COLUMNS = [
  'id',
  'variant_id',
  'asset_id',
  'image_url',
  'updated_at',
] as const satisfies readonly (keyof Tables['item_images']['Row'])[];

const GAME_RELEASE_COLUMNS = [
  'id',
  'release_key',
  'title',
  'official_released_at',
  'published_at',
  'source_url',
  'updated_at',
] as const satisfies readonly (keyof Tables['game_releases']['Row'])[];

export type PublicItemImage = Pick<Tables['item_images']['Row'], (typeof ITEM_IMAGE_COLUMNS)[number]>;
export type PublicGameRelease = Pick<Tables['game_releases']['Row'], (typeof GAME_RELEASE_COLUMNS)[number]>;

// ---------------------------------------------------------------------------------------------
// URL policy
// ---------------------------------------------------------------------------------------------

const MAX_URL_LENGTH = 2048;
const MAX_TITLE_LENGTH = 300;
const RELEASE_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/;
const ASSET_ID_PATTERN = /^(?:[A-Za-z0-9][A-Za-z0-9._:-]{0,199}|rbxassetid:\/\/[0-9]{1,20})$/;
// Match the deployed clean-HTTPS constraints: no ports, query, fragment, credentials,
// escape sequences, backslashes or dot path segments. A reviewed source is required by RLS;
// this client does not fetch or resolve the URL. Host syntax alone is not a DNS safety proof.
const CLEAN_HTTPS_PATTERN = /^https:\/\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\/[A-Za-z0-9._~/-]*)?$/;
const DOT_SEGMENT = /(?:^|\/)\.{1,2}(?:\/|$)/;
const TITLE_CONTROL = /[\x00-\x1f\x7f]/;

function isPrivateOrLocalHost(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (h.startsWith('[') || h.includes(':')) return true; // IPv6 literal
  if (/^\d+(\.\d+){0,3}$/.test(h)) return true; // IPv4 / numeric-host literal
  return !h.includes('.');
}

/** Returns the original string if it is an acceptable absolute https URL, else null. */
function validHttpsUrl(value: unknown, requirePath = false): string | null {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_URL_LENGTH) return null;
  if (TITLE_CONTROL.test(value) || !CLEAN_HTTPS_PATTERN.test(value) || DOT_SEGMENT.test(value)) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') return null;
  if (isPrivateOrLocalHost(url.hostname)) return null;
  if (requirePath && (url.pathname === '/' || !value.includes('/', 'https://'.length))) return null;
  return value;
}

// ---------------------------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------------------------

/** Minimal structural view of the PostgREST builder, so this file does not depend on its generics. */
interface FilterQuery
  extends PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }> {
  eq(column: string, value: string | number): FilterQuery;
  in(column: string, values: readonly (string | number)[]): FilterQuery;
  gt(column: string, value: number): FilterQuery;
  order(column: string, options: { ascending: boolean }): FilterQuery;
  limit(count: number): FilterQuery;
}

function fail<T = never>(kind: PublicDataErrorKind, message: string, code?: string): PublicDataResult<T> {
  return { ok: false, error: code ? { kind, message, code } : { kind, message } };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isPositiveInt(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0;
}

function isTimestamp(v: unknown): v is string {
  return typeof v === 'string' && parseTimestampMicros(v) !== null;
}

function boundedText(v: unknown, max: number): v is string {
  return typeof v === 'string' && v.trim().length > 0 && v.length <= max;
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

// Same keyset pagination as public-data.ts (that module keeps its helper private).
async function fetchPage<Row extends { id: number }>(args: {
  table: 'item_images' | 'game_releases';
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
    // Fetch one extra row to learn whether another page exists.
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

// ---------------------------------------------------------------------------------------------
// item_images
// ---------------------------------------------------------------------------------------------

function parseItemImage(raw: unknown): PublicItemImage | null {
  if (!isRecord(raw) || !isPositiveInt(raw.id) || !isPositiveInt(raw.variant_id)) return null;
  const imageUrl = validHttpsUrl(raw.image_url, true);
  if (imageUrl === null || !isTimestamp(raw.updated_at) ||
      typeof raw.asset_id !== 'string' || !ASSET_ID_PATTERN.test(raw.asset_id)) return null;
  return { id: raw.id, variant_id: raw.variant_id, asset_id: raw.asset_id, image_url: imageUrl, updated_at: raw.updated_at };
}

export interface ItemImageFilters extends PageOptions {
  /** Restrict to these variants (1 to MAX_VARIANT_IDS). Omit to page through all public images. */
  variantIds?: readonly number[];
}

/**
 * Published images the database exposes to the public. A variant with no image has no row; no
 * placeholder is ever returned.
 */
export async function fetchPublicItemImages(
  filters: ItemImageFilters = {},
): Promise<PublicDataResult<Page<PublicItemImage>>> {
  if (!isRecord(filters)) return fail('invalid_input', 'Expected item image filters.');
  const input = filters.variantIds;
  let variantIds: number[] | undefined;
  if (input !== undefined) {
    if (!Array.isArray(input) || input.length < 1 || input.length > MAX_VARIANT_IDS ||
        !Array.from(input).every(isPositiveInt)) {
      return fail('invalid_input', `variantIds must contain 1 to ${MAX_VARIANT_IDS} positive integers.`);
    }
    variantIds = Array.from(new Set(input));
  }
  return fetchPage<PublicItemImage>({
    table: 'item_images',
    columns: ITEM_IMAGE_COLUMNS,
    options: filters,
    refine: variantIds === undefined ? undefined : (q) => q.in('variant_id', variantIds),
    parseRow: (raw) => {
      const row = parseItemImage(raw);
      return row && (variantIds === undefined || variantIds.includes(row.variant_id)) ? row : null;
    },
  });
}

/** New source-key projection; available only after the separately approved migration. */
export type AttributedItemImage = PublicItemImage & {source_key: string};
export async function fetchAttributedItemImages(filters: ItemImageFilters & {variantIds: readonly number[]}): Promise<PublicDataResult<Page<AttributedItemImage>>> {
  if (!isRecord(filters)) return fail('invalid_input','Expected image filters.');
  const ids = filters.variantIds;
  if (!Array.isArray(ids) || ids.length<1 || ids.length>MAX_VARIANT_IDS || !Array.from(ids).every(isPositiveInt)) return fail('invalid_input','Expected bounded variant IDs.');
  return fetchPage<AttributedItemImage>({
    table:'item_images',columns:[...ITEM_IMAGE_COLUMNS,'source_key'],options:filters,
    refine:q=>q.in('variant_id',ids),
    parseRow:raw=>{
      const row=parseItemImage(raw);
      if (!row || !ids.includes(row.variant_id) || !isRecord(raw) || typeof raw.source_key!=='string' || !/^[a-z0-9]+(_[a-z0-9]+)*$/.test(raw.source_key) || raw.source_key.length>100) return null;
      return {...row,source_key:raw.source_key};
    },
  });
}

// ---------------------------------------------------------------------------------------------
// game_releases
// ---------------------------------------------------------------------------------------------

function parseGameRelease(raw: unknown): PublicGameRelease | null {
  if (!isRecord(raw) || !isPositiveInt(raw.id)) return null;
  if (typeof raw.release_key !== 'string' || !RELEASE_KEY_PATTERN.test(raw.release_key) ||
      !boundedText(raw.title, MAX_TITLE_LENGTH) || TITLE_CONTROL.test(raw.title)) return null;
  if (raw.official_released_at !== null && !isTimestamp(raw.official_released_at)) return null;
  let sourceUrl: string | null = null;
  if (raw.source_url !== null) {
    sourceUrl = validHttpsUrl(raw.source_url);
    if (sourceUrl === null) return null; // never repair or drop a bad link silently
  }
  if (!isTimestamp(raw.updated_at) || !isTimestamp(raw.published_at)) return null;
  return {
    id: raw.id,
    release_key: raw.release_key,
    title: raw.title,
    official_released_at: raw.official_released_at,
    published_at: raw.published_at,
    source_url: sourceUrl,
    updated_at: raw.updated_at,
  };
}

/**
 * Published game releases, ordered by id. `official_released_at` is null when no official date is
 * recorded (it is never guessed from other timestamps).
 */
export async function fetchPublicGameReleases(
  options: PageOptions = {},
): Promise<PublicDataResult<Page<PublicGameRelease>>> {
  if (!isRecord(options)) return fail('invalid_input', 'Expected page options.');
  return fetchPage<PublicGameRelease>({
    table: 'game_releases',
    columns: GAME_RELEASE_COLUMNS,
    options,
    parseRow: parseGameRelease,
  });
}
