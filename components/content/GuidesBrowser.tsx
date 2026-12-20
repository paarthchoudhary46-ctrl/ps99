'use client';

import { useMemo, useState } from 'react';
import { EmptyState } from '@/components/ui/EmptyState';
import type { Guide } from '@/lib/types';
import { FilterChip } from './FilterChip';
import { GuideCard } from './GuideCard';

const ALL = 'all';

export function GuidesBrowser({ guides }: { guides: Guide[] }) {
  const [category, setCategory] = useState<string>(ALL);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const guide of guides) counts.set(guide.category, (counts.get(guide.category) ?? 0) + 1);
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [guides]);

  const filtered = useMemo(
    () => (category === ALL ? guides : guides.filter((guide) => guide.category === category)),
    [guides, category],
  );

  if (guides.length === 0) {
    return <EmptyState title="No guides yet" description="New guides will show up here as soon as they are published." />;
  }

  const [featured, ...rest] = filtered;

  return (
    <div>
      <div role="group" aria-label="Filter guides by category" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        <FilterChip active={category === ALL} onClick={() => setCategory(ALL)} count={guides.length}>
          All guides
        </FilterChip>
        {categories.map(([name, count]) => (
          <FilterChip key={name} active={category === name} onClick={() => setCategory(name)} count={count}>
            {name}
          </FilterChip>
        ))}
      </div>

      <p className="sr-only" aria-live="polite">
        {filtered.length} {filtered.length === 1 ? 'guide' : 'guides'} shown
      </p>

      {featured ? (
        <div className="mt-8 space-y-10">
          <GuideCard guide={featured} variant="featured" />

          {rest.length > 0 && (
            <section aria-labelledby="more-guides-heading">
              <h2 id="more-guides-heading" className="font-display text-xl font-semibold text-foreground">
                {category === ALL ? 'More guides' : `More in ${category}`}
              </h2>
              <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((guide) => (
                  <li key={guide.slug}>
                    <GuideCard guide={guide} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      ) : (
        <div className="mt-8">
          <EmptyState title="No guides in this category" description="Try another category to see more guides." />
        </div>
      )}
    </div>
  );
}
