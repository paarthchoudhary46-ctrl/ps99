'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Check, X } from 'lucide-react';
import type { Demand, Item, Rarity, VariantKey } from '@/lib/types';
import { VARIANT_KEYS, VARIANT_LABELS } from '@/lib/types';
import { DEMAND_LABELS } from '@/lib/rarity';
import { cn, itemValue } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ItemImage } from '@/components/ui/ItemImage';
import { RarityBadge } from '@/components/ui/RarityBadge';
import { TrendBadge } from '@/components/ui/TrendBadge';
import { ValueText } from '@/components/ui/ValueText';
import { VariantSelect } from '@/components/ui/VariantSelect';
import { ItemSearchSelect } from './ItemSearchSelect';
import { getToolItems } from './tool-utils';

const MAX_COMPARE = 4;

const DEMAND_RANK: Record<Demand, number> = { low: 0, medium: 1, high: 2, 'very-high': 3 };
const RARITY_RANK: Record<Rarity, number> = {
  basic: 0, rare: 1, epic: 2, legendary: 3, mythical: 4, exclusive: 5, huge: 6, titanic: 7, gargantuan: 8,
};

function isVariantKey(value: string): value is VariantKey {
  return (VARIANT_KEYS as string[]).includes(value);
}

/** Indexes holding the highest score. Empty when there is nothing to compare or every score ties. */
function bestIndexes(scores: (number | null)[]): Set<number> {
  const present = scores.filter((s): s is number => s !== null);
  if (present.length < 2) return new Set();
  const max = Math.max(...present);
  if (present.every((s) => s === max)) return new Set();
  const best = new Set<number>();
  scores.forEach((s, i) => {
    if (s === max) best.add(i);
  });
  return best;
}

interface Row {
  label: string;
  scores: (number | null)[];
  render: (item: Item) => ReactNode;
}

export function CompareItems() {
  const searchParams = useSearchParams();
  const items = useMemo(() => getToolItems(), []);
  const bySlug = useMemo(() => new Map(items.map((item) => [item.slug, item] as const)), [items]);

  const [slugs, setSlugs] = useState<string[]>(() => {
    const raw = searchParams.get('items');
    if (!raw) return [];
    const seen: string[] = [];
    for (const slug of raw.split(',')) {
      if (bySlug.has(slug) && !seen.includes(slug)) seen.push(slug);
    }
    return seen.slice(0, MAX_COMPARE);
  });
  const [variant, setVariant] = useState<VariantKey>(() => {
    const raw = searchParams.get('variant');
    return raw && isVariantKey(raw) ? raw : 'n';
  });
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const selected = useMemo(
    () => slugs.map((slug) => bySlug.get(slug)).filter((item): item is Item => item !== undefined),
    [slugs, bySlug],
  );
  const variants = useMemo(() => {
    const list = VARIANT_KEYS.filter((v) => selected.some((item) => itemValue(item, v) !== null));
    return list.length > 0 ? list : (['n'] as VariantKey[]);
  }, [selected]);
  const activeVariant = variants.includes(variant) ? variant : variants[0];

  const query = useMemo(() => {
    if (slugs.length === 0) return '';
    return `items=${slugs.join(',')}${activeVariant !== 'n' ? `&variant=${activeVariant}` : ''}`;
  }, [slugs, activeVariant]);

  useEffect(() => {
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
  }, [query]);

  const rows: Row[] = [
    {
      label: `${VARIANT_LABELS[activeVariant]} value`,
      scores: selected.map((i) => itemValue(i, activeVariant)),
      render: (i) => <ValueText value={itemValue(i, activeVariant)} className="font-display text-lg font-semibold" />,
    },
    { label: '7 day change', scores: selected.map((i) => i.change7d), render: (i) => <TrendBadge change={i.change7d} /> },
    { label: '30 day change', scores: selected.map((i) => i.change30d), render: (i) => <TrendBadge change={i.change30d} /> },
    {
      label: 'Demand',
      scores: selected.map((i) => DEMAND_RANK[i.demand]),
      render: (i) => <Badge tone="neutral">{DEMAND_LABELS[i.demand]}</Badge>,
    },
    { label: 'Rarity', scores: selected.map((i) => RARITY_RANK[i.rarity]), render: (i) => <RarityBadge rarity={i.rarity} /> },
  ];

  const shareUrl = `${origin}/tools/compare/${query ? `?${query}` : ''}`;

  return (
    <div className="space-y-6">
      <section aria-labelledby="compare-pick" className="rounded-2xl border border-border bg-surface p-5">
        <h2 id="compare-pick" className="sr-only">Choose items</h2>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          {slugs.length < MAX_COMPARE ? (
            <ItemSearchSelect
              id="compare-add"
              label={`Add an item (${slugs.length} of ${MAX_COMPARE})`}
              items={items}
              value={null}
              excludeSlugs={slugs}
              placeholder="Search items to compare"
              onSelect={(item) => setSlugs((prev) => [...prev, item.slug])}
            />
          ) : (
            <p className="text-sm text-muted">You are comparing the maximum of {MAX_COMPARE} items. Remove one to add another.</p>
          )}
          <div>
            <span className="mb-1.5 block text-sm font-medium text-muted">Variant</span>
            <VariantSelect value={activeVariant} onChange={setVariant} available={variants} />
          </div>
        </div>
      </section>

      {selected.length < 2 ? (
        <EmptyState
          title={selected.length === 0 ? 'Pick two to four items' : 'Add one more item'}
          description="The comparison table appears once you have at least two items. Items are rated on value, recent change, demand and rarity."
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
            <table className="w-full min-w-[34rem] border-collapse text-sm">
              <caption className="sr-only">Side by side comparison of {selected.map((i) => i.name).join(', ')}</caption>
              <thead>
                <tr>
                  <th scope="col" className="sticky left-0 z-10 w-36 bg-surface p-4 text-left font-normal text-muted">
                    <span className="sr-only">Stat</span>
                  </th>
                  {selected.map((item) => (
                    <th key={item.slug} scope="col" className="p-4 align-top font-normal">
                      <div className="flex flex-col items-center gap-2 text-center">
                        <ItemImage item={item} size="md" />
                        <Link
                          href={`/values/${item.slug}/`}
                          className="rounded font-medium hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                        >
                          {item.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => setSlugs((prev) => prev.filter((s) => s !== item.slug))}
                          aria-label={`Remove ${item.name} from comparison`}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted transition-colors duration-150 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          Remove
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const best = bestIndexes(row.scores);
                  return (
                    <tr key={row.label} className="border-t border-border">
                      <th scope="row" className="sticky left-0 z-10 bg-surface p-4 text-left font-normal text-muted">{row.label}</th>
                      {selected.map((item, index) => (
                        <td key={item.slug} className={cn('p-4 text-center transition-colors duration-150', best.has(index) && 'bg-success/10')}>
                          <span className="inline-flex items-center gap-1.5">
                            {best.has(index) && (
                              <>
                                <Check className="h-4 w-4 text-success" aria-hidden="true" />
                                <span className="sr-only">Best in this row: </span>
                              </>
                            )}
                            {row.render(item)}
                          </span>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <CopyButton text={shareUrl} label="Copy share link" />
            <Button type="button" variant="ghost" onClick={() => setSlugs([])}>Clear comparison</Button>
            <p className="text-xs text-muted">A green check marks the best value in each row. Rarity highlights the rarest item.</p>
          </div>
        </>
      )}
    </div>
  );
}
