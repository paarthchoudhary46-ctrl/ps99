'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { Item, VariantKey } from '@/lib/types';
import { VARIANT_KEYS } from '@/lib/types';
import { availableVariants } from '@/lib/utils';
import { ItemHeader } from '@/components/values/ItemHeader';
import { VariantValuesGrid } from '@/components/values/VariantValuesGrid';
import { ValueHistoryChart } from '@/components/values/ValueHistoryChart';
import { ItemStatsPanel } from '@/components/values/ItemStatsPanel';
import { RelatedItems } from '@/components/values/RelatedItems';

function isVariantKey(value: string): value is VariantKey {
  return (VARIANT_KEYS as string[]).includes(value);
}

interface QuerySyncProps {
  available: VariantKey[];
  onVariant: (v: VariantKey) => void;
}

/** Reads ?variant= on the client. Isolated so the rest of the page stays statically rendered. */
function VariantQuerySync({ available, onVariant }: QuerySyncProps) {
  const params = useSearchParams();
  const requested = params.get('variant');
  useEffect(() => {
    if (requested && isVariantKey(requested) && available.includes(requested)) {
      onVariant(requested);
    }
  }, [requested, available, onVariant]);
  return null;
}

interface ItemDetailClientProps {
  item: Item;
  related: Item[];
}

export function ItemDetailClient({ item, related }: ItemDetailClientProps) {
  const available = useMemo(() => availableVariants(item), [item]);
  const [variant, setVariant] = useState<VariantKey>(
    available.includes('n') ? 'n' : available[0] ?? 'n',
  );

  const handleVariantChange = useCallback((v: VariantKey) => {
    setVariant(v);
    const path = window.location.pathname;
    window.history.replaceState(null, '', v === 'n' ? path : `${path}?variant=${v}`);
  }, []);

  return (
    <>
      <Suspense fallback={null}>
        <VariantQuerySync available={available} onVariant={setVariant} />
      </Suspense>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="min-w-0 space-y-6">
          <ItemHeader item={item} variant={variant} />
          <VariantValuesGrid item={item} variant={variant} onSelect={handleVariantChange} />
          <ValueHistoryChart item={item} variant={variant} onVariantChange={handleVariantChange} />
        </div>
        <aside aria-label="Item details" className="min-w-0 lg:sticky lg:top-24">
          <ItemStatsPanel item={item} />
        </aside>
      </div>

      <RelatedItems items={related} />
    </>
  );
}
