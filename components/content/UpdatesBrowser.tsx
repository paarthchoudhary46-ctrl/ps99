'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import type { UpdatePost } from '@/lib/types';
import { compareNewest, monthKey, monthLabel } from './dates';
import { FilterChip } from './FilterChip';
import { UpdateCard } from './UpdateCard';

type SourceFilter = 'all' | UpdatePost['source'];

const SOURCE_OPTIONS: { value: SourceFilter; label: string }[] = [
  { value: 'all', label: 'All sources' },
  { value: 'official', label: 'Official' },
  { value: 'community', label: 'Community' },
];

interface MonthGroup {
  key: string;
  label: string;
  items: UpdatePost[];
}

export function UpdatesBrowser({ updates }: { updates: UpdatePost[] }) {
  const [source, setSource] = useState<SourceFilter>('all');
  const [tag, setTag] = useState<string>('all');

  const sorted = useMemo(() => [...updates].sort(compareNewest), [updates]);

  // Every chip shows how many posts it would give with the other filter already applied.
  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const update of updates) for (const t of update.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name]) => name);
  }, [updates]);

  const inSource = useMemo(
    () => (source === 'all' ? sorted : sorted.filter((update) => update.source === source)),
    [sorted, source],
  );
  const inTag = useMemo(
    () => (tag === 'all' ? sorted : sorted.filter((update) => update.tags.includes(tag))),
    [sorted, tag],
  );
  const filtered = useMemo(
    () => (tag === 'all' ? inSource : inSource.filter((update) => update.tags.includes(tag))),
    [inSource, tag],
  );

  const groups = useMemo(() => {
    const result: MonthGroup[] = [];
    for (const update of filtered) {
      const key = monthKey(update.publishedAt);
      const last = result[result.length - 1];
      if (last && last.key === key) last.items.push(update);
      else result.push({ key, label: monthLabel(key), items: [update] });
    }
    return result;
  }, [filtered]);

  const tagCount = (name: string) => inSource.filter((update) => update.tags.includes(name)).length;
  const sourceCount = (value: SourceFilter) =>
    value === 'all' ? inTag.length : inTag.filter((update) => update.source === value).length;

  const filtersActive = source !== 'all' || tag !== 'all';
  const reset = () => {
    setSource('all');
    setTag('all');
  };

  if (updates.length === 0) {
    return <EmptyState title="No updates yet" description="Game updates will appear here once they are added." />;
  }

  return (
    <div>
      <div className="space-y-4">
        <div>
          <p id="source-filter-label" className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
            Source
          </p>
          <div role="group" aria-labelledby="source-filter-label" className="flex flex-wrap gap-2">
            {SOURCE_OPTIONS.map((option) => (
              <FilterChip
                key={option.value}
                active={source === option.value}
                onClick={() => setSource(option.value)}
                count={sourceCount(option.value)}
              >
                {option.label}
              </FilterChip>
            ))}
          </div>
        </div>

        {allTags.length > 0 && (
          <div>
            <p id="tag-filter-label" className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
              Tags
            </p>
            <div
              role="group"
              aria-labelledby="tag-filter-label"
              className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
            >
              <FilterChip active={tag === 'all'} onClick={() => setTag('all')}>
                All tags
              </FilterChip>
              {allTags.map((name) => (
                <FilterChip key={name} active={tag === name} onClick={() => setTag(name)} count={tagCount(name)}>
                  #{name}
                </FilterChip>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 flex items-center justify-between gap-4 text-sm text-muted">
        <p aria-live="polite">
          Showing {filtered.length} of {updates.length} {updates.length === 1 ? 'update' : 'updates'}
        </p>
        {filtersActive && (
          <Button type="button" variant="ghost" size="sm" onClick={reset}>
            Clear filters
          </Button>
        )}
      </div>

      {groups.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No updates match these filters"
            description="Try a different tag or source."
            action={
              <Button type="button" variant="secondary" onClick={reset}>
                Clear filters
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mt-8 space-y-12">
          {groups.map((group) => (
            <section key={group.key} aria-labelledby={`month-${group.key}`}>
              <div className="flex items-center gap-4">
                <h2 id={`month-${group.key}`} className="font-display text-xl font-semibold text-foreground">
                  {group.label}
                </h2>
                <span className="text-sm text-muted">
                  {group.items.length} {group.items.length === 1 ? 'update' : 'updates'}
                </span>
                <div aria-hidden="true" className="h-px flex-1 bg-border" />
              </div>

              <ol className="relative mt-6 space-y-4 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-px before:bg-border before:content-['']">
                {group.items.map((update) => (
                  <li key={update.slug} className="relative pl-7 sm:pl-9">
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-8 h-[11px] w-[11px] rounded-full border-2 border-primary bg-background"
                    />
                    <UpdateCard update={update} onTagClick={setTag} activeTag={tag} />
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
