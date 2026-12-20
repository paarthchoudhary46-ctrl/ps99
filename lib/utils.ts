import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { VARIANT_KEYS, type Item, type VariantKey } from '@/lib/types';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Value of an item for a variant, or null when that variant does not exist. */
export function itemValue(item: Item, variant: VariantKey = 'n'): number | null {
  const v = item.values[variant];
  return typeof v === 'number' ? v : null;
}

/** Variants this item actually has a value for, in canonical order. */
export function availableVariants(item: Item): VariantKey[] {
  return VARIANT_KEYS.filter((key) => typeof item.values[key] === 'number');
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
