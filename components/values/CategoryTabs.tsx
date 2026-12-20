'use client';

import { useEffect, useRef } from 'react';
import type { Category } from '@/lib/types';
import { CATEGORIES, CATEGORY_LABELS } from '@/lib/types';
import { cn } from '@/lib/utils';

interface CategoryTabsProps {
  value: Category | 'all';
  onChange: (value: Category | 'all') => void;
  counts: Record<Category, number>;
  total: number;
}

export function CategoryTabs({ value, onChange, counts, total }: CategoryTabsProps) {
  const activeRef = useRef<HTMLButtonElement | null>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    activeRef.current?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [value]);

  const tabs: { key: Category | 'all'; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: total },
    ...CATEGORIES.filter((c) => counts[c] > 0 || c === value).map((c) => ({
      key: c,
      label: CATEGORY_LABELS[c],
      count: counts[c],
    })),
  ];

  return (
    <div
      role="group"
      aria-label="Filter by category"
      className="flex gap-2 overflow-x-auto pb-1 pr-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-md:[mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)] md:flex-wrap md:overflow-visible md:pr-0"
    >
      {tabs.map((t) => {
        const active = t.key === value;
        return (
          <button
            key={t.key}
            ref={active ? activeRef : undefined}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(t.key)}
            className={cn(
              'inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
              active
                ? 'border-primary bg-primary text-white'
                : 'border-border bg-surface text-muted hover:border-primary/40 hover:text-foreground',
            )}
          >
            {t.label}
            <span className={cn('text-xs tabular-nums', active ? 'text-white/80' : 'text-muted')}>
              {t.count.toLocaleString('en-US')}
            </span>
          </button>
        );
      })}
    </div>
  );
}
