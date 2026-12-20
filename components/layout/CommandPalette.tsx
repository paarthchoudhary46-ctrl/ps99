'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Clock,
  Compass,
  CornerDownLeft,
  Gift,
  Newspaper,
  Play,
  Search,
  TrendingUp,
  Wrench,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { ItemImage } from '@/components/ui/ItemImage';
import { getTopItems, queryItems } from '@/lib/data';
import { formatChange, formatValue } from '@/lib/format';
import { RARITY_STYLES } from '@/lib/rarity';
import { NAV_LINKS, SITE_NAME } from '@/lib/site';
import { CATEGORY_LABELS } from '@/lib/types';
import type { Item } from '@/lib/types';
import { availableVariants, cn, itemValue } from '@/lib/utils';

const OPEN_EVENT = 'ps99:open-command-palette';
const RECENT_KEY = 'ps99-values:recent-searches';
const MAX_RECENT = 5;
const ITEM_LIMIT = 8;
const TOP_LIMIT = 4;

const PAGE_ICONS: Record<string, LucideIcon> = {
  '/': Compass,
  '/values': TrendingUp,
  '/calculator': Calculator,
  '/codes': Gift,
  '/guides': BookOpen,
  '/youtube': Play,
  '/updates': Newspaper,
  '/tools': Wrench,
};

interface ItemEntry {
  kind: 'item';
  key: string;
  href: string;
  item: Item;
}
interface PageEntry {
  kind: 'page';
  key: string;
  href: string;
  label: string;
}
interface RecentEntry {
  kind: 'recent';
  key: string;
  term: string;
}
type Entry = ItemEntry | PageEntry | RecentEntry;

interface Section {
  id: string;
  heading: string;
  entries: Entry[];
}

interface BuiltResults {
  sections: Section[];
  itemTotal: number;
}

const EMPTY_RESULTS: BuiltResults = { sections: [], itemTotal: 0 };

const toItemEntry = (item: Item): ItemEntry => ({
  kind: 'item',
  key: `item:${item.slug}`,
  href: `/values/${item.slug}/`,
  item,
});
const toPageEntry = (link: { label: string; href: string }): PageEntry => ({
  kind: 'page',
  key: `page:${link.href}`,
  href: link.href,
  label: link.label,
});
const toRecentEntry = (term: string): RecentEntry => ({ kind: 'recent', key: `recent:${term}`, term });

function buildResults(query: string, recent: string[]): BuiltResults {
  if (query === '') {
    const sections: Section[] = [];
    if (recent.length > 0) {
      sections.push({ id: 'recent', heading: 'Recent searches', entries: recent.map(toRecentEntry) });
    }
    const top = getTopItems(TOP_LIMIT);
    if (top.length > 0) {
      sections.push({ id: 'top', heading: 'Top values', entries: top.map(toItemEntry) });
    }
    sections.push({ id: 'pages', heading: 'Go to', entries: NAV_LINKS.map(toPageEntry) });
    return { sections, itemTotal: 0 };
  }

  const { items, total } = queryItems({ search: query, limit: ITEM_LIMIT });
  const lower = query.toLowerCase();
  const pages = NAV_LINKS.filter((link) => link.label.toLowerCase().includes(lower));
  const sections: Section[] = [];
  if (items.length > 0) {
    sections.push({ id: 'items', heading: 'Values', entries: items.map(toItemEntry) });
  }
  if (pages.length > 0) {
    sections.push({ id: 'pages', heading: 'Pages', entries: pages.map(toPageEntry) });
  }
  return { sections, itemTotal: total };
}

function readRecent(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is string => typeof value === 'string').slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

function writeRecent(terms: string[]): void {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(terms));
  } catch {
    // Storage can be blocked (private mode, quota). Recent searches are optional.
  }
}

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function trendClass(change: number): string {
  if (change > 0) return 'text-success';
  if (change < 0) return 'text-danger';
  return 'text-muted';
}

function Highlight({ text, query }: { text: string; query: string }) {
  const index = query === '' ? -1 : text.toLowerCase().indexOf(query.toLowerCase());
  if (index === -1) return <>{text}</>;
  const end = index + query.length;
  return (
    <>
      {text.slice(0, index)}
      <mark className="bg-transparent font-semibold text-accent">{text.slice(index, end)}</mark>
      {text.slice(end)}
    </>
  );
}

function KeyHint({ keys, label }: { keys: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <kbd className="rounded-md border border-border bg-surface-2 px-1.5 py-0.5 font-sans text-[11px] text-foreground/80">
        {keys}
      </kbd>
      {label}
    </span>
  );
}

/**
 * Asks the mounted palette to open. Returns true when a palette handled the request,
 * so callers can fall back to a normal link if none is mounted.
 */
export function openCommandPalette(): boolean {
  if (typeof window === 'undefined') return false;
  return !window.dispatchEvent(new CustomEvent(OPEN_EVENT, { cancelable: true }));
}

interface PaletteTriggerProps {
  className?: string;
  label?: string;
}

/** A search-field-shaped button that opens the palette (used on the 404 and error pages). */
export function PaletteTrigger({ className, label = 'Search pets, eggs, items and pages' }: PaletteTriggerProps) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => {
        if (!openCommandPalette()) router.push('/values/');
      }}
      className={cn(
        'flex h-12 w-full items-center gap-3 rounded-xl border border-border bg-surface px-4 text-left text-sm text-muted transition-colors duration-150 hover:border-primary/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
        className,
      )}
    >
      <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <kbd className="hidden rounded-md border border-border bg-surface-2 px-1.5 py-0.5 font-sans text-[11px] sm:inline-block">
        /
      </kbd>
    </button>
  );
}

export function CommandPalette() {
  const router = useRouter();
  const baseId = useId();
  const listId = `${baseId}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);

  const trimmed = query.trim();

  const { sections, itemTotal } = useMemo(
    () => (open ? buildResults(trimmed, recent) : EMPTY_RESULTS),
    [open, trimmed, recent],
  );
  const { flat, starts } = useMemo(() => {
    const entries: Entry[] = [];
    const startIndexes: number[] = [];
    for (const section of sections) {
      startIndexes.push(entries.length);
      entries.push(...section.entries);
    }
    return { flat: entries, starts: startIndexes };
  }, [sections]);
  const safeIndex = flat.length === 0 ? -1 : Math.min(activeIndex, flat.length - 1);

  const openPalette = useCallback(() => {
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setRecent(readRecent());
    setQuery('');
    setActiveIndex(0);
    setOpen(true);
  }, []);

  const closePalette = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) returnFocusRef.current?.focus();
  }, []);

  // Global shortcuts: Ctrl/Cmd+K toggles, "/" opens when the user is not typing somewhere.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const isToggle =
        (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k';
      if (isToggle) {
        event.preventDefault();
        if (open) closePalette(true);
        else openPalette();
        return;
      }
      const isSlash =
        event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !isEditable(event.target);
      if (isSlash && !open) {
        event.preventDefault();
        openPalette();
      }
    };
    const onOpenRequest = (event: Event) => {
      event.preventDefault();
      if (!open) openPalette();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(OPEN_EVENT, onOpenRequest);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(OPEN_EVENT, onOpenRequest);
    };
  }, [open, openPalette, closePalette]);

  // Lock page scroll while open (and keep the layout from shifting when the scrollbar disappears).
  useEffect(() => {
    if (!open) return;
    const { body, documentElement } = document;
    const previousOverflow = body.style.overflow;
    const previousPadding = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - documentElement.clientWidth;
    body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;
    return () => {
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPadding;
    };
  }, [open]);

  // Focus the input and run the enter transition.
  useEffect(() => {
    if (!open) {
      setShown(false);
      return;
    }
    inputRef.current?.focus();
    void dialogRef.current?.offsetHeight; // flush styles so the transition starts from the hidden state
    setShown(true);
  }, [open]);

  // Keep the highlighted row visible while arrowing through a long list.
  useEffect(() => {
    if (!open || safeIndex < 0) return;
    if (safeIndex === 0 && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
      return;
    }
    document.getElementById(`${baseId}-opt-${safeIndex}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, safeIndex, baseId]);

  const commit = useCallback(
    (entry: ItemEntry | PageEntry) => {
      if (entry.kind === 'item') {
        const name = entry.item.name;
        const next = [name, ...recent.filter((term) => term.toLowerCase() !== name.toLowerCase())].slice(0, MAX_RECENT);
        setRecent(next);
        writeRecent(next);
      }
      closePalette(false);
    },
    [closePalette, recent],
  );

  const clearRecent = () => {
    setRecent([]);
    writeRecent([]);
    setActiveIndex(0);
    inputRef.current?.focus();
  };

  const handleInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (flat.length === 0) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((safeIndex + step + flat.length) % flat.length);
      return;
    }
    if (event.key === 'Enter') {
      const entry = flat[safeIndex];
      if (!entry) return;
      event.preventDefault();
      if (entry.kind === 'recent') {
        setQuery(entry.term);
        setActiveIndex(0);
        return;
      }
      commit(entry);
      router.push(entry.href);
    }
  };

  const handleDialogKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closePalette(true);
      return;
    }
    if (event.key !== 'Tab' || !dialogRef.current) return;
    const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('input, button:not([disabled])')).filter(
      (element) => element.tabIndex >= 0,
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  if (!open) return null;

  const showClear = trimmed === '' && recent.length > 0;
  const hasResults = flat.length > 0;
  const statusText = trimmed
    ? hasResults
      ? `${flat.length} result${flat.length === 1 ? '' : 's'} available`
      : `No results for ${trimmed}`
    : '';

  const renderEntry = (entry: Entry, index: number) => {
    const active = index === safeIndex;
    const id = `${baseId}-opt-${index}`;
    const rowClass = cn(
      'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors duration-100',
      active ? 'bg-surface-2 text-foreground ring-1 ring-inset ring-primary/30' : 'text-foreground/90',
    );
    const hover = () => setActiveIndex(index);

    if (entry.kind === 'item') {
      const { item } = entry;
      const value = itemValue(item, availableVariants(item)[0] ?? 'n');
      return (
        <Link
          key={entry.key}
          id={id}
          role="option"
          aria-selected={active}
          tabIndex={-1}
          href={entry.href}
          onMouseMove={hover}
          onClick={() => commit(entry)}
          className={rowClass}
        >
          <ItemImage item={item} size="sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">
              <Highlight text={item.name} query={trimmed} />
            </span>
            <span className="flex items-center gap-2 text-xs">
              <span className="text-muted">{CATEGORY_LABELS[item.category]}</span>
              <span className={RARITY_STYLES[item.rarity].text}>{RARITY_STYLES[item.rarity].label}</span>
            </span>
          </span>
          <span className="flex shrink-0 items-baseline gap-2">
            <span className="text-sm font-semibold tabular-nums">{value === null ? '-' : formatValue(value)}</span>
            <span className={cn('hidden w-14 text-right text-xs font-medium tabular-nums sm:inline', trendClass(item.change7d))}>
              {formatChange(item.change7d)}
            </span>
          </span>
        </Link>
      );
    }

    if (entry.kind === 'page') {
      const Icon = PAGE_ICONS[entry.href] ?? ArrowRight;
      return (
        <Link
          key={entry.key}
          id={id}
          role="option"
          aria-selected={active}
          tabIndex={-1}
          href={entry.href}
          onMouseMove={hover}
          onClick={() => commit(entry)}
          className={rowClass}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-background/70">
            <Icon className={cn('h-4 w-4', active ? 'text-accent' : 'text-muted')} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1 truncate font-medium">
            <Highlight text={entry.label} query={trimmed} />
          </span>
          {active && <CornerDownLeft className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />}
        </Link>
      );
    }

    return (
      <button
        key={entry.key}
        id={id}
        type="button"
        role="option"
        aria-selected={active}
        tabIndex={-1}
        onMouseMove={hover}
        onClick={() => {
          setQuery(entry.term);
          setActiveIndex(0);
          inputRef.current?.focus();
        }}
        className={rowClass}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-background/70">
          <Clock className="h-4 w-4 text-muted" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1 truncate">{entry.term}</span>
        {active && <CornerDownLeft className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />}
      </button>
    );
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-start justify-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-[12vh]">
      <div
        aria-hidden="true"
        onClick={() => closePalette(true)}
        className={cn(
          'absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-150 motion-reduce:transition-none',
          shown ? 'opacity-100' : 'opacity-0',
        )}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Search ${SITE_NAME}`}
        onKeyDown={handleDialogKeyDown}
        className={cn(
          'relative w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl shadow-black/60 transition duration-150 motion-reduce:transition-none',
          shown ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0',
        )}
      >
        <div className="flex items-center gap-3 border-b border-border px-4 transition-colors duration-150 focus-within:border-primary/50">
          <Search className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={hasResults}
            aria-controls={hasResults ? listId : undefined}
            aria-activedescendant={safeIndex >= 0 ? `${baseId}-opt-${safeIndex}` : undefined}
            aria-autocomplete="list"
            aria-label="Search items and pages"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="go"
            maxLength={80}
            placeholder="Search pets, eggs, items…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            className="h-14 min-w-0 flex-1 bg-transparent text-base text-foreground placeholder:text-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={() => closePalette(true)}
            aria-label="Close search"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors duration-150 hover:bg-surface-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div ref={scrollRef} className="max-h-[min(60vh,26rem)] overflow-y-auto overscroll-contain p-2">
          {hasResults ? (
            <div id={listId} role="listbox" aria-label={trimmed ? 'Search results' : 'Suggestions'}>
              {sections.map((section, sectionIndex) => (
                <div
                  key={section.id}
                  role="group"
                  aria-labelledby={`${baseId}-${section.id}`}
                  className="pb-1"
                >
                  <div id={`${baseId}-${section.id}`} className="px-3 pb-1 pt-2 text-xs font-medium text-muted">
                    {section.heading}
                  </div>
                  {section.entries.map((entry, entryIndex) => renderEntry(entry, starts[sectionIndex] + entryIndex))}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center px-6 py-10 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-2 text-muted">
                <Search className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 font-display text-base font-semibold">No matches for “{trimmed}”</p>
              <p className="mt-1 max-w-xs text-sm text-muted">Check the spelling or try a shorter name.</p>
              <Link
                href="/values/"
                onClick={() => closePalette(false)}
                className="mt-4 rounded text-sm font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
              >
                Browse all values
              </Link>
            </div>
          )}
          {hasResults && itemTotal > ITEM_LIMIT && (
            <p className="px-3 pb-2 pt-1 text-xs text-muted">
              Showing {ITEM_LIMIT} of {itemTotal} matches. Keep typing to narrow it down.
            </p>
          )}
        </div>

        <div
          className={cn(
            'items-center justify-between gap-4 border-t border-border px-4 py-2.5 text-xs text-muted',
            showClear ? 'flex' : 'hidden sm:flex',
          )}
        >
          <div className="hidden items-center gap-4 sm:flex">
            <KeyHint keys="↑↓" label="Navigate" />
            <KeyHint keys="↵" label="Open" />
            <KeyHint keys="Esc" label="Close" />
          </div>
          {showClear && (
            <button
              type="button"
              onClick={clearRecent}
              className="ml-auto rounded px-1 py-0.5 transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            >
              Clear recent
            </button>
          )}
        </div>

        <div role="status" className="sr-only">
          {statusText}
        </div>
      </div>
    </div>,
    document.body,
  );
}
