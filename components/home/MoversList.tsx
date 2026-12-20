import Link from 'next/link';
import type { Item } from '@/lib/types';
import { itemValue } from '@/lib/utils';
import { ItemImage } from '@/components/ui/ItemImage';
import { TrendBadge } from '@/components/ui/TrendBadge';
import { ValueText } from '@/components/ui/ValueText';

interface MoversListProps {
  title: string;
  description: string;
  items: Item[];
  emptyText: string;
}

export function MoversList({ title, description, items, emptyText }: MoversListProps) {
  return (
    <div className="rounded-2xl border border-border bg-surface">
      <div className="border-b border-border px-5 py-4">
        <h3 className="font-display text-lg font-semibold text-foreground">{title}</h3>
        <p className="text-sm text-muted">{description}</p>
      </div>
      {items.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted">{emptyText}</p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <li key={item.slug}>
              <Link
                href={`/values/${item.slug}/`}
                className="flex items-center gap-3 px-5 py-3 transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/60"
              >
                <ItemImage item={item} size="sm" className="shrink-0" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{item.name}</span>
                <ValueText value={itemValue(item)} className="text-sm text-muted" />
                <TrendBadge change={item.change7d} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
