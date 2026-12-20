import type { ReactNode, RefObject } from 'react';
import type { SortKey, VariantKey } from '@/lib/types';
import { RARITY_ORDER, RARITY_STYLES } from '@/lib/rarity';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { VariantSelect } from '@/components/ui/VariantSelect';
import { ViewToggle, type ViewMode } from './ViewToggle';

/** Every SortKey from the contract plus a few extra orders used by the table headers. */
export type ExplorerSort = SortKey | 'name-desc' | '30d-desc' | '30d-asc' | 'demand-desc' | 'demand-asc';

export const DEFAULT_SORT: ExplorerSort = 'value-desc';

export const SORT_OPTIONS: { value: ExplorerSort; label: string }[] = [
  { value: 'value-desc', label: 'Value: high to low' },
  { value: 'value-asc', label: 'Value: low to high' },
  { value: 'name-asc', label: 'Name: A to Z' },
  { value: 'name-desc', label: 'Name: Z to A' },
  { value: 'change-desc', label: '7d change: best first' },
  { value: 'change-asc', label: '7d change: worst first' },
  { value: '30d-desc', label: '30d change: best first' },
  { value: '30d-asc', label: '30d change: worst first' },
  { value: 'demand-desc', label: 'Demand: high to low' },
  { value: 'demand-asc', label: 'Demand: low to high' },
  { value: 'updated-desc', label: 'Recently updated' },
];

interface FilterBarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchRef: RefObject<HTMLDivElement>;
  rarity: string;
  onRarityChange: (value: string) => void;
  variant: VariantKey;
  onVariantChange: (value: VariantKey) => void;
  sort: ExplorerSort;
  onSortChange: (value: string) => void;
  view: ViewMode;
  onViewChange: (value: ViewMode) => void;
}

function Field({ label, htmlFor, id, children }: { label: string; htmlFor?: string; id?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label id={id} htmlFor={htmlFor} className="mb-1.5 block text-xs font-medium text-muted">
        {label}
      </label>
      {children}
    </div>
  );
}

export function FilterBar({
  searchValue,
  onSearchChange,
  searchRef,
  rarity,
  onRarityChange,
  variant,
  onVariantChange,
  sort,
  onSortChange,
  view,
  onViewChange,
}: FilterBarProps) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div ref={searchRef} className="min-w-0 flex-1 basis-64">
          <SearchInput
            value={searchValue}
            onChange={onSearchChange}
            placeholder="Search pets, eggs and items"
            className="w-full"
          />
        </div>
        <ViewToggle value={view} onChange={onViewChange} />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Field label="Rarity" htmlFor="values-rarity">
          <Select id="values-rarity" value={rarity} onChange={(e) => onRarityChange(e.target.value)}>
            <option value="all">All rarities</option>
            {RARITY_ORDER.map((r) => (
              <option key={r} value={r}>
                {RARITY_STYLES[r].label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Variant" id="values-variant-label">
          <div role="group" aria-labelledby="values-variant-label">
            <VariantSelect value={variant} onChange={onVariantChange} />
          </div>
        </Field>
        <Field label="Sort by" htmlFor="values-sort">
          <Select id="values-sort" value={sort} onChange={(e) => onSortChange(e.target.value)}>
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </div>
  );
}
