import { useState, type FormEvent } from 'react';
import { ArrowDownLeft, ArrowUpRight, Plus } from 'lucide-react';
import type { Item, VariantKey } from '@/lib/types';
import { parseValue } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ValueText } from '@/components/ui/ValueText';
import { TradeLine } from './TradeLine';
import type { Side, TradeLineData } from './types';

interface TradePanelProps {
  side: Side;
  title: string;
  lines: TradeLineData[];
  itemsBySlug: Map<string, Item>;
  total: number;
  onAddItem: () => void;
  onAddGems: (amount: number) => void;
  onVariantChange: (id: string, v: VariantKey) => void;
  onQtyChange: (id: string, qty: number) => void;
  onRemove: (id: string) => void;
}

export function TradePanel({
  side,
  title,
  lines,
  itemsBySlug,
  total,
  onAddItem,
  onAddGems,
  onVariantChange,
  onQtyChange,
  onRemove,
}: TradePanelProps) {
  const [gems, setGems] = useState('');
  const [error, setError] = useState('');
  const Icon = side === 'give' ? ArrowUpRight : ArrowDownLeft;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const amount = parseValue(gems);
    if (amount === null || Math.round(amount) < 1) {
      setError('Enter an amount like 1.5b, 450m or 12k.');
      return;
    }
    onAddGems(Math.round(amount));
    setGems('');
    setError('');
  }

  return (
    <section aria-labelledby={`panel-${side}`} className="flex flex-col rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              'flex h-10 w-10 items-center justify-center rounded-xl',
              side === 'give' ? 'bg-warning/15 text-warning' : 'bg-success/15 text-success',
            )}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id={`panel-${side}`} className="font-display text-lg font-semibold">{title}</h2>
            <p className="text-xs text-muted">{lines.length === 1 ? '1 line' : `${lines.length} lines`}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted">Total</p>
          <ValueText value={total} className="font-display text-2xl font-bold" />
        </div>
      </div>

      <div className="mt-4 flex-1">
        {lines.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
            <p className="text-sm font-medium">No items yet</p>
            <p className="mt-1 text-xs text-muted">Add an item or a gem amount to start.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {lines.map((line) => (
              <TradeLine
                key={line.id}
                line={line}
                item={line.kind === 'item' ? itemsBySlug.get(line.slug) : undefined}
                onVariantChange={(v) => onVariantChange(line.id, v)}
                onQtyChange={(qty) => onQtyChange(line.id, qty)}
                onRemove={() => onRemove(line.id)}
              />
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 space-y-3 border-t border-border pt-4">
        <Button type="button" variant="primary" onClick={onAddItem} className="w-full">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add item
        </Button>
        <form onSubmit={handleSubmit} className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <Input
              value={gems}
              onChange={(e) => {
                setGems(e.target.value);
                if (error) setError('');
              }}
              placeholder="Add gems, e.g. 1.5b"
              aria-label={`Gem amount for ${title}`}
              autoComplete="off"
              error={error || undefined}
            />
          </div>
          <Button type="submit" variant="secondary">Add gems</Button>
        </form>
      </div>
    </section>
  );
}
