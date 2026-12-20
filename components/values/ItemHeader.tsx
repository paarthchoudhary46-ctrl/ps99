'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ChevronRight, Clock } from 'lucide-react';
import type { Item, VariantKey } from '@/lib/types';
import { CATEGORY_LABELS, VARIANT_LABELS } from '@/lib/types';
import { RARITY_STYLES } from '@/lib/rarity';
import { formatDate, timeAgo } from '@/lib/format';
import { cn, itemValue } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { ItemImage } from '@/components/ui/ItemImage';
import { RarityBadge } from '@/components/ui/RarityBadge';
import { TrendBadge } from '@/components/ui/TrendBadge';
import { ValueText } from '@/components/ui/ValueText';
import { ShareButton } from './ShareButton';

interface ItemHeaderProps {
  item: Item;
  variant: VariantKey;
}

/** Static date first (matches the prebuilt HTML), relative time after mount. */
function LastUpdated({ iso }: { iso: string }) {
  const [label, setLabel] = useState(() => formatDate(iso));
  useEffect(() => {
    setLabel(timeAgo(iso));
  }, [iso]);
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted" title={formatDate(iso)}>
      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
      Last updated {label}
    </span>
  );
}

export function ItemHeader({ item, variant }: ItemHeaderProps) {
  const rarity = RARITY_STYLES[item.rarity];
  const value = itemValue(item, variant);

  return (
    <header>
      <nav aria-label="Breadcrumb" className="mb-4">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
          <li>
            <Link href="/values/" className="rounded transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60">
              Values
            </Link>
          </li>
          <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
          <li>
            <Link
              href={`/values/?category=${item.category}`}
              className="rounded transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            >
              {CATEGORY_LABELS[item.category]}
            </Link>
          </li>
          <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
          <li aria-current="page" className="font-medium text-foreground">{item.name}</li>
        </ol>
      </nav>

      <div className="relative overflow-hidden rounded-2xl border border-border bg-surface p-5 sm:p-7">
        <div
          aria-hidden="true"
          className={cn('pointer-events-none absolute -left-16 -top-20 h-64 w-64 rounded-full bg-gradient-to-br opacity-20 blur-3xl', rarity.gradient)}
        />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="relative mx-auto shrink-0 sm:mx-0">
            <div
              aria-hidden="true"
              className={cn('absolute -inset-3 rounded-full bg-gradient-to-br opacity-40 blur-2xl', rarity.gradient)}
            />
            <ItemImage item={item} size="xl" className="relative" />
          </div>

          <div className="min-w-0 flex-1 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <RarityBadge rarity={item.rarity} />
              <Badge tone="neutral">{CATEGORY_LABELS[item.category]}</Badge>
              <Badge tone={item.tradeable ? 'success' : 'danger'}>
                {item.tradeable ? 'Tradeable' : 'Not tradeable'}
              </Badge>
            </div>

            <h1 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">{item.name}</h1>

            <div className="mt-4 flex flex-wrap items-end justify-center gap-x-6 gap-y-2 sm:justify-start">
              <div>
                <p className="text-sm text-muted">{VARIANT_LABELS[variant]} value</p>
                <p className="font-display text-3xl font-bold">
                  <ValueText value={value} />
                  <span className="ml-1.5 text-base font-medium text-muted">gems</span>
                </p>
              </div>
              <div className="flex items-center gap-2 pb-1">
                <TrendBadge change={item.change7d} />
                <span className="text-sm text-muted">past 7 days</span>
              </div>
            </div>

            <div className="mt-4">
              <LastUpdated iso={item.updatedAt} />
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
              {item.tradeable && (
                <ButtonLink href={`/calculator/?give=${item.slug}:${variant}:1`} variant="primary">
                  Trade this item
                </ButtonLink>
              )}
              <ShareButton variant={variant} />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
