import Link from 'next/link';
import type { Item } from '@/lib/types';
import { itemValue } from '@/lib/utils';
import { ItemImage } from '@/components/ui/ItemImage';
import { RarityBadge } from '@/components/ui/RarityBadge';
import { TrendBadge } from '@/components/ui/TrendBadge';
import { ValueText } from '@/components/ui/ValueText';

export function ItemMiniCard({ item }: { item: Item }) {
  return (
    <Link
      href={`/values/${item.slug}/`}
      className="group flex h-full flex-col gap-4 rounded-2xl border border-border bg-surface p-4 transition duration-200 hover:border-primary/50 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 motion-safe:hover:-translate-y-0.5"
    >
      <div className="flex items-start gap-3">
        <ItemImage item={item} size="md" className="shrink-0" />
        <div className="min-w-0">
          <h3 className="truncate font-display text-base font-semibold text-foreground">{item.name}</h3>
          <div className="mt-1.5">
            <RarityBadge rarity={item.rarity} />
          </div>
        </div>
      </div>
      <div className="mt-auto flex items-end justify-between gap-2 border-t border-border pt-3">
        <div>
          <ValueText value={itemValue(item)} className="font-display text-lg font-semibold text-foreground" />
          <span className="ml-1 text-xs text-muted">gems</span>
        </div>
        <TrendBadge change={item.change7d} />
      </div>
    </Link>
  );
}
