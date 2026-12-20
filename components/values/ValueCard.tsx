import { memo } from 'react';
import Link from 'next/link';
import type { Demand, Item, VariantKey } from '@/lib/types';
import { VARIANT_LABELS } from '@/lib/types';
import { DEMAND_LABELS, RARITY_STYLES } from '@/lib/rarity';
import { cn, itemValue } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { ItemImage } from '@/components/ui/ItemImage';
import { RarityBadge } from '@/components/ui/RarityBadge';
import { TrendBadge } from '@/components/ui/TrendBadge';
import { ValueText } from '@/components/ui/ValueText';

const DEMAND_DOT: Record<Demand, string> = {
  low: 'bg-muted',
  medium: 'bg-warning',
  high: 'bg-success',
  'very-high': 'bg-accent',
};

export function DemandIndicator({ demand, className }: { demand: Demand; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs text-muted', className)}>
      <span className={cn('h-2 w-2 shrink-0 rounded-full', DEMAND_DOT[demand])} aria-hidden="true" />
      <span className="sr-only">Demand: </span>
      {DEMAND_LABELS[demand]}
    </span>
  );
}

interface ValueCardProps {
  item: Item;
  variant: VariantKey;
}

export const ValueCard = memo(function ValueCard({ item, variant }: ValueCardProps) {
  const value = itemValue(item, variant);
  const missing = value === null;
  const gradient = RARITY_STYLES[item.rarity].gradient;

  return (
    <Link
      href={`/values/${item.slug}/`}
      className="group relative isolate block h-full rounded-2xl outline-none transition-transform duration-200 focus-visible:ring-2 focus-visible:ring-primary/60 motion-safe:hover:-translate-y-0.5"
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute -inset-1 rounded-3xl bg-gradient-to-br opacity-0 blur-lg transition-opacity duration-300 group-hover:opacity-50 group-focus-visible:opacity-50',
          gradient,
        )}
      />
      <span aria-hidden="true" className="absolute inset-0 rounded-2xl bg-border" />
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-0 rounded-2xl bg-gradient-to-br opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100',
          gradient,
        )}
      />
      <span aria-hidden="true" className="absolute inset-px rounded-[15px] bg-surface" />

      <div className={cn('relative flex h-full flex-col gap-4 p-4', missing && 'opacity-60')}>
        <div className="flex items-start justify-between gap-3">
          <ItemImage item={item} size="lg" />
          <DemandIndicator demand={item.demand} />
        </div>

        <div className="min-w-0">
          <h3 className="truncate font-display text-base font-semibold text-foreground" title={item.name}>
            {item.name}
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <RarityBadge rarity={item.rarity} />
            {!item.tradeable ? <Badge tone="warning">Untradeable</Badge> : null}
          </div>
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1">
              <ValueText value={value} className="font-display text-2xl font-semibold text-foreground" />
              {!missing ? <span className="text-xs text-muted">gems</span> : null}
            </div>
            <p className="truncate text-xs text-muted">
              {VARIANT_LABELS[variant]}
              {missing ? ' not available' : ''}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-0.5">
            <TrendBadge change={item.change7d} />
            <span className="text-xs text-muted">7d</span>
          </div>
        </div>
      </div>
    </Link>
  );
});
