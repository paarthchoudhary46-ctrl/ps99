'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowLeftRight, Check, Save, Trash2 } from 'lucide-react';
import type { Item, VariantKey } from '@/lib/types';
import { getAllItems } from '@/lib/data';
import { availableVariants, clamp, cn, itemValue } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { Modal } from '@/components/ui/Modal';
import { ValueText } from '@/components/ui/ValueText';
import { ItemPicker } from './ItemPicker';
import { RecentTrades } from './RecentTrades';
import { TradePanel } from './TradePanel';
import { VERDICT_META, VerdictMeter, getVerdict, verdictSummary } from './VerdictMeter';
import {
  MAX_QTY,
  MAX_RECENT,
  cloneLines,
  defaultVariant,
  isSavedTrade,
  newLineId,
  parseLines,
  serializeLines,
  sideTotal,
  type SavedTrade,
  type Side,
  type TradeLineData,
} from './types';

const STORAGE_KEY = 'ps99-values:recent-trades';

function loadRecent(): SavedTrade[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data) ? data.filter(isSavedTrade).slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

function persistRecent(trades: SavedTrade[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trades));
  } catch {
    // Storage may be unavailable (private mode or quota); the list still works for this session.
  }
}

export function TradeCalculator() {
  const searchParams = useSearchParams();
  const items = useMemo(() => getAllItems(), []);
  const itemsBySlug = useMemo(() => new Map(items.map((item) => [item.slug, item] as const)), [items]);
  const pickable = useMemo(
    () =>
      items
        .filter((item) => availableVariants(item).length > 0)
        .sort((a, b) => (itemValue(b, defaultVariant(b)) ?? 0) - (itemValue(a, defaultVariant(a)) ?? 0)),
    [items],
  );

  const [give, setGive] = useState<TradeLineData[]>(() => parseLines(searchParams.get('give'), itemsBySlug));
  const [get, setGet] = useState<TradeLineData[]>(() => parseLines(searchParams.get('get'), itemsBySlug));
  const [pickerSide, setPickerSide] = useState<Side | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [recent, setRecent] = useState<SavedTrade[]>([]);
  const [saved, setSaved] = useState(false);
  const [origin, setOrigin] = useState('');
  const topRef = useRef<HTMLDivElement>(null);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setRecent(loadRecent());
    setOrigin(window.location.origin);
    return () => {
      if (savedTimer.current) clearTimeout(savedTimer.current);
    };
  }, []);

  const query = useMemo(() => {
    const parts: string[] = [];
    if (give.length > 0) parts.push(`give=${serializeLines(give)}`);
    if (get.length > 0) parts.push(`get=${serializeLines(get)}`);
    return parts.join('&');
  }, [give, get]);

  useEffect(() => {
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
  }, [query]);

  const updateSide = useCallback((side: Side, fn: (lines: TradeLineData[]) => TradeLineData[]) => {
    (side === 'give' ? setGive : setGet)(fn);
  }, []);

  const addItem = useCallback(
    (side: Side, item: Item) => {
      const variant = defaultVariant(item);
      updateSide(side, (lines) => {
        const existing = lines.find((l) => l.kind === 'item' && l.slug === item.slug && l.variant === variant);
        if (existing) {
          return lines.map<TradeLineData>((l) =>
            l.id === existing.id && l.kind === 'item' ? { ...l, qty: clamp(l.qty + 1, 1, MAX_QTY) } : l,
          );
        }
        return [...lines, { id: newLineId(), kind: 'item', slug: item.slug, variant, qty: 1 }];
      });
    },
    [updateSide],
  );

  const addGems = useCallback(
    (side: Side, amount: number) => {
      updateSide(side, (lines) => {
        const existing = lines.find((l) => l.kind === 'gems');
        if (existing) {
          return lines.map<TradeLineData>((l) =>
            l.id === existing.id && l.kind === 'gems' ? { ...l, amount: l.amount + amount } : l,
          );
        }
        return [...lines, { id: newLineId(), kind: 'gems', amount }];
      });
    },
    [updateSide],
  );

  const changeVariant = useCallback(
    (side: Side, id: string, variant: VariantKey) => {
      updateSide(side, (lines) =>
        lines.map<TradeLineData>((l) => (l.id === id && l.kind === 'item' ? { ...l, variant } : l)),
      );
    },
    [updateSide],
  );

  const changeQty = useCallback(
    (side: Side, id: string, qty: number) => {
      updateSide(side, (lines) =>
        lines.map<TradeLineData>((l) =>
          l.id === id && l.kind === 'item' ? { ...l, qty: clamp(qty, 1, MAX_QTY) } : l,
        ),
      );
    },
    [updateSide],
  );

  const removeLine = useCallback(
    (side: Side, id: string) => {
      updateSide(side, (lines) => lines.filter((l) => l.id !== id));
    },
    [updateSide],
  );

  function handlePick(item: Item, keepOpen: boolean) {
    if (!pickerSide) return;
    addItem(pickerSide, item);
    if (!keepOpen) setPickerSide(null);
  }

  function swapSides() {
    setGive(get);
    setGet(give);
  }

  function clearAll() {
    setGive([]);
    setGet([]);
    setConfirmClear(false);
  }

  function saveTrade() {
    if (give.length === 0 && get.length === 0) return;
    const key = `${serializeLines(give)}|${serializeLines(get)}`;
    const trade: SavedTrade = {
      id: newLineId(),
      savedAt: new Date().toISOString(),
      give: cloneLines(give),
      get: cloneLines(get),
    };
    const rest = recent.filter((t) => `${serializeLines(t.give)}|${serializeLines(t.get)}` !== key);
    const next = [trade, ...rest].slice(0, MAX_RECENT);
    setRecent(next);
    persistRecent(next);
    setSaved(true);
    if (savedTimer.current) clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), 1800);
  }

  function deleteTrade(id: string) {
    const next = recent.filter((t) => t.id !== id);
    setRecent(next);
    persistRecent(next);
  }

  function restoreTrade(trade: SavedTrade) {
    setGive(cloneLines(trade.give));
    setGet(cloneLines(trade.get));
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const giveTotal = sideTotal(give, itemsBySlug);
  const getTotal = sideTotal(get, itemsBySlug);
  const result = getVerdict(giveTotal, getTotal);
  const meta = VERDICT_META[result.verdict];
  const isEmpty = give.length === 0 && get.length === 0;
  const shareUrl = `${origin}/calculator/${query ? `?${query}` : ''}`;

  return (
    <div ref={topRef} className="scroll-mt-24">
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <TradePanel
          side="give"
          title="You give"
          lines={give}
          itemsBySlug={itemsBySlug}
          total={giveTotal}
          onAddItem={() => setPickerSide('give')}
          onAddGems={(amount) => addGems('give', amount)}
          onVariantChange={(id, v) => changeVariant('give', id, v)}
          onQtyChange={(id, qty) => changeQty('give', id, qty)}
          onRemove={(id) => removeLine('give', id)}
        />
        <TradePanel
          side="get"
          title="You get"
          lines={get}
          itemsBySlug={itemsBySlug}
          total={getTotal}
          onAddItem={() => setPickerSide('get')}
          onAddGems={(amount) => addGems('get', amount)}
          onVariantChange={(id, v) => changeVariant('get', id, v)}
          onQtyChange={(id, qty) => changeQty('get', id, qty)}
          onRemove={(id) => removeLine('get', id)}
        />
      </div>

      <section aria-labelledby="result-heading" className="mt-4 rounded-2xl border border-border bg-surface p-5 sm:mt-6 sm:p-6">
        <h2 id="result-heading" className="sr-only">Trade result</h2>
        <VerdictMeter giveTotal={giveTotal} getTotal={getTotal} />
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-5">
          <Button type="button" variant="secondary" onClick={swapSides} disabled={isEmpty}>
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            Swap sides
          </Button>
          <Button type="button" variant="secondary" onClick={saveTrade} disabled={isEmpty}>
            {saved ? <Check className="h-4 w-4 text-success" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
            {saved ? 'Saved' : 'Save trade'}
          </Button>
          <CopyButton text={shareUrl} label="Copy share link" />
          <Button type="button" variant="ghost" onClick={() => setConfirmClear(true)} disabled={isEmpty} className="sm:ml-auto">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear all
          </Button>
        </div>
        <p className="mt-4 text-xs text-muted">
          Values are community estimates and change often; double-check before trading.
        </p>
      </section>

      <RecentTrades trades={recent} itemsBySlug={itemsBySlug} onRestore={restoreTrade} onDelete={deleteTrade} />

      <div className="sticky bottom-0 z-30 mt-6 pb-[env(safe-area-inset-bottom,0px)] lg:hidden">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface/95 p-3 shadow-xl backdrop-blur">
          <div className="min-w-0">
            <p className={cn('font-display text-base font-semibold', meta.text)}>{meta.label}</p>
            <p className="truncate text-xs text-muted">{verdictSummary(result)}</p>
          </div>
          <div className="shrink-0 text-right text-xs text-muted">
            <p>Give <ValueText value={giveTotal} className="text-foreground" /></p>
            <p>Get <ValueText value={getTotal} className="text-foreground" /></p>
          </div>
        </div>
      </div>

      <ItemPicker
        open={pickerSide !== null}
        title={pickerSide === 'get' ? 'Add item to You get' : 'Add item to You give'}
        items={pickable}
        onPick={handlePick}
        onClose={() => setPickerSide(null)}
      />

      <Modal open={confirmClear} onClose={() => setConfirmClear(false)} title="Clear this trade?">
        <p className="text-sm text-muted">This removes every item and gem amount from both sides. Saved trades are not affected.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => setConfirmClear(false)}>Cancel</Button>
          <Button type="button" variant="danger" onClick={clearAll}>Clear all</Button>
        </div>
      </Modal>
    </div>
  );
}
