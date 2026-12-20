import type { ReactNode } from 'react';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import type { Demand, Item, Trend } from '@/lib/types';
import { DEMAND_LABELS } from '@/lib/rarity';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { RarityBadge } from '@/components/ui/RarityBadge';
import { TrendBadge } from '@/components/ui/TrendBadge';

const DEMAND_TONE: Record<Demand, 'neutral' | 'accent' | 'success' | 'primary'> = {
  low: 'neutral',
  medium: 'accent',
  high: 'success',
  'very-high': 'primary',
};

const TREND_META: Record<Trend, { label: string; Icon: typeof Minus; className: string }> = {
  rising: { label: 'Rising', Icon: TrendingUp, className: 'text-success' },
  stable: { label: 'Stable', Icon: Minus, className: 'text-muted' },
  falling: { label: 'Falling', Icon: TrendingDown, className: 'text-danger' },
};

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-right text-sm font-medium">{children}</dd>
    </div>
  );
}

export function ItemStatsPanel({ item }: { item: Item }) {
  const trend = TREND_META[item.trend];
  const TrendIcon = trend.Icon;

  return (
    <section aria-labelledby="stats-heading" className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 id="stats-heading" className="font-display text-lg font-semibold">Item stats</h2>
      <dl className="mt-2 divide-y divide-border">
        <Row label="Demand">
          <Badge tone={DEMAND_TONE[item.demand]}>{DEMAND_LABELS[item.demand]}</Badge>
        </Row>
        <Row label="Trend">
          <span className={cn('inline-flex items-center gap-1.5', trend.className)}>
            <TrendIcon className="h-4 w-4" aria-hidden="true" />
            {trend.label}
          </span>
        </Row>
        <Row label="7 day change">
          <TrendBadge change={item.change7d} />
        </Row>
        <Row label="30 day change">
          <TrendBadge change={item.change30d} />
        </Row>
        <Row label="Rarity">
          <RarityBadge rarity={item.rarity} />
        </Row>
        <Row label="Release date">{item.releasedAt ? formatDate(item.releasedAt) : 'Unknown'}</Row>
        <Row label="Obtained from">{item.obtainedFrom ?? 'Unknown'}</Row>
      </dl>
      {item.description && (
        <div className="mt-4 border-t border-border pt-4">
          <h3 className="text-sm font-medium">About</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.description}</p>
        </div>
      )}
    </section>
  );
}
