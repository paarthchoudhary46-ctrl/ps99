'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, ListTree } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { TocHeading } from './headings';

interface TableOfContentsProps {
  headings: TocHeading[];
  className?: string;
}

export function TableOfContents({ headings, className }: TableOfContentsProps) {
  const [activeId, setActiveId] = useState<string>(headings[0]?.id ?? '');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const elements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((element): element is HTMLElement => element !== null);
    if (elements.length === 0) return;

    const visible = new Set<string>();

    const pickActive = () => {
      const firstVisible = elements.find((element) => visible.has(element.id));
      if (firstVisible) {
        setActiveId(firstVisible.id);
        return;
      }
      // No heading is inside the observed band: the active section is the last one we scrolled past.
      let passed: string | null = null;
      for (const element of elements) {
        if (element.getBoundingClientRect().top < 120) passed = element.id;
        else break;
      }
      if (passed) setActiveId(passed);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        pickActive();
      },
      { rootMargin: '-96px 0px -65% 0px', threshold: 0 },
    );
    elements.forEach((element) => observer.observe(element));

    // A short final section may never reach the observed band, so pin the last item at the page bottom.
    const lastId = elements[elements.length - 1].id;
    const onScroll = () => {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8) {
        setActiveId(lastId);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, [headings]);

  if (headings.length === 0) return null;

  return (
    <nav aria-label="Table of contents" className={cn('rounded-2xl border border-border bg-surface', className)}>
      <div className="hidden items-center gap-2 px-4 pb-1 pt-4 text-xs font-semibold uppercase tracking-wider text-muted lg:flex">
        <ListTree className="h-4 w-4 text-primary" aria-hidden="true" />
        On this page
      </div>

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="toc-list"
        className="flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 lg:hidden"
      >
        <span className="flex items-center gap-2">
          <ListTree className="h-4 w-4 text-primary" aria-hidden="true" />
          On this page
          <span className="text-xs font-normal text-muted">({headings.length} sections)</span>
        </span>
        <ChevronDown
          className={cn('h-4 w-4 text-muted transition-transform duration-200', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>

      <ol
        id="toc-list"
        className={cn(
          'space-y-0.5 border-t border-border p-2 lg:block lg:max-h-[calc(100vh-14rem)] lg:overflow-y-auto lg:border-t-0 lg:pt-1',
          open ? 'block' : 'hidden',
        )}
      >
        {headings.map((heading) => {
          const active = heading.id === activeId;
          return (
            <li key={heading.id}>
              <a
                href={`#${heading.id}`}
                aria-current={active ? 'location' : undefined}
                onClick={() => {
                  setActiveId(heading.id);
                  setOpen(false);
                }}
                className={cn(
                  'block rounded-lg border-l-2 py-1.5 pr-3 text-sm leading-5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
                  heading.level === 3 ? 'pl-6 text-[0.8125rem]' : 'pl-3',
                  active
                    ? 'border-primary bg-primary/10 font-medium text-foreground'
                    : 'border-transparent text-muted hover:bg-surface-2 hover:text-foreground',
                )}
              >
                {heading.text}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
