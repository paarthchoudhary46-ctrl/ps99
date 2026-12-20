'use client';

import { useEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Item } from '@/lib/types';
import { cn, itemValue } from '@/lib/utils';
import { ItemImage } from '@/components/ui/ItemImage';
import { ValueText } from '@/components/ui/ValueText';
import { defaultVariantFor } from './tool-utils';

const MAX_RESULTS = 50;

interface ItemSearchSelectProps {
  id: string;
  label: string;
  items: Item[];
  value: Item | null;
  onSelect: (item: Item) => void;
  placeholder?: string;
  excludeSlugs?: string[];
}

export function ItemSearchSelect({ id, label, items, value, onSelect, placeholder = 'Search items', excludeSlugs }: ItemSearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const q = query.trim().toLowerCase();

  const results = useMemo(() => {
    const pool = excludeSlugs && excludeSlugs.length > 0 ? items.filter((i) => !excludeSlugs.includes(i.slug)) : items;
    const filtered = q ? pool.filter((i) => i.name.toLowerCase().includes(q)) : pool.slice();
    if (q) filtered.sort((a, b) => Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q)));
    return filtered;
  }, [items, excludeSlugs, q]);
  const shown = results.slice(0, MAX_RESULTS);

  useEffect(() => {
    if (open) document.getElementById(`${id}-option-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active, id]);

  function choose(item: Item) {
    onSelect(item);
    setOpen(false);
    setQuery('');
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) setOpen(true);
      else setActive((i) => Math.min(i + 1, Math.max(shown.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && open && shown[active]) {
      e.preventDefault();
      choose(shown[active]);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      setOpen(false);
      setQuery('');
    }
  }

  function handleBlur(e: FocusEvent<HTMLDivElement>) {
    if (!wrapRef.current?.contains(e.relatedTarget as Node | null)) {
      setOpen(false);
      setQuery('');
    }
  }

  return (
    <div ref={wrapRef} onBlur={handleBlur} className="relative">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-muted">{label}</label>
      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-listbox`}
          aria-autocomplete="list"
          aria-activedescendant={open && shown[active] ? `${id}-option-${active}` : undefined}
          autoComplete="off"
          value={open ? query : value?.name ?? ''}
          placeholder={open && value ? value.name : placeholder}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className="h-11 w-full rounded-xl border border-border bg-surface-2 pl-3.5 pr-10 text-sm text-foreground placeholder:text-muted transition-colors duration-150 focus:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/60"
        />
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      </div>

      {open && (
        <ul
          id={`${id}-listbox`}
          role="listbox"
          aria-label={label}
          className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-border bg-surface p-1 shadow-xl"
        >
          {shown.length === 0 ? (
            <li className="px-3 py-4 text-center text-sm text-muted">No items match &ldquo;{query.trim()}&rdquo;.</li>
          ) : (
            shown.map((item, index) => (
              <li
                key={item.slug}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={index === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(item)}
                onMouseMove={() => {
                  if (index !== active) setActive(index);
                }}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5',
                  index === active ? 'bg-primary/15' : 'hover:bg-surface-2',
                )}
              >
                <ItemImage item={item} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{item.name}</span>
                <ValueText value={itemValue(item, defaultVariantFor(item))} className="text-sm font-semibold" />
              </li>
            ))
          )}
          {results.length > MAX_RESULTS && (
            <li className="px-3 py-2 text-center text-xs text-muted" aria-hidden="true">
              Showing the first {MAX_RESULTS} of {results.length.toLocaleString('en-US')}. Keep typing to narrow it down.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
