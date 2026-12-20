'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { Category, Demand, Item, Rarity, VariantKey } from '@/lib/types';
import { CATEGORIES, VARIANT_KEYS, VARIANT_LABELS } from '@/lib/types';
import { RARITY_ORDER } from '@/lib/rarity';
import { clamp, itemValue } from '@/lib/utils';
import { getSiteMeta, queryItems } from '@/lib/data';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { CategoryTabs } from './CategoryTabs';
import { DEFAULT_SORT, FilterBar, SORT_OPTIONS, type ExplorerSort } from './FilterBar';
import { ValueCard } from './ValueCard';
import { ValueTable } from './ValueTable';
import { ValuesPagination } from './ValuesPagination';
import type { ViewMode } from './ViewToggle';

const PAGE_SIZE = 48;
const VIEW_STORAGE_KEY = 'ps99-values-view';

const CATEGORY_FILTERS: readonly (Category | 'all')[] = ['all', ...CATEGORIES];
const RARITY_FILTERS: readonly (Rarity | 'all')[] = ['all', ...RARITY_ORDER];
const SORT_VALUES: readonly ExplorerSort[] = SORT_OPTIONS.map((o) => o.value);

const DEMAND_RANK: Record<Demand, number> = { low: 0, medium: 1, high: 2, 'very-high': 3 };

function pick<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function sortItems(items: Item[], sort: ExplorerSort, variant: VariantKey): Item[] {
  const list = items.slice();
  const byName = (a: Item, b: Item) => a.name.localeCompare(b.name);
  const byNumber = (get: (i: Item) => number, dir: 1 | -1) => (a: Item, b: Item) => {
    const diff = get(a) - get(b);
    return diff === 0 ? byName(a, b) : diff * dir;
  };

  switch (sort) {
    case 'value-desc':
    case 'value-asc': {
      const dir = sort === 'value-desc' ? -1 : 1;
      list.sort((a, b) => {
        const av = itemValue(a, variant);
        const bv = itemValue(b, variant);
        if (av === null && bv === null) return byName(a, b);
        if (av === null) return 1;
        if (bv === null) return -1;
        return av === bv ? byName(a, b) : (av - bv) * dir;
      });
      break;
    }
    case 'name-asc':
      list.sort(byName);
      break;
    case 'name-desc':
      list.sort((a, b) => byName(b, a));
      break;
    case 'change-desc':
      list.sort(byNumber((i) => i.change7d, -1));
      break;
    case 'change-asc':
      list.sort(byNumber((i) => i.change7d, 1));
      break;
    case '30d-desc':
      list.sort(byNumber((i) => i.change30d, -1));
      break;
    case '30d-asc':
      list.sort(byNumber((i) => i.change30d, 1));
      break;
    case 'demand-desc':
      list.sort(byNumber((i) => DEMAND_RANK[i.demand], -1));
      break;
    case 'demand-asc':
      list.sort(byNumber((i) => DEMAND_RANK[i.demand], 1));
      break;
    case 'updated-desc':
      list.sort((a, b) => (a.updatedAt === b.updatedAt ? byName(a, b) : a.updatedAt < b.updatedAt ? 1 : -1));
      break;
  }
  return list;
}

export function ValuesExplorer() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const paramsRef = useRef(params.toString());
  useEffect(() => {
    paramsRef.current = params.toString();
  }, [params]);

  const search = params.get('search') ?? '';
  const category = pick(params.get('category'), CATEGORY_FILTERS, 'all');
  const rarity = pick(params.get('rarity'), RARITY_FILTERS, 'all');
  const sort = pick(params.get('sort'), SORT_VALUES, DEFAULT_SORT);
  const variant = pick(params.get('variant'), VARIANT_KEYS, 'n');

  const urlView = params.get('view');
  const [storedView, setStoredView] = useState<ViewMode>('grid');
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_STORAGE_KEY);
      if (saved === 'grid' || saved === 'table') setStoredView(saved);
    } catch {
      // Storage can be blocked; fall back to the grid view.
    }
  }, []);
  const view: ViewMode = urlView === 'grid' || urlView === 'table' ? urlView : storedView;

  const updateParams = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(paramsRef.current);
      next.delete('focus');
      for (const [key, val] of Object.entries(patch)) {
        if (val === null || val === '') next.delete(key);
        else next.set(key, val);
      }
      const qs = next.toString();
      paramsRef.current = qs;
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname],
  );

  // Search box: local text, debounced into the URL.
  const [searchInput, setSearchInput] = useState(search);
  const lastSent = useRef(search);
  useEffect(() => {
    if (search !== lastSent.current) {
      lastSent.current = search;
      setSearchInput(search);
    }
  }, [search]);
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === lastSent.current) return;
    const timer = window.setTimeout(() => {
      lastSent.current = trimmed;
      updateParams({ search: trimmed || null, page: null });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput, updateParams]);

  const searchWrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (params.get('focus') === 'search') {
      searchWrapRef.current?.querySelector('input')?.focus();
    }
    // Run once on arrival only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const meta = useMemo(() => getSiteMeta(), []);

  const filtered = useMemo(() => {
    try {
      const q = search.trim();
      const { items } = queryItems({ search: q || undefined, category, rarity, limit: 100000 });
      return { items, failed: false };
    } catch {
      return { items: [] as Item[], failed: true };
    }
  }, [search, category, rarity]);

  const sorted = useMemo(() => sortItems(filtered.items, sort, variant), [filtered.items, sort, variant]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const rawPage = Number.parseInt(params.get('page') ?? '1', 10);
  const page = clamp(Number.isFinite(rawPage) ? rawPage : 1, 1, totalPages);
  const pageItems = useMemo(() => sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [sorted, page]);

  const resultsRef = useRef<HTMLDivElement>(null);
  const goToPage = useCallback(
    (p: number) => {
      updateParams({ page: p <= 1 ? null : String(p) });
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      resultsRef.current?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    },
    [updateParams],
  );

  const changeView = useCallback(
    (v: ViewMode) => {
      setStoredView(v);
      try {
        window.localStorage.setItem(VIEW_STORAGE_KEY, v);
      } catch {
        // Ignore storage errors; the URL still carries the choice.
      }
      updateParams({ view: v });
    },
    [updateParams],
  );

  const hasFilters =
    search.trim() !== '' || category !== 'all' || rarity !== 'all' || sort !== DEFAULT_SORT || variant !== 'n';

  const clearFilters = useCallback(() => {
    lastSent.current = '';
    setSearchInput('');
    updateParams({ search: null, category: null, rarity: null, sort: null, variant: null, page: null });
  }, [updateParams]);

  const total = sorted.length;
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);

  let content;
  if (filtered.failed) {
    content = (
      <EmptyState
        title="Could not load values"
        description="Something went wrong while reading the value list. Reload the page to try again."
        action={<Button onClick={() => window.location.reload()}>Reload page</Button>}
      />
    );
  } else if (total === 0) {
    content = hasFilters ? (
      <EmptyState
        title="No items match your filters"
        description="Try a different spelling, another category, or remove a filter."
        action={<Button onClick={clearFilters}>Clear filters</Button>}
      />
    ) : (
      <EmptyState title="No items yet" description="Values will show up here once items are added." />
    );
  } else if (view === 'table') {
    content = (
      <ValueTable items={pageItems} variant={variant} sort={sort} onSortChange={(s) => updateParams({ sort: s === DEFAULT_SORT ? null : s, page: null })} />
    );
  } else {
    content = (
      <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {pageItems.map((item) => (
          <li key={item.slug}>
            <ValueCard item={item} variant={variant} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="space-y-5">
      <CategoryTabs
        value={category}
        onChange={(c) => updateParams({ category: c === 'all' ? null : c, page: null })}
        counts={meta.categoryCounts}
        total={meta.itemCount}
      />
      <FilterBar
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        searchRef={searchWrapRef}
        rarity={rarity}
        onRarityChange={(v) => updateParams({ rarity: pick(v, RARITY_FILTERS, 'all') === 'all' ? null : v, page: null })}
        variant={variant}
        onVariantChange={(v) => updateParams({ variant: v === 'n' ? null : v, page: null })}
        sort={sort}
        onSortChange={(v) => {
          const s = pick(v, SORT_VALUES, DEFAULT_SORT);
          updateParams({ sort: s === DEFAULT_SORT ? null : s, page: null });
        }}
        view={view}
        onViewChange={changeView}
      />

      <div ref={resultsRef} className="flex scroll-mt-24 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p aria-live="polite" className="text-sm text-muted">
          {total === 0 ? 'No items found' : `Showing ${from.toLocaleString('en-US')} to ${to.toLocaleString('en-US')} of ${total.toLocaleString('en-US')} items`}
          {variant !== 'n' ? `. Values are for ${VARIANT_LABELS[variant]}; items without it show a dash.` : ''}
        </p>
        {hasFilters ? (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        ) : null}
      </div>

      {content}

      {totalPages > 1 ? <ValuesPagination page={page} totalPages={totalPages} onPageChange={goToPage} /> : null}
    </div>
  );
}
