'use client';

import { memo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import type { Item, VariantKey } from '@/lib/types';
import { cn, itemValue } from '@/lib/utils';
import { ItemImage } from '@/components/ui/ItemImage';
import { RarityBadge } from '@/components/ui/RarityBadge';
import { TrendBadge } from '@/components/ui/TrendBadge';
import { ValueText } from '@/components/ui/ValueText';
import type { ExplorerSort } from './FilterBar';
import { DemandIndicator } from './ValueCard';

interface Column {
  id: string;
  label: string;
  asc: ExplorerSort;
  desc: ExplorerSort;
  firstClick: 'asc' | 'desc';
  align: 'left' | 'right';
}

const NAME_COL: Column = { id: 'name', label: 'Item', asc: 'name-asc', desc: 'name-desc', firstClick: 'asc', align: 'left' };
const VALUE_COL: Column = { id: 'value', label: 'Value', asc: 'value-asc', desc: 'value-desc', firstClick: 'desc', align: 'right' };
const D7_COL: Column = { id: '7d', label: '7d', asc: 'change-asc', desc: 'change-desc', firstClick: 'desc', align: 'right' };
const D30_COL: Column = { id: '30d', label: '30d', asc: '30d-asc', desc: '30d-desc', firstClick: 'desc', align: 'right' };
const DEMAND_COL: Column = { id: 'demand', label: 'Demand', asc: 'demand-asc', desc: 'demand-desc', firstClick: 'desc', align: 'left' };

interface SortHeaderProps {
  column: Column;
  sort: ExplorerSort;
  onSortChange: (sort: ExplorerSort) => void;
}

function SortHeader({ column, sort, onSortChange }: SortHeaderProps) {
  const state = sort === column.asc ? 'ascending' : sort === column.desc ? 'descending' : 'none';
  const next =
    state === 'none' ? (column.firstClick === 'asc' ? column.asc : column.desc) : state === 'ascending' ? column.desc : column.asc;
  const Icon = state === 'ascending' ? ArrowUp : state === 'descending' ? ArrowDown : ChevronsUpDown;

  return (
    <th
      scope="col"
      aria-sort={state}
      className={cn(
        'sticky top-[var(--navbar-h,4rem)] z-10 border-b border-border bg-surface-2 px-4 py-3 text-xs font-medium text-muted',
        column.align === 'right' ? 'text-right' : 'text-left',
      )}
    >
      <button
        type="button"
        onClick={() => onSortChange(next)}
        className={cn(
          'inline-flex items-center gap-1 rounded-md py-0.5 transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
          state !== 'none' && 'text-foreground',
        )}
      >
        {column.label}
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </th>
  );
}

interface RowProps {
  item: Item;
  variant: VariantKey;
}

const ValueRow = memo(function ValueRow({ item, variant }: RowProps) {
  const router = useRouter();
  const href = `/values/${item.slug}/`;
  const value = itemValue(item, variant);

  return (
    <tr
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('a')) return;
        router.push(href);
      }}
      className={cn('cursor-pointer transition-colors duration-150 hover:bg-surface-2', value === null && 'opacity-60')}
    >
      <td className="border-b border-border px-4 py-2.5">
        <div className="flex items-center gap-3">
          <ItemImage item={item} size="sm" className="shrink-0" />
          <Link
            href={href}
            className="rounded-md font-medium text-foreground hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
          >
            {item.name}
          </Link>
        </div>
      </td>
      <td className="hidden border-b border-border px-4 py-2.5 lg:table-cell">
        <RarityBadge rarity={item.rarity} />
      </td>
      <td className="border-b border-border px-4 py-2.5 text-right">
        <ValueText value={value} className="font-display font-semibold text-foreground" />
      </td>
      <td className="border-b border-border px-4 py-2.5 text-right">
        <TrendBadge change={item.change7d} />
      </td>
      <td className="border-b border-border px-4 py-2.5 text-right">
        <TrendBadge change={item.change30d} />
      </td>
      <td className="border-b border-border px-4 py-2.5">
        <DemandIndicator demand={item.demand} />
      </td>
    </tr>
  );
});

const StackedRow = memo(function StackedRow({ item, variant }: RowProps) {
  const value = itemValue(item, variant);
  return (
    <Link
      href={`/values/${item.slug}/`}
      className={cn(
        'flex items-center gap-3 rounded-2xl border border-border bg-surface p-3 transition-colors duration-150 hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
        value === null && 'opacity-60',
      )}
    >
      <ItemImage item={item} size="md" className="shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">{item.name}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <RarityBadge rarity={item.rarity} />
          <DemandIndicator demand={item.demand} />
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <ValueText value={value} className="font-display text-base font-semibold text-foreground" />
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <span>7d</span>
          <TrendBadge change={item.change7d} />
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <span>30d</span>
          <TrendBadge change={item.change30d} />
        </div>
      </div>
    </Link>
  );
});

interface ValueTableProps {
  items: Item[];
  variant: VariantKey;
  sort: ExplorerSort;
  onSortChange: (sort: ExplorerSort) => void;
}

export function ValueTable({ items, variant, sort, onSortChange }: ValueTableProps) {
  return (
    <>
      <ul className="grid gap-3 md:hidden">
        {items.map((item) => (
          <li key={item.slug}>
            <StackedRow item={item} variant={variant} />
          </li>
        ))}
      </ul>

      <div className="hidden overflow-clip rounded-2xl border border-border bg-surface md:block">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <SortHeader column={NAME_COL} sort={sort} onSortChange={onSortChange} />
              <th
                scope="col"
                className="sticky top-[var(--navbar-h,4rem)] z-10 hidden border-b border-border bg-surface-2 px-4 py-3 text-left text-xs font-medium text-muted lg:table-cell"
              >
                Rarity
              </th>
              <SortHeader column={VALUE_COL} sort={sort} onSortChange={onSortChange} />
              <SortHeader column={D7_COL} sort={sort} onSortChange={onSortChange} />
              <SortHeader column={D30_COL} sort={sort} onSortChange={onSortChange} />
              <SortHeader column={DEMAND_COL} sort={sort} onSortChange={onSortChange} />
            </tr>
          </thead>
          <tbody className="[&>tr:last-child>td]:border-b-0">
            {items.map((item) => (
              <ValueRow key={item.slug} item={item} variant={variant} />
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
