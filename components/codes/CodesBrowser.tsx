'use client';

import { useMemo, useState } from 'react';
import type { Code } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchInput } from '@/components/ui/SearchInput';
import { CodeCard } from './CodeCard';
import { CopyAllButton } from './CopyAllButton';

type Filter = 'active' | 'expired' | 'all';

const TABS: { key: Filter; label: string }[] = [
  { key: 'active', label: 'Active' },
  { key: 'expired', label: 'Expired' },
  { key: 'all', label: 'All' },
];

export function CodesBrowser({ codes }: { codes: Code[] }) {
  const counts = useMemo(
    () => ({
      active: codes.filter((c) => c.status === 'active').length,
      expired: codes.filter((c) => c.status === 'expired').length,
      all: codes.length,
    }),
    [codes],
  );
  const activeCodes = useMemo(() => codes.filter((c) => c.status === 'active').map((c) => c.code), [codes]);

  const [filter, setFilter] = useState<Filter>(counts.active > 0 ? 'active' : 'all');
  const [search, setSearch] = useState('');

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return codes.filter((c) => {
      if (filter !== 'all' && c.status !== filter) return false;
      return q === '' || c.code.toLowerCase().includes(q) || c.reward.toLowerCase().includes(q);
    });
  }, [codes, filter, search]);

  const searching = search.trim() !== '';

  return (
    <section aria-labelledby="codes-heading" className="mt-8">
      <h2 id="codes-heading" className="sr-only">Code list</h2>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div role="tablist" aria-label="Filter codes by status" className="inline-flex self-start rounded-xl border border-border bg-surface p-1">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={filter === tab.key}
              onClick={() => setFilter(tab.key)}
              className={cn(
                'rounded-lg px-4 py-1.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
                filter === tab.key ? 'bg-primary text-white' : 'text-muted hover:text-foreground',
              )}
            >
              {tab.label}
              <span className={cn('ml-1.5 text-xs', filter === tab.key ? 'text-white/80' : 'text-muted')}>
                {counts[tab.key]}
              </span>
            </button>
          ))}
        </div>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search codes or rewards"
          className="w-full md:w-72"
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted" aria-live="polite">
          Showing {visible.length} {visible.length === 1 ? 'code' : 'codes'}
        </p>
        <CopyAllButton codes={activeCodes} />
      </div>

      <div role="tabpanel" className="mt-4">
        {visible.length === 0 ? (
          <EmptyState
            title="No codes found"
            description={
              searching
                ? 'Nothing matches your search. Try a shorter word or clear the search.'
                : codes.length === 0
                  ? 'There are no codes listed right now. Check back soon.'
                  : 'There are no codes in this tab right now.'
            }
            action={
              searching ? (
                <Button type="button" variant="secondary" onClick={() => setSearch('')}>Clear search</Button>
              ) : filter !== 'all' && codes.length > 0 ? (
                <Button type="button" variant="secondary" onClick={() => setFilter('all')}>Show all codes</Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 md:gap-4">
            {visible.map((code) => (
              <CodeCard key={code.code} code={code} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
