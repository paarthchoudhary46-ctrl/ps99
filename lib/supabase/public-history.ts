/**
 * Typed PUBLIC history / community-value reads for the static-export site (browser only).
 *
 * Wraps three bounded RPCs only; no table is queried directly:
 *   - get_market_history
 *   - get_current_community_values
 *   - get_community_value_history
 *
 * Rules shared with public-data.ts:
 * - Uses the shared publishable-key client (getSupabaseClient); call from client components.
 * - `value_text` is an exact decimal string. "0" is an explicitly reported zero. Values are never
 *   converted to JS numbers and never tested by truthiness. A missing observation is an absent
 *   row, never zero. A malformed value fails the whole response (it is never repaired).
 * - Sources are never merged: every row carries its own source_key, and history reads are for
 *   exactly one source at a time.
 * - Empty results (`ok: true`, no rows) are distinct from failures (`ok: false`).
 *
 * Timestamp pagination:
 * - Cursors are the ISO timestamp strings exactly as the database returned them. They are never
 *   routed through `Date` (which truncates to milliseconds) or Number. Comparisons for response
 *   validation use BigInt microseconds.
 * - `before` is EXCLUSIVE: rows strictly older than the cursor are returned, newest first.
 * - The deployed database guarantees unique observation timestamps per variant/source/metric
 *   and unique approved effective timestamps per variant/source. Reject ties as malformed.
 * - Verified RPC ordering/cursor columns: market observed_at; community effective_at.
 */
import type { Database } from './database.types';
import { getSupabaseClient } from './client';
import { MAX_VARIANT_IDS } from './public-data';
import type { MarketMetric, PublicDataErrorKind, PublicDataResult } from './public-data';

// ---------------------------------------------------------------------------------------------
// Limits
// ---------------------------------------------------------------------------------------------

export const HISTORY_DEFAULT_LIMIT = 100;
export const HISTORY_MAX_LIMIT = 500;
export const CURRENT_COMMUNITY_MAX_ROWS = 500;

/** Verified columns used by the exclusive p_before cursor. */
const HISTORY_CURSOR_COLUMN = {
  market: 'observed_at',
  community: 'effective_at',
} as const;

const SOURCE_KEY_PATTERN = /^[a-z0-9]+(_[a-z0-9]+)*$/;
const VALUE_TEXT_PATTERN = /^(0|[1-9][0-9]{0,19})$/; // same exact whole-number rule as public-data.ts
const TIMESTAMP_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}(?::?\d{2})?)$/;
const OFFSET_PATTERN = /^([+-])(\d{2}):?(\d{2})?$/;
const MAX_TIMESTAMP_LENGTH = 40;


// ---------------------------------------------------------------------------------------------
// Public row shapes
// ---------------------------------------------------------------------------------------------

type Functions = Database['public']['Functions'];
type MarketHistoryArgs = Functions['get_market_history']['Args'];
type CurrentCommunityArgs = Functions['get_current_community_values']['Args'];
type CommunityHistoryArgs = Functions['get_community_value_history']['Args'];

/** One historical observation for one variant, one source and one metric. */
export interface PublicMarketHistoryPoint {
  variant_id: number;
  source_key: string;
  metric: MarketMetric;
  /** Exact decimal string. "0" is an explicitly reported zero. */
  value_text: string;
  /** Provider observation time, exactly as returned (full precision preserved). */
  observed_at: string;
  /** How observed_at was derived (provider-reported, fetch time, ...), exactly as returned. */
  observed_at_basis: 'provider_reported' | 'collected_snapshot';
  fetched_at: string;
}

/** One approved community value for one variant and one source. */
export interface PublicCommunityValue {
  variant_id: number;
  source_key: string;
  /** Exact decimal string. "0" is an explicitly reported zero. */
  value_text: string;
  effective_at: string;
  approved_at: string;
}

export interface HistoryPage<T> {
  rows: T[];
  /**
   * Pass as `before` to fetch the next (older) page. Null when the page was not full, i.e. no
   * further rows exist. A full final page can still produce one extra empty page.
   */
  nextBefore: string | null;
}

export interface MarketHistoryFilters {
  variantId: number;
  /** Required: history is never merged across sources. */
  sourceKey: string;
  metric: MarketMetric;
  /** Exclusive upper bound; use a previous page's nextBefore verbatim. */
  before?: string;
  /** 1 to HISTORY_MAX_LIMIT (default HISTORY_DEFAULT_LIMIT). */
  limit?: number;
}

export interface CommunityHistoryFilters {
  variantId: number;
  sourceKey: string;
  before?: string;
  limit?: number;
}

// ---------------------------------------------------------------------------------------------
// Result / error plumbing (mirrors public-data.ts; PublicDataResult is reused, not redefined)
// ---------------------------------------------------------------------------------------------

type RpcResponse = PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;
type RpcName = 'get_market_history' | 'get_current_community_values' | 'get_community_value_history';

function fail<T = never>(kind: PublicDataErrorKind, message: string, code?: string): PublicDataResult<T> {
  return { ok: false, error: code ? { kind, message, code } : { kind, message } };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isPositiveInt(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0;
}

function validSourceKey(key: unknown): key is string {
  return typeof key === 'string' && key.length <= 100 && SOURCE_KEY_PATTERN.test(key);
}

function isMetric(v: unknown): v is MarketMetric {
  return v === 'rap' || v === 'exists';
}

function validValueText(v: unknown): v is string {
  return typeof v === 'string' && VALUE_TEXT_PATTERN.test(v);
}

function validBasis(v: unknown): v is PublicMarketHistoryPoint['observed_at_basis'] {
  return v === 'provider_reported' || v === 'collected_snapshot';
}

/**
 * Parses an ISO-8601 / Postgres timestamptz string into integer microseconds since the epoch.
 * Exact to the microsecond (Date alone would truncate to milliseconds). Returns null if the text
 * is not a real timestamp. BigInt() calls are used instead of `n` literals so the file compiles
 * for targets below ES2020.
 */
export function parseTimestampMicros(value: unknown): bigint | null {
  if (typeof value !== 'string' || value.length > MAX_TIMESTAMP_LENGTH) return null;
  const m = TIMESTAMP_PATTERN.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const minute = Number(m[5]);
  const second = Number(m[6]);
  const fraction = m[7] ?? '';
  const zone = m[8];
  if (year < 1 || month < 1 || month > 12 || hour > 23 || minute > 59 || second > 59) return null;
  // setUTCFullYear avoids Date.UTC interpreting years 1..99 as 1901..1999.
  const check = new Date(0);
  check.setUTCFullYear(year, month - 1, day);
  check.setUTCHours(hour, minute, second, 0);
  const ms = check.getTime();
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null; // e.g. Feb 30
  }
  let offsetMinutes = 0;
  if (zone !== 'Z') {
    const o = OFFSET_PATTERN.exec(zone);
    if (!o) return null;
    const oh = Number(o[2]);
    const om = o[3] === undefined ? 0 : Number(o[3]);
    if (oh > 15 || om > 59) return null;
    offsetMinutes = (o[1] === '-' ? -1 : 1) * (oh * 60 + om);
  }
  const utcMs = BigInt(ms) - BigInt(offsetMinutes * 60000);
  return utcMs * BigInt(1000) + BigInt(fraction.padEnd(6, '0'));
}

function resolveLimit(limit: unknown): PublicDataResult<number> {
  const value = limit === undefined ? HISTORY_DEFAULT_LIMIT : limit;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1 || value > HISTORY_MAX_LIMIT) {
    return fail('invalid_input', `limit must be an integer from 1 to ${HISTORY_MAX_LIMIT}.`);
  }
  return { ok: true, data: value };
}

function resolveBefore(before: unknown): PublicDataResult<{ text: string | null; micros: bigint | null }> {
  if (before === undefined) return { ok: true, data: { text: null, micros: null } };
  const micros = parseTimestampMicros(before);
  if (micros === null || typeof before !== 'string') {
    return fail('invalid_input', 'before must be an ISO-8601 timestamp with a time zone (use a previous nextBefore as is).');
  }
  return { ok: true, data: { text: before, micros } };
}

async function callRpc(name: RpcName, args: object, maxRows: number): Promise<PublicDataResult<unknown[]>> {
  let data: unknown;
  try {
    const client = getSupabaseClient();
    if (!client) {
      return fail('client_unavailable', 'Supabase is not configured or not available in this context.');
    }
    const response = await (client.rpc(name, args as Record<string, unknown>) as unknown as RpcResponse);
    if (response.error) {
      return fail('request_failed', response.error.message, response.error.code);
    }
    data = response.data;
  } catch (err) {
    return fail('request_failed', err instanceof Error ? err.message : 'Request failed.');
  }
  if (!Array.isArray(data) || data.length > maxRows) {
    return fail('malformed_response', `Expected a bounded array of rows from ${name}.`);
  }
  return { ok: true, data };
}

/**
 * Enforces strictly newest-first order (no ties) and the exclusive `before` bound on one row.
 * Returns the row's microseconds, or null if the row breaks the contract.
 */
function checkHistoryPosition(
  timestamp: string,
  previous: bigint | null,
  beforeMicros: bigint | null,
): bigint | null {
  const micros = parseTimestampMicros(timestamp);
  if (micros === null) return null;
  if (beforeMicros !== null && micros >= beforeMicros) return null;
  if (previous !== null && micros >= previous) return null;
  return micros;
}

// ---------------------------------------------------------------------------------------------
// Row parsers (validate every field, project explicitly, never cast)
// ---------------------------------------------------------------------------------------------

function parseMarketHistoryRow(raw: unknown): PublicMarketHistoryPoint | null {
  if (!isRecord(raw) || !isPositiveInt(raw.variant_id) || !validSourceKey(raw.source_key)) return null;
  if (!isMetric(raw.metric) || !validValueText(raw.value_text)) return null; // never coerce a value
  if (!validBasis(raw.observed_at_basis)) return null;
  const observed = parseTimestampMicros(raw.observed_at);
  const fetched = parseTimestampMicros(raw.fetched_at);
  if (observed === null || fetched === null || observed > fetched ||
      (raw.observed_at_basis === 'collected_snapshot' && observed !== fetched)) return null;
  return {
    variant_id: raw.variant_id,
    source_key: raw.source_key,
    metric: raw.metric,
    value_text: raw.value_text,
    observed_at: raw.observed_at as string,
    observed_at_basis: raw.observed_at_basis,
    fetched_at: raw.fetched_at as string,
  };
}

function parseCommunityValueRow(raw: unknown): PublicCommunityValue | null {
  if (!isRecord(raw) || !isPositiveInt(raw.variant_id) || !validSourceKey(raw.source_key)) return null;
  if (!validValueText(raw.value_text)) return null;
  if (parseTimestampMicros(raw.effective_at) === null || parseTimestampMicros(raw.approved_at) === null) return null;
  return {
    variant_id: raw.variant_id,
    source_key: raw.source_key,
    value_text: raw.value_text,
    effective_at: raw.effective_at as string,
    approved_at: raw.approved_at as string,
  };
}

// ---------------------------------------------------------------------------------------------
// get_market_history
// ---------------------------------------------------------------------------------------------

/**
 * Newest-first history for one variant, one source and one metric. Rows with no usable value are
 * never fabricated: a gap in time is simply a gap in the rows.
 */
export async function fetchMarketHistory(
  filters: MarketHistoryFilters,
): Promise<PublicDataResult<HistoryPage<PublicMarketHistoryPoint>>> {
  if (!isRecord(filters)) return fail('invalid_input', 'Expected market history filters.');
  const { variantId, sourceKey, metric } = filters;
  if (!isPositiveInt(variantId)) return fail('invalid_input', 'variantId must be a positive integer.');
  if (!validSourceKey(sourceKey)) {
    return fail('invalid_input', 'sourceKey must be a lowercase slug of at most 100 characters.');
  }
  if (!isMetric(metric)) return fail('invalid_input', "metric must be 'rap' or 'exists'.");
  const limit = resolveLimit(filters.limit);
  if (!limit.ok) return limit;
  const before = resolveBefore(filters.before);
  if (!before.ok) return before;

  const args: MarketHistoryArgs = {
    p_variant_id: variantId,
    p_source_key: sourceKey,
    p_metric: metric,
    p_limit: limit.data,
    ...(before.data.text !== null ? { p_before: before.data.text } : {}),
  };
  const response = await callRpc('get_market_history', args, limit.data);
  if (!response.ok) return response;

  const rows: PublicMarketHistoryPoint[] = [];
  let previous: bigint | null = null;
  for (const raw of response.data) {
    const row = parseMarketHistoryRow(raw);
    if (!row || row.variant_id !== variantId || row.source_key !== sourceKey || row.metric !== metric) {
      return fail('malformed_response', 'Unexpected market history row.');
    }
    const micros = checkHistoryPosition(row[HISTORY_CURSOR_COLUMN.market], previous, before.data.micros);
    if (micros === null) {
      return fail('malformed_response', 'Market history rows are unordered or ignore the exclusive before cursor.');
    }
    previous = micros;
    rows.push(row);
  }
  const last = rows.length > 0 ? rows[rows.length - 1] : undefined;
  const nextBefore = rows.length === limit.data && last ? last[HISTORY_CURSOR_COLUMN.market] : null;
  return { ok: true, data: { rows, nextBefore } };
}

// ---------------------------------------------------------------------------------------------
// get_current_community_values
// ---------------------------------------------------------------------------------------------

/**
 * Current approved community values for 1 to MAX_VARIANT_IDS variants. Variants or sources with
 * no approved value simply have no row. Sources stay separate; nothing is averaged or defaulted.
 */
export async function fetchCurrentCommunityValues(
  variantIds: readonly number[],
): Promise<PublicDataResult<PublicCommunityValue[]>> {
  if (!Array.isArray(variantIds) || variantIds.length < 1 || variantIds.length > MAX_VARIANT_IDS ||
      !Array.from(variantIds).every(isPositiveInt)) {
    return fail('invalid_input', `variantIds must contain 1 to ${MAX_VARIANT_IDS} positive integers.`);
  }
  const ids = Array.from(new Set(variantIds));
  const requested = new Set(ids);

  const args: CurrentCommunityArgs = { p_variant_ids: ids };
  // The RPC returns one row per variant/source and rejects results exceeding 500 rows.
  const response = await callRpc('get_current_community_values', args, CURRENT_COMMUNITY_MAX_ROWS);
  if (!response.ok) return response;

  const rows: PublicCommunityValue[] = [];
  const seen = new Set<string>();
  for (const raw of response.data) {
    const row = parseCommunityValueRow(raw);
    if (!row || !requested.has(row.variant_id)) {
      return fail('malformed_response', 'Unexpected community value row.');
    }
    const key = `${row.variant_id}:${row.source_key}`;
    if (seen.has(key)) return fail('malformed_response', 'Duplicate current community value for a variant and source.');
    seen.add(key);
    rows.push(row);
  }
  return { ok: true, data: rows };
}

/**
 * Groups current community values by variant, then by source (sorted by source_key). Sources stay
 * separate; no value is combined, averaged or defaulted. Variants with no rows do not appear.
 */
export function groupCommunityValuesByVariant(
  rows: readonly PublicCommunityValue[],
): Map<number, PublicCommunityValue[]> {
  const result = new Map<number, PublicCommunityValue[]>();
  for (const row of rows) {
    const list = result.get(row.variant_id);
    if (list) list.push(row);
    else result.set(row.variant_id, [row]);
  }
  for (const list of result.values()) {
    list.sort((a, b) => (a.source_key < b.source_key ? -1 : a.source_key > b.source_key ? 1 : 0));
  }
  return result;
}

// ---------------------------------------------------------------------------------------------
// get_community_value_history
// ---------------------------------------------------------------------------------------------

/** Newest-first approved community value history for one variant and one source. */
export async function fetchCommunityValueHistory(
  filters: CommunityHistoryFilters,
): Promise<PublicDataResult<HistoryPage<PublicCommunityValue>>> {
  if (!isRecord(filters)) return fail('invalid_input', 'Expected community history filters.');
  const { variantId, sourceKey } = filters;
  if (!isPositiveInt(variantId)) return fail('invalid_input', 'variantId must be a positive integer.');
  if (!validSourceKey(sourceKey)) {
    return fail('invalid_input', 'sourceKey must be a lowercase slug of at most 100 characters.');
  }
  const limit = resolveLimit(filters.limit);
  if (!limit.ok) return limit;
  const before = resolveBefore(filters.before);
  if (!before.ok) return before;

  const args: CommunityHistoryArgs = {
    p_variant_id: variantId,
    p_source_key: sourceKey,
    p_limit: limit.data,
    ...(before.data.text !== null ? { p_before: before.data.text } : {}),
  };
  const response = await callRpc('get_community_value_history', args, limit.data);
  if (!response.ok) return response;

  const rows: PublicCommunityValue[] = [];
  let previous: bigint | null = null;
  for (const raw of response.data) {
    const row = parseCommunityValueRow(raw);
    if (!row || row.variant_id !== variantId || row.source_key !== sourceKey) {
      return fail('malformed_response', 'Unexpected community value history row.');
    }
    const micros = checkHistoryPosition(row[HISTORY_CURSOR_COLUMN.community], previous, before.data.micros);
    if (micros === null) {
      return fail('malformed_response', 'Community history rows are unordered or ignore the exclusive before cursor.');
    }
    previous = micros;
    rows.push(row);
  }
  const last = rows.length > 0 ? rows[rows.length - 1] : undefined;
  const nextBefore = rows.length === limit.data && last ? last[HISTORY_CURSOR_COLUMN.community] : null;
  return { ok: true, data: { rows, nextBefore } };
}
