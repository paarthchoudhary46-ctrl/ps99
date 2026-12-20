import { cn, clamp } from '@/lib/utils';
import { formatChange, formatFull, formatValue } from '@/lib/format';
import type { Verdict } from './types';

export const FAIR_THRESHOLD = 0.05;
export const STRONG_THRESHOLD = 0.15;
const GAUGE_RANGE = 0.3;

export const VERDICT_META: Record<Verdict, { label: string; text: string }> = {
  'big-win': { label: 'Big win', text: 'text-success' },
  win: { label: 'Win', text: 'text-success' },
  fair: { label: 'Fair', text: 'text-accent' },
  loss: { label: 'Loss', text: 'text-danger' },
  'big-loss': { label: 'Big loss', text: 'text-danger' },
  empty: { label: 'No trade yet', text: 'text-muted' },
};

export interface VerdictResult {
  verdict: Verdict;
  diff: number;
  /** Difference as a fraction of what you give. Null when you give nothing. */
  pct: number | null;
}

export function getVerdict(giveTotal: number, getTotal: number): VerdictResult {
  const diff = getTotal - giveTotal;
  if (giveTotal === 0 && getTotal === 0) return { verdict: 'empty', diff: 0, pct: null };
  if (giveTotal === 0) return { verdict: 'big-win', diff, pct: null };
  const pct = diff / giveTotal;
  const size = Math.abs(pct);
  let verdict: Verdict;
  if (size <= FAIR_THRESHOLD) verdict = 'fair';
  else if (pct > 0) verdict = size > STRONG_THRESHOLD ? 'big-win' : 'win';
  else verdict = size > STRONG_THRESHOLD ? 'big-loss' : 'loss';
  return { verdict, diff, pct };
}

export function verdictSummary({ verdict, diff }: VerdictResult): string {
  const amount = formatValue(Math.abs(diff));
  switch (verdict) {
    case 'empty':
      return 'Add items to both sides to compare the trade.';
    case 'fair':
      return diff === 0 ? 'Both sides are worth the same.' : `Close to even, a difference of about ${amount}.`;
    case 'win':
    case 'big-win':
      return `You gain about ${amount} in value.`;
    default:
      return `You lose about ${amount} in value.`;
  }
}

const ZONES: { width: string; className: string }[] = [
  { width: '25%', className: 'bg-danger' },
  { width: '16.667%', className: 'bg-danger/50' },
  { width: '16.667%', className: 'bg-accent/60' },
  { width: '16.667%', className: 'bg-success/50' },
  { width: '25%', className: 'bg-success' },
];

interface VerdictMeterProps {
  giveTotal: number;
  getTotal: number;
}

export function VerdictMeter({ giveTotal, getTotal }: VerdictMeterProps) {
  const result = getVerdict(giveTotal, getTotal);
  const meta = VERDICT_META[result.verdict];
  const summary = verdictSummary(result);
  const markerPct = result.pct === null ? (result.verdict === 'empty' ? 50 : 100) : ((clamp(result.pct, -GAUGE_RANGE, GAUGE_RANGE) + GAUGE_RANGE) / (GAUGE_RANGE * 2)) * 100;
  const sign = result.diff > 0 ? '+' : result.diff < 0 ? '-' : '';

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className="text-sm text-muted">Verdict</p>
          <p className={cn('font-display text-3xl font-bold tracking-tight sm:text-4xl', meta.text)} aria-live="polite">
            {meta.label}
          </p>
        </div>
        <dl className="flex gap-6 text-right">
          <div>
            <dt className="text-sm text-muted">Difference</dt>
            <dd className={cn('font-display text-xl font-semibold', meta.text)} title={`${sign}${formatFull(Math.abs(result.diff))}`}>
              {sign}{formatValue(Math.abs(result.diff))}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Percent</dt>
            <dd className={cn('font-display text-xl font-semibold', meta.text)}>
              {result.pct === null ? '-' : formatChange(result.pct)}
            </dd>
          </div>
        </dl>
      </div>

      <p className="mt-2 text-sm text-foreground/90">{summary}</p>

      <div className="relative mt-5">
        <div
          role="img"
          aria-label={`Trade gauge: ${meta.label}. ${summary}`}
          className="flex h-3 w-full overflow-hidden rounded-full bg-surface-2"
        >
          {ZONES.map((zone) => (
            <div key={zone.className} className={cn('h-full', zone.className)} style={{ width: zone.width }} />
          ))}
        </div>
        <div
          aria-hidden="true"
          className={cn(
            'absolute -top-1.5 h-6 w-1.5 -translate-x-1/2 rounded-full border border-background bg-foreground shadow-md transition-[left,opacity] duration-300 motion-reduce:transition-none',
            result.verdict === 'empty' && 'opacity-30',
          )}
          style={{ left: `${markerPct}%` }}
        />
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted" aria-hidden="true">
        <span>Big loss</span>
        <span>Fair</span>
        <span>Big win</span>
      </div>
    </div>
  );
}
