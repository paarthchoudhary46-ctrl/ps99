import Link from 'next/link';
import type { Item } from '@/lib/types';
import { itemValue } from '@/lib/utils';
import { ItemImage } from '@/components/ui/ItemImage';
import { TrendBadge } from '@/components/ui/TrendBadge';
import { ValueText } from '@/components/ui/ValueText';

export function RelatedItems({ items }: { items: Item[] }) {
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="related-heading" className="mt-12">
      <div className="mb-4 flex items-end justify-between gap-4">
        <h2 id="related-heading" className="font-display text-xl font-semibold">Related items</h2>
        <Link
          href="/values/"
          className="rounded text-sm text-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
        >
          Browse all values
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {items.map((related) => (
          <li key={related.slug}>
            <Link
              href={`/values/${related.slug}/`}
              className="flex h-full flex-col items-center gap-2 rounded-2xl border border-border bg-surface p-4 text-center transition-colors duration-150 hover:border-primary/40 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            >
              <ItemImage item={related} size="md" />
              <span className="line-clamp-2 text-sm font-medium">{related.name}</span>
              <ValueText value={itemValue(related, 'n')} className="font-display text-sm font-semibold" />
              <TrendBadge change={related.change7d} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
