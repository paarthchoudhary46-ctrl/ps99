'use client';

import { useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import type { Item, VariantKey } from '@/lib/types';
import { VARIANT_LABELS } from '@/lib/types';
import { formatFull, formatValue } from '@/lib/format';
import { availableVariants, itemValue } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { ItemImage } from '@/components/ui/ItemImage';
import { RarityBadge } from '@/components/ui/RarityBadge';
import { ValueText } from '@/components/ui/ValueText';
import { VariantSelect } from '@/components/ui/VariantSelect';
import { ItemSearchSelect } from './ItemSearchSelect';
import { digitsOnly, formatCount, getToolItems, pickVariant } from './tool-utils';

function ItemSummary({ item, variant }: { item: Item; variant: VariantKey }) {
  return (
    <div className="mt-3 flex items-center gap-3 rounded-xl bg-surface-2 p-3">
      <ItemImage item={item} size="md" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{item.name}</p>
        <RarityBadge rarity={item.rarity} />
      </div>
      <div className="text-right">
        <p className="text-xs text-muted">{VARIANT_LABELS[variant]} value</p>
        <ValueText value={itemValue(item, variant)} className="font-display text-base font-semibold" />
      </div>
    </div>
  );
}

export function ValueConverter() {
  const items = useMemo(() => getToolItems(), []);
  const [aItem, setAItem] = useState<Item | null>(null);
  const [aVariant, setAVariant] = useState<VariantKey>('n');
  const [bItem, setBItem] = useState<Item | null>(null);
  const [bVariant, setBVariant] = useState<VariantKey>('n');
  const [qtyText, setQtyText] = useState('1');

  const qty = qtyText === '' ? null : parseInt(qtyText, 10);
  const unitA = aItem ? itemValue(aItem, aVariant) : null;
  const unitB = bItem ? itemValue(bItem, bVariant) : null;
  const ready = aItem && bItem && qty !== null && qty >= 1 && unitA && unitB;

  const result = useMemo(() => {
    if (!ready || !unitA || !unitB || qty === null) return null;
    const total = unitA * qty;
    const count = Math.floor(total / unitB);
    return { total, count, remainder: Math.max(total - count * unitB, 0), ratio: total / unitB };
  }, [ready, unitA, unitB, qty]);

  function swap() {
    const prevA = aItem;
    const prevAVariant = aVariant;
    setAItem(bItem);
    setAVariant(bVariant);
    setBItem(prevA);
    setBVariant(prevAVariant);
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-start">
        <section aria-labelledby="conv-a" className="rounded-2xl border border-border bg-surface p-5">
          <h2 id="conv-a" className="mb-4 font-display text-lg font-semibold">You have</h2>
          <ItemSearchSelect
            id="conv-a-item"
            label="Item"
            items={items}
            value={aItem}
            onSelect={(item) => {
              setAItem(item);
              setAVariant(pickVariant(item, aVariant));
            }}
          />
          {aItem && (
            <>
              <div className="mt-4 grid grid-cols-[1fr_7rem] items-end gap-3">
                <div>
                  <span className="mb-1.5 block text-sm font-medium text-muted">Variant</span>
                  <VariantSelect value={aVariant} onChange={setAVariant} available={availableVariants(aItem)} />
                </div>
                <Input
                  label="Quantity"
                  inputMode="numeric"
                  value={qtyText}
                  onChange={(e) => setQtyText(digitsOnly(e.target.value, 5))}
                  error={qty === null || qty < 1 ? 'Enter 1 or more' : undefined}
                />
              </div>
              <ItemSummary item={aItem} variant={aVariant} />
            </>
          )}
        </section>

        <div className="flex justify-center md:pt-14">
          <Button type="button" variant="secondary" onClick={swap} aria-label="Swap the two items" disabled={!aItem && !bItem}>
            <ArrowLeftRight className="h-4 w-4 rotate-90 md:rotate-0" aria-hidden="true" />
            Swap
          </Button>
        </div>

        <section aria-labelledby="conv-b" className="rounded-2xl border border-border bg-surface p-5">
          <h2 id="conv-b" className="mb-4 font-display text-lg font-semibold">Convert into</h2>
          <ItemSearchSelect
            id="conv-b-item"
            label="Item"
            items={items}
            value={bItem}
            onSelect={(item) => {
              setBItem(item);
              setBVariant(pickVariant(item, bVariant));
            }}
          />
          {bItem && (
            <>
              <div className="mt-4">
                <span className="mb-1.5 block text-sm font-medium text-muted">Variant</span>
                <VariantSelect value={bVariant} onChange={setBVariant} available={availableVariants(bItem)} />
              </div>
              <ItemSummary item={bItem} variant={bVariant} />
            </>
          )}
        </section>
      </div>

      <section aria-labelledby="conv-result" className="rounded-2xl border border-border bg-surface p-5 sm:p-6" aria-live="polite">
        <h2 id="conv-result" className="sr-only">Conversion result</h2>
        {result && aItem && bItem ? (
          <div>
            <p className="text-sm text-muted">
              {formatFull(qty ?? 0)} x {aItem.name} ({VARIANT_LABELS[aVariant]}) is worth about
            </p>
            <p className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {formatFull(result.count)} x {bItem.name}
              <span className="ml-2 text-base font-medium text-muted">({VARIANT_LABELS[bVariant]})</span>
            </p>
            <p className="mt-3 text-sm text-foreground/90">
              {result.count > 0
                ? `That leaves ${formatValue(result.remainder)} gems over, which is about ${formatCount(result.remainder / (unitB ?? 1))} of another one.`
                : `That is less than one ${bItem.name}. It is about ${(result.ratio).toFixed(2)} of one.`}
            </p>
            <dl className="mt-5 grid gap-3 sm:grid-cols-3">
              {[
                { label: 'Total you have', value: formatValue(result.total), title: formatFull(Math.round(result.total)) },
                { label: 'Value of one you get', value: formatValue(unitB ?? 0), title: formatFull(unitB ?? 0) },
                { label: 'Exact ratio', value: result.ratio.toLocaleString('en-US', { maximumFractionDigits: 2 }), title: undefined },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl bg-surface-2 px-4 py-3">
                  <dt className="text-xs text-muted">{stat.label}</dt>
                  <dd className="font-display text-lg font-semibold" title={stat.title}>{stat.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <EmptyState
            title="Pick two items to convert"
            description="Choose what you have, how many, and what you want to convert it into. The result shows how many you get and what is left over."
          />
        )}
      </section>
    </div>
  );
}
