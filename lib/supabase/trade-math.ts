// Pure exact arithmetic for gem-denominated trade comparisons.
export const MAX_TRADE_LINES = 50;
export const MAX_QUANTITY = 1_000_000;
export type TradeAmount = { unit: string | null; quantity: number };
export type TradeTotal = { value: bigint | null; missing: number; known: bigint };
export function isWholeGemAmount(value: string): boolean { return /^(0|[1-9]\d{0,19})$/.test(value); }
export function validQuantity(quantity: number): boolean {
  return Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= MAX_QUANTITY;
}
export function totalTrade(items: readonly TradeAmount[], gems: string): TradeTotal {
  return sumAmounts(items, gems, MAX_TRADE_LINES);
}
export function totalInventory(items: readonly TradeAmount[]): TradeTotal {
  return sumAmounts(items, '0', 500);
}
function sumAmounts(items: readonly TradeAmount[], gems: string, maxLines: number): TradeTotal {
  if (!isWholeGemAmount(gems) || items.length > maxLines) throw new Error('Invalid amounts');
  let known = BigInt(gems), missing = 0;
  for (const item of items) {
    if (!validQuantity(item.quantity)) throw new Error('Invalid quantity');
    if (item.unit === null) {missing++;continue;}
    if (!isWholeGemAmount(item.unit)) throw new Error('Invalid unit value');
    known += BigInt(item.unit) * BigInt(item.quantity);
  }
  return {value: missing ? null : known, missing, known};
}
export function tradeDifference(give: TradeTotal, receive: TradeTotal): bigint | null {
  return give.value === null || receive.value === null ? null : receive.value - give.value;
}
export function formatGems(value: bigint | null): string {
  return value === null ? 'Unavailable' : value.toLocaleString('en-US');
}

// Measure against the larger offer so swapping sides preserves the Fair range.
export function tradeVerdict(give: bigint | null, receive: bigint | null, tolerance: number) {
  if (!give || !receive) return null;
  const difference = receive - give;
  const magnitude = difference < 0n ? -difference : difference;
  if (magnitude * 100n <= (give > receive ? give : receive) * BigInt(tolerance)) return 'Fair';
  return difference > 0n ? 'Win' : 'Loss';
}

export function averageDemand(lines: { demand?: string; qty: number }[]) {
  let total = 0, count = 0;
  for (const {demand, qty} of lines) {
    if (!demand || !/^\d+(?:\.\d+)?(?:\/10)?$/.test(demand) || parseFloat(demand)>10) return '—';
    total += parseFloat(demand)*qty;
    count += qty;
  }
  return count ? Number((total/count).toFixed(1))+'/10' : '—';
}
