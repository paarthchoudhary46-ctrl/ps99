import type { Item, VariantKey } from '@/lib/types';
import { VARIANT_KEYS } from '@/lib/types';
import { availableVariants, clamp, itemValue } from '@/lib/utils';

export type Side = 'give' | 'get';

export const MAX_QTY = 999;
export const MAX_RECENT = 10;
/** Pseudo-slug used in share links for a raw gem amount. Cannot collide with real slugs. */
export const GEMS_SLUG = '_gems';

export interface ItemLine {
  id: string;
  kind: 'item';
  slug: string;
  variant: VariantKey;
  qty: number;
}

export interface GemLine {
  id: string;
  kind: 'gems';
  amount: number;
}

export type TradeLineData = ItemLine | GemLine;

export interface SavedTrade {
  id: string;
  savedAt: string;
  give: TradeLineData[];
  get: TradeLineData[];
}

export type Verdict = 'big-win' | 'win' | 'fair' | 'loss' | 'big-loss' | 'empty';

let lineCounter = 0;

export function newLineId(): string {
  lineCounter += 1;
  return `l${Date.now().toString(36)}${lineCounter}`;
}

export function defaultVariant(item: Item): VariantKey {
  const available = availableVariants(item);
  return available.includes('n') ? 'n' : available[0] ?? 'n';
}

export function lineValue(line: TradeLineData, bySlug: Map<string, Item>): number {
  if (line.kind === 'gems') return line.amount;
  const item = bySlug.get(line.slug);
  return item ? (itemValue(item, line.variant) ?? 0) * line.qty : 0;
}

export function sideTotal(lines: TradeLineData[], bySlug: Map<string, Item>): number {
  return lines.reduce((sum, line) => sum + lineValue(line, bySlug), 0);
}

export function serializeLines(lines: TradeLineData[]): string {
  return lines
    .map((l) => (l.kind === 'gems' ? `${GEMS_SLUG}:n:${l.amount}` : `${l.slug}:${l.variant}:${l.qty}`))
    .join(',');
}

export function parseLines(param: string | null, bySlug: Map<string, Item>): TradeLineData[] {
  if (!param) return [];
  const lines: TradeLineData[] = [];
  for (const part of param.split(',').slice(0, 40)) {
    const [slug, variantRaw, qtyRaw] = part.split(':');
    if (!slug) continue;
    if (slug === GEMS_SLUG) {
      const amount = Number(qtyRaw);
      if (Number.isSafeInteger(amount) && amount > 0) {
        lines.push({ id: newLineId(), kind: 'gems', amount });
      }
      continue;
    }
    const item = bySlug.get(slug);
    if (!item || availableVariants(item).length === 0) continue;
    const variant = availableVariants(item).find((v) => v === variantRaw) ?? defaultVariant(item);
    const parsedQty = parseInt(qtyRaw ?? '1', 10);
    const qty = Number.isFinite(parsedQty) ? clamp(parsedQty, 1, MAX_QTY) : 1;
    lines.push({ id: newLineId(), kind: 'item', slug, variant, qty });
  }
  return lines;
}

export function cloneLines(lines: TradeLineData[]): TradeLineData[] {
  return lines.map((l) => ({ ...l, id: newLineId() }));
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function isTradeLine(v: unknown): v is TradeLineData {
  if (!isRecord(v) || typeof v.id !== 'string') return false;
  if (v.kind === 'gems') return typeof v.amount === 'number' && v.amount > 0;
  return (
    v.kind === 'item' &&
    typeof v.slug === 'string' &&
    typeof v.variant === 'string' &&
    (VARIANT_KEYS as string[]).includes(v.variant) &&
    typeof v.qty === 'number'
  );
}

export function isSavedTrade(v: unknown): v is SavedTrade {
  return (
    isRecord(v) &&
    typeof v.id === 'string' &&
    typeof v.savedAt === 'string' &&
    Array.isArray(v.give) &&
    v.give.every(isTradeLine) &&
    Array.isArray(v.get) &&
    v.get.every(isTradeLine)
  );
}
