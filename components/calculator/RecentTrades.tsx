import { RotateCcw, Trash2 } from 'lucide-react';
import type { Item } from '@/lib/types';
import { formatValue, timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { sideTotal, type SavedTrade, type TradeLineData } from './types';
import { VERDICT_META, getVerdict } from './VerdictMeter';

interface RecentTradesProps {
  trades: SavedTrade[];
  itemsBySlug: Map<string, Item>;
  onRestore: (trade: SavedTrade) => void;
  onDelete: (id: string) => void;
}

function describeLine(line: TradeLineData, itemsBySlug: Map<string, Item>): string {
  if (line.kind === 'gems') return `${formatValue(line.amount)} gems`;
  const name = itemsBySlug.get(line.slug)?.name ?? line.slug;
  return line.qty > 1 ? `${line.qty}x ${name}` : name;
}

function describeSide(lines: TradeLineData[], itemsBySlug: Map<string, Item>): string {
  if (lines.length === 0) return 'Nothing';
  const shown = lines.slice(0, 2).map((l) => describeLine(l, itemsBySlug)).join(', ');
  return lines.length > 2 ? `${shown} +${lines.length - 2} more` : shown;
}

export function RecentTrades({ trades, itemsBySlug, onRestore, onDelete }: RecentTradesProps) {
  return (
    <section aria-labelledby="recent-heading" className="mt-10">
      <h2 id="recent-heading" className="font-display text-xl font-semibold">Recent trades</h2>
      <p className="mt-1 text-sm text-muted">Saved in this browser only. The last 10 are kept.</p>

      {trades.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="No saved trades" description="Use Save trade to keep a comparison and restore it later." />
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {trades.map((trade) => {
            const giveTotal = sideTotal(trade.give, itemsBySlug);
            const getTotal = sideTotal(trade.get, itemsBySlug);
            const result = getVerdict(giveTotal, getTotal);
            const meta = VERDICT_META[result.verdict];
            return (
              <li
                key={trade.id}
                className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center"
              >
                <div className="grid min-w-0 flex-1 gap-1 text-sm">
                  <p className="truncate">
                    <span className="text-muted">Give </span>
                    {describeSide(trade.give, itemsBySlug)}
                    <span className="text-muted"> ({formatValue(giveTotal)})</span>
                  </p>
                  <p className="truncate">
                    <span className="text-muted">Get </span>
                    {describeSide(trade.get, itemsBySlug)}
                    <span className="text-muted"> ({formatValue(getTotal)})</span>
                  </p>
                </div>
                <div className="flex items-center gap-3 sm:justify-end">
                  <div className="text-right">
                    <p className={cn('text-sm font-semibold', meta.text)}>{meta.label}</p>
                    <p className="text-xs text-muted">{timeAgo(trade.savedAt)}</p>
                  </div>
                  <Button type="button" variant="secondary" size="sm" onClick={() => onRestore(trade)}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Restore
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(trade.id)}
                    aria-label="Delete saved trade"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
