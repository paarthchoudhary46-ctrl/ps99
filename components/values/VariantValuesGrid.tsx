import type { Item, VariantKey } from '@/lib/types';
import { VARIANT_LABELS } from '@/lib/types';
import { cn, availableVariants, itemValue } from '@/lib/utils';
import { EmptyState } from '@/components/ui/EmptyState';
import { ValueText } from '@/components/ui/ValueText';

interface VariantValuesGridProps {
  item: Item;
  variant: VariantKey;
  onSelect: (v: VariantKey) => void;
}

function formatMultiplier(m: number): string {
  if (m >= 100) return `x${Math.round(m).toLocaleString('en-US')}`;
  if (m < 1) return `x${m.toFixed(2)}`;
  const s = m.toFixed(1);
  return `x${s.endsWith('.0') ? s.slice(0, -2) : s}`;
}

export function VariantValuesGrid({ item, variant, onSelect }: VariantValuesGridProps) {
  const variants = availableVariants(item);
  const base = itemValue(item, 'n');

  if (variants.length === 0) {
    return <EmptyState title="No values yet" description="This item has no listed values." />;
  }

  return (
    <section aria-labelledby="variant-values-heading">
      <h2 id="variant-values-heading" className="mb-3 font-display text-lg font-semibold">
        Values by variant
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {variants.map((v) => {
          const value = itemValue(item, v);
          const selected = v === variant;
          const multiplier = base && value && v !== 'n' ? formatMultiplier(value / base) : null;
          return (
            <button
              key={v}
              type="button"
              onClick={() => onSelect(v)}
              aria-pressed={selected}
              className={cn(
                'rounded-2xl border p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
                selected
                  ? 'border-primary bg-primary/10'
                  : 'border-border bg-surface hover:border-primary/40 hover:bg-surface-2',
              )}
            >
              <span className="block text-sm text-muted">{VARIANT_LABELS[v]}</span>
              <ValueText value={value} className="mt-1 block font-display text-xl font-semibold" />
              <span className={cn('mt-1 block text-xs', selected ? 'text-accent' : 'text-muted')}>
                {v === 'n' ? 'Base value' : multiplier ? `${multiplier} Normal` : '\u00A0'}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
