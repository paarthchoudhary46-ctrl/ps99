import type { Item, VariantKey } from '@/lib/types';
import { formatFull, formatValue } from '@/lib/format';
import { getAllItems } from '@/lib/data';
import { availableVariants, itemValue } from '@/lib/utils';

export function defaultVariantFor(item: Item): VariantKey {
  const available = availableVariants(item);
  return available.includes('n') ? 'n' : available[0] ?? 'n';
}

/** Keep the preferred variant when the item has it, otherwise fall back to its default. */
export function pickVariant(item: Item, preferred: VariantKey): VariantKey {
  return availableVariants(item).includes(preferred) ? preferred : defaultVariantFor(item);
}

/** Items that have at least one value, highest value first. */
export function getToolItems(): Item[] {
  return getAllItems()
    .filter((item) => availableVariants(item).length > 0)
    .sort(
      (a, b) =>
        (itemValue(b, defaultVariantFor(b)) ?? 0) - (itemValue(a, defaultVariantFor(a)) ?? 0) ||
        a.name.localeCompare(b.name),
    );
}

export function digitsOnly(value: string, maxLength: number): string {
  return value.replace(/\D/g, '').slice(0, maxLength);
}

export function formatSigned(n: number): string {
  return `${n < 0 ? '-' : ''}${formatValue(Math.abs(n))}`;
}

export function formatFullSigned(n: number): string {
  return `${n < 0 ? '-' : ''}${formatFull(Math.abs(n))}`;
}

export function formatCount(n: number): string {
  return n.toLocaleString('en-US', { maximumFractionDigits: n < 10 ? 1 : 0 });
}
