'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { ValueText } from '@/components/ui/ValueText';
import { evaluateShorthand } from './shorthand';
import { formatFullSigned } from './tool-utils';
import { formatValue } from '@/lib/format';

const MAX_PLAYERS = 10;

/** Basis points (1/100 of a percent) that add up to exactly 10,000. */
function evenBasisPoints(players: number): number[] {
  const base = Math.floor(10000 / players);
  const extra = 10000 - base * players;
  return Array.from({ length: players }, (_, i) => base + (i < extra ? 1 : 0));
}

const toPercentText = (bp: number): string => String(bp / 100);

/** floor(total * bp / 10000) without losing precision on very large totals. */
function shareOf(total: number, bp: number): number {
  return Math.floor(total / 10000) * bp + Math.floor(((total % 10000) * bp) / 10000);
}

export function TradeSplit() {
  const [totalText, setTotalText] = useState('');
  const [players, setPlayers] = useState(2);
  const [custom, setCustom] = useState(false);
  const [percents, setPercents] = useState<string[]>(() => evenBasisPoints(2).map(toPercentText));

  const totalResult = useMemo(() => evaluateShorthand(totalText), [totalText]);
  const total = totalResult.ok ? Math.round(totalResult.value) : null;
  const totalError =
    totalText.trim() === '' ? undefined : !totalResult.ok ? totalResult.error : total !== null && total < 1 ? 'The total must be at least 1 gem.' : undefined;

  const bps = useMemo(() => {
    if (!custom) return evenBasisPoints(players);
    return percents.slice(0, players).map((text) => {
      const n = Number(text);
      return text.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 100) : null;
    });
  }, [custom, players, percents]);

  const hasInvalidPercent = bps.some((bp) => bp === null);
  const bpSum = bps.reduce<number>((sum, bp) => sum + (bp ?? 0), 0);
  const percentOk = !custom || (!hasInvalidPercent && bpSum === 10000);

  const split = useMemo(() => {
    if (total === null || total < 1 || !percentOk) return null;
    const shares = custom
      ? bps.map((bp) => shareOf(total, bp ?? 0))
      : bps.map(() => Math.floor(total / players));
    return { shares, remainder: total - shares.reduce((a, b) => a + b, 0) };
  }, [total, percentOk, custom, bps, players]);

  function changePlayers(next: number) {
    setPlayers(next);
    if (custom) setPercents(evenBasisPoints(next).map(toPercentText));
  }

  function toggleCustom(on: boolean) {
    setCustom(on);
    if (on) setPercents(evenBasisPoints(players).map(toPercentText));
  }

  const summary = split
    ? [
        ...split.shares.map((s, i) => `Player ${i + 1}: ${formatValue(s)} (${formatFullSigned(s)} gems)`),
        `Remainder: ${formatFullSigned(split.remainder)} gems`,
      ].join('\n')
    : '';

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
      <section aria-labelledby="split-inputs" className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <h2 id="split-inputs" className="mb-4 font-display text-lg font-semibold">Split details</h2>
        <div className="space-y-4">
          <Input
            label="Total value"
            value={totalText}
            onChange={(e) => setTotalText(e.target.value)}
            placeholder="e.g. 4.5b"
            autoComplete="off"
            spellCheck={false}
            error={totalError}
          />
          <Select label="Players" value={String(players)} onChange={(e) => changePlayers(Number(e.target.value))}>
            {Array.from({ length: MAX_PLAYERS - 1 }, (_, i) => i + 2).map((n) => (
              <option key={n} value={n}>{n} players</option>
            ))}
          </Select>

          <label className="flex cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={custom}
              onChange={(e) => toggleCustom(e.target.checked)}
              className="h-4 w-4 rounded border-border bg-surface-2 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            />
            Use custom percentage shares
          </label>

          {custom && (
            <div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {Array.from({ length: players }, (_, i) => (
                  <Input
                    key={i}
                    label={`Player ${i + 1} %`}
                    inputMode="decimal"
                    value={percents[i] ?? ''}
                    onChange={(e) =>
                      setPercents((prev) => prev.map((p, idx) => (idx === i ? e.target.value.replace(/[^\d.]/g, '').slice(0, 6) : p)))
                    }
                  />
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className={percentOk ? 'text-sm text-success' : 'text-sm text-warning'} aria-live="polite">
                  {hasInvalidPercent
                    ? 'Enter a percentage between 0 and 100 for every player.'
                    : percentOk
                      ? 'Shares add up to 100%.'
                      : `Shares add up to ${bpSum / 100}%. They need to add up to 100%.`}
                </p>
                <Button type="button" variant="ghost" size="sm" onClick={() => setPercents(evenBasisPoints(players).map(toPercentText))}>
                  Distribute evenly
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="split-result" className="rounded-2xl border border-border bg-surface p-5 sm:p-6" aria-live="polite">
        <h2 id="split-result" className="mb-4 font-display text-lg font-semibold">Each share</h2>
        {split && total !== null ? (
          <>
            <ul className="divide-y divide-border">
              {split.shares.map((share, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-3">
                  <span className="text-sm">
                    Player {i + 1}
                    <span className="ml-2 text-xs text-muted">{(bps[i] ?? 0) / 100}%</span>
                  </span>
                  <ValueText value={share} className="font-display text-lg font-semibold" />
                </li>
              ))}
            </ul>
            <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-4 py-3">
              <span className="text-sm text-muted">Remainder (cannot be split evenly)</span>
              <span className="font-display text-base font-semibold" title={`${formatFullSigned(split.remainder)} gems`}>
                {formatFullSigned(split.remainder)} gems
              </span>
            </div>
            <p className="mt-3 text-xs text-muted">
              Shares are rounded down to whole gems. The remainder can go to whoever you agree on.
            </p>
            <div className="mt-4">
              <CopyButton text={summary} label="Copy split" />
            </div>
          </>
        ) : (
          <EmptyState
            title="Enter a total to split"
            description={
              custom && !percentOk
                ? 'Fix the percentages on the left so they add up to 100%.'
                : 'Type a total such as 4.5b, choose the number of players, and each share appears here.'
            }
          />
        )}
      </section>
    </div>
  );
}
