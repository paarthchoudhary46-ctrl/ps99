import { useEffect, useState } from 'react';
import { Gem, Minus, Plus, X } from 'lucide-react';
import type { Item, VariantKey } from '@/lib/types';
import { availableVariants, clamp, itemValue } from '@/lib/utils';
import { ItemImage } from '@/components/ui/ItemImage';
import { ValueText } from '@/components/ui/ValueText';
import { VariantSelect } from '@/components/ui/VariantSelect';
import { MAX_QTY, type GemLine, type ItemLine, type TradeLineData } from './types';

interface TradeLineProps {
  line: TradeLineData;
  item: Item | undefined;
  onVariantChange: (v: VariantKey) => void;
  onQtyChange: (qty: number) => void;
  onRemove: () => void;
}

const iconButton =
  'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-muted transition-colors duration-150 hover:bg-surface-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 disabled:cursor-not-allowed disabled:opacity-40';

function RemoveButton({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button type="button" onClick={onRemove} aria-label={label} className={iconButton}>
      <X className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

function GemRow({ line, onRemove }: { line: GemLine; onRemove: () => void }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-3">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
        <Gem className="h-6 w-6" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">Gems</p>
        <p className="text-xs text-muted">Raw gem amount</p>
      </div>
      <ValueText value={line.amount} className="font-display text-base font-semibold" />
      <RemoveButton label="Remove gems" onRemove={onRemove} />
    </li>
  );
}

interface ItemRowProps {
  line: ItemLine;
  item: Item | undefined;
  onVariantChange: (v: VariantKey) => void;
  onQtyChange: (qty: number) => void;
  onRemove: () => void;
}

function ItemRow({ line, item, onVariantChange, onQtyChange, onRemove }: ItemRowProps) {
  const [draft, setDraft] = useState(String(line.qty));
  useEffect(() => {
    setDraft(String(line.qty));
  }, [line.qty]);

  if (!item) {
    return (
      <li className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-border p-3">
        <p className="text-sm text-muted">This item is no longer listed ({line.slug}).</p>
        <RemoveButton label="Remove unavailable item" onRemove={onRemove} />
      </li>
    );
  }

  const unit = itemValue(item, line.variant) ?? 0;

  return (
    <li className="rounded-xl border border-border bg-surface-2 p-3">
      <div className="flex items-start gap-3">
        <ItemImage item={item} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate text-sm font-medium" title={item.name}>{item.name}</p>
            <RemoveButton label={`Remove ${item.name}`} onRemove={onRemove} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <VariantSelect
              value={line.variant}
              onChange={onVariantChange}
              available={availableVariants(item)}
              size="sm"
            />
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                className={iconButton}
                aria-label={`Decrease quantity of ${item.name}`}
                disabled={line.qty <= 1}
                onClick={() => onQtyChange(line.qty - 1)}
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <input
                type="text"
                inputMode="numeric"
                value={draft}
                aria-label={`Quantity of ${item.name}`}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
                  setDraft(digits);
                  if (digits) onQtyChange(clamp(parseInt(digits, 10), 1, MAX_QTY));
                }}
                onBlur={() => setDraft(String(line.qty))}
                className="h-8 w-12 rounded-lg border border-border bg-background text-center text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
              />
              <button
                type="button"
                className={iconButton}
                aria-label={`Increase quantity of ${item.name}`}
                disabled={line.qty >= MAX_QTY}
                onClick={() => onQtyChange(line.qty + 1)}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="ml-auto text-right">
              <ValueText value={unit * line.qty} className="block font-display text-base font-semibold" />
              {line.qty > 1 && (
                <span className="block text-xs text-muted">
                  <ValueText value={unit} /> each
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

export function TradeLine({ line, item, onVariantChange, onQtyChange, onRemove }: TradeLineProps) {
  if (line.kind === 'gems') return <GemRow line={line} onRemove={onRemove} />;
  return (
    <ItemRow line={line} item={item} onVariantChange={onVariantChange} onQtyChange={onQtyChange} onRemove={onRemove} />
  );
}
