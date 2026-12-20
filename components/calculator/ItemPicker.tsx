import { useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { Category, Item, Rarity } from '@/lib/types';
import { CATEGORIES, CATEGORY_LABELS } from '@/lib/types';
import { RARITY_ORDER, RARITY_STYLES } from '@/lib/rarity';
import { cn, itemValue } from '@/lib/utils';
import { EmptyState } from '@/components/ui/EmptyState';
import { ItemImage } from '@/components/ui/ItemImage';
import { Modal } from '@/components/ui/Modal';
import { RarityBadge } from '@/components/ui/RarityBadge';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { ValueText } from '@/components/ui/ValueText';
import { defaultVariant } from './types';

const ROW_HEIGHT = 60;
const VIEWPORT_HEIGHT = 360;
const OVERSCAN = 4;

interface ItemPickerProps {
  open: boolean;
  title: string;
  /** Pre-sorted list of items that have at least one value. */
  items: Item[];
  onPick: (item: Item, keepOpen: boolean) => void;
  onClose: () => void;
}

export function ItemPicker({ open, title, items, onPick, onClose }: ItemPickerProps) {
  return (
    <Modal open={open} onClose={onClose} title={title} className="max-w-xl">
      {open ? <PickerBody items={items} onPick={onPick} /> : null}
    </Modal>
  );
}

function isRarity(value: string): value is Rarity {
  return (RARITY_ORDER as string[]).includes(value);
}

function PickerBody({ items, onPick }: { items: Item[]; onPick: (item: Item, keepOpen: boolean) => void }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [rarity, setRarity] = useState<Rarity | 'all'>('all');
  const [active, setActive] = useState(0);
  const [scrollTop, setScrollTop] = useState(0);
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const query = useDeferredValue(search).trim().toLowerCase();

  const results = useMemo(() => {
    const filtered = items.filter(
      (item) =>
        (category === 'all' || item.category === category) &&
        (rarity === 'all' || item.rarity === rarity) &&
        (query === '' || item.name.toLowerCase().includes(query)),
    );
    if (query) {
      filtered.sort(
        (a, b) => Number(b.name.toLowerCase().startsWith(query)) - Number(a.name.toLowerCase().startsWith(query)),
      );
    }
    return filtered;
  }, [items, category, rarity, query]);

  useEffect(() => {
    setActive(0);
    setScrollTop(0);
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [results]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const top = active * ROW_HEIGHT;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + ROW_HEIGHT > el.scrollTop + el.clientHeight) el.scrollTop = top + ROW_HEIGHT - el.clientHeight;
  }, [active]);

  function pick(item: Item, keepOpen: boolean) {
    onPick(item, keepOpen);
    if (keepOpen) setLastAdded(item.name);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.target instanceof HTMLSelectElement) return;
    const lastIndex = Math.max(results.length - 1, 0);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, lastIndex));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && e.target instanceof HTMLInputElement && results[active]) {
      e.preventDefault();
      pick(results[active], e.shiftKey);
    }
  }

  const first = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const last = Math.min(results.length, Math.ceil((scrollTop + VIEWPORT_HEIGHT) / ROW_HEIGHT) + OVERSCAN);
  const visible = results.slice(first, last);

  return (
    <div onKeyDown={handleKeyDown}>
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchInput value={search} onChange={setSearch} placeholder="Search items by name" className="flex-1" />
        <Select
          aria-label="Filter by rarity"
          value={rarity}
          onChange={(e) => setRarity(isRarity(e.target.value) ? e.target.value : 'all')}
          className="sm:w-44"
        >
          <option value="all">All rarities</option>
          {RARITY_ORDER.map((r) => (
            <option key={r} value={r}>{RARITY_STYLES[r].label}</option>
          ))}
        </Select>
      </div>

      <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter by category">
        {(['all', ...CATEGORIES] as const).map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
            className={cn(
              'shrink-0 rounded-full border px-3 py-1 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
              category === c
                ? 'border-primary bg-primary/15 text-foreground'
                : 'border-border text-muted hover:border-primary/40 hover:text-foreground',
            )}
          >
            {c === 'all' ? 'All' : CATEGORY_LABELS[c]}
          </button>
        ))}
      </div>

      <div
        ref={listRef}
        role="listbox"
        aria-label="Items"
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        className="mt-3 overflow-y-auto rounded-xl border border-border bg-background/40"
        style={{ height: VIEWPORT_HEIGHT }}
      >
        {results.length === 0 ? (
          <EmptyState title="No items match" description="Try a different name, category or rarity." />
        ) : (
          <div className="relative" style={{ height: results.length * ROW_HEIGHT }}>
            {visible.map((item, offset) => {
              const index = first + offset;
              const selected = index === active;
              return (
                <div
                  key={item.slug}
                  id={`picker-option-${index}`}
                  role="option"
                  aria-selected={selected}
                  onClick={(e) => pick(item, e.shiftKey)}
                  onMouseMove={() => {
                    if (!selected) setActive(index);
                  }}
                  className={cn(
                    'absolute inset-x-0 flex cursor-pointer items-center gap-3 px-3 transition-colors duration-100',
                    selected ? 'bg-primary/15' : 'hover:bg-surface-2',
                  )}
                  style={{ top: index * ROW_HEIGHT, height: ROW_HEIGHT }}
                >
                  <ItemImage item={item} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.name}</p>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                      <RarityBadge rarity={item.rarity} />
                      <span className="truncate">{CATEGORY_LABELS[item.category]}</span>
                    </div>
                  </div>
                  <ValueText
                    value={itemValue(item, defaultVariant(item))}
                    className="font-display text-sm font-semibold"
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span aria-live="polite">
          {results.length.toLocaleString('en-US')} {results.length === 1 ? 'item' : 'items'}
          {lastAdded ? `, added ${lastAdded}` : ''}
        </span>
        <span>Arrow keys to move, Enter to add, Shift+Enter to keep this open</span>
      </div>
    </div>
  );
}
