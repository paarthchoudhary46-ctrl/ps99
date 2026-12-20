'use client';

import { useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { HistoryPoint, Item, VariantKey } from '@/lib/types';
import { VARIANT_LABELS } from '@/lib/types';
import { formatDate, formatFull, formatValue } from '@/lib/format';
import { availableVariants, cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { TrendBadge } from '@/components/ui/TrendBadge';
import { ValueText } from '@/components/ui/ValueText';
import { VariantSelect } from '@/components/ui/VariantSelect';

type RangeKey = '7D' | '30D' | '90D';

const RANGES: { key: RangeKey; days: number }[] = [
  { key: '7D', days: 7 },
  { key: '30D', days: 30 },
  { key: '90D', days: 90 },
];

const DAY_MS = 86_400_000;

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

interface TooltipEntry {
  payload: HistoryPoint;
}

function ChartTooltip({ active, payload }: { active?: boolean; payload?: TooltipEntry[] }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-xl border border-border bg-surface-2 px-3 py-2 shadow-lg">
      <p className="text-xs text-muted">{formatDate(point.date)}</p>
      <p className="mt-0.5 font-display text-sm font-semibold text-foreground">
        {formatValue(point.value)}
        <span className="ml-1.5 text-xs font-normal text-muted">{formatFull(point.value)} gems</span>
      </p>
    </div>
  );
}

interface ValueHistoryChartProps {
  item: Item;
  variant: VariantKey;
  onVariantChange: (v: VariantKey) => void;
}

export function ValueHistoryChart({ item, variant, onVariantChange }: ValueHistoryChartProps) {
  const [range, setRange] = useState<RangeKey>('30D');
  const available = useMemo(() => availableVariants(item), [item]);
  const history = useMemo(() => item.history?.[variant] ?? [], [item, variant]);

  const points = useMemo(() => {
    if (history.length === 0) return [];
    const days = RANGES.find((r) => r.key === range)?.days ?? 30;
    const latest = new Date(history[history.length - 1].date).getTime();
    return history.filter((p) => new Date(p.date).getTime() >= latest - days * DAY_MS);
  }, [history, range]);

  const summary = useMemo(() => {
    if (points.length < 2) return null;
    const values = points.map((p) => p.value);
    const first = values[0];
    const last = values[values.length - 1];
    return {
      min: Math.min(...values),
      max: Math.max(...values),
      avg: Math.round(values.reduce((sum, v) => sum + v, 0) / values.length),
      change: first > 0 ? last / first - 1 : 0,
    };
  }, [points]);

  const hasChart = points.length >= 2 && summary !== null;

  return (
    <section aria-labelledby="history-heading" className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="history-heading" className="font-display text-lg font-semibold">Value history</h2>
          <p className="text-sm text-muted">{VARIANT_LABELS[variant]}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <VariantSelect value={variant} onChange={onVariantChange} available={available} size="sm" />
          <div role="tablist" aria-label="History range" className="inline-flex rounded-xl border border-border bg-surface-2 p-1">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                role="tab"
                aria-selected={range === r.key}
                onClick={() => setRange(r.key)}
                className={cn(
                  'rounded-lg px-3 py-1 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
                  range === r.key ? 'bg-primary text-white' : 'text-muted hover:text-foreground',
                )}
              >
                {r.key}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5">
        {hasChart ? (
          <div
            role="img"
            aria-label={`${item.name} ${VARIANT_LABELS[variant]} value history for the last ${range}`}
            className="h-72 w-full"
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="history-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7C5CFF" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#7C5CFF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#262B3B" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={shortDate}
                  stroke="#8B92A8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={32}
                />
                <YAxis
                  tickFormatter={(v: number) => formatValue(v)}
                  stroke="#8B92A8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  domain={['auto', 'auto']}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#7C5CFF', strokeOpacity: 0.4 }} />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#7C5CFF"
                  strokeWidth={2}
                  fill="url(#history-fill)"
                  activeDot={{ r: 4, fill: '#7C5CFF', stroke: '#0B0D14', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState
            title="No history yet"
            description={
              history.length >= 2
                ? 'Not enough data in this range. Try a longer one.'
                : `Value history for ${VARIANT_LABELS[variant]} ${item.name} will appear here once it is tracked.`
            }
          />
        )}
      </div>

      {summary && (
        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Lowest', value: summary.min },
            { label: 'Average', value: summary.avg },
            { label: 'Highest', value: summary.max },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border border-border bg-surface-2 px-3 py-2.5">
              <dt className="text-xs text-muted">{s.label}</dt>
              <dd className="font-display text-base font-semibold">
                <ValueText value={s.value} />
              </dd>
            </div>
          ))}
          <div className="rounded-xl border border-border bg-surface-2 px-3 py-2.5">
            <dt className="text-xs text-muted">Change in range</dt>
            <dd className="mt-0.5">
              <TrendBadge change={summary.change} />
            </dd>
          </div>
        </dl>
      )}

      {item.isSample && (
        <p className="mt-4 flex items-center gap-2 text-xs text-muted">
          <Badge tone="warning">Sample history</Badge>
          Placeholder data for demonstration, not real market history.
        </p>
      )}
    </section>
  );
}
