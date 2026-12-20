'use client';

import { useMemo, useState } from 'react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { formatFull } from '@/lib/format';
import { evaluateShorthand } from './shorthand';
import { formatCount } from './tool-utils';

const TARGETS = [0.5, 0.9, 0.99];

/** Chance of at least one success in `attempts` tries, stable for very small p. */
function chanceAtLeastOne(p: number, attempts: number): number {
  if (p >= 1) return 1;
  return -Math.expm1(attempts * Math.log1p(-p));
}

function attemptsFor(p: number, target: number): number {
  if (p >= 1) return 1;
  return Math.max(1, Math.ceil(Math.log1p(-target) / Math.log1p(-p)));
}

function formatPercent(fraction: number): string {
  const pct = fraction * 100;
  if (pct < 0.01) return '<0.01%';
  if (pct > 99.99) return '>99.99%';
  return `${pct.toFixed(pct < 1 ? 3 : 2)}%`;
}

export function OddsCalculator() {
  const [oddsText, setOddsText] = useState('');
  const [attemptsText, setAttemptsText] = useState('');
  const [luckText, setLuckText] = useState('');

  const odds = useMemo(() => evaluateShorthand(oddsText), [oddsText]);
  const luck = useMemo(() => (luckText.trim() === '' ? ({ ok: true, value: 1 } as const) : evaluateShorthand(luckText)), [luckText]);
  const attempts = useMemo(() => (attemptsText.trim() === '' ? null : evaluateShorthand(attemptsText)), [attemptsText]);

  const n = odds.ok && odds.value >= 1 ? odds.value : null;
  const luckValue = luck.ok && luck.value > 0 ? luck.value : null;
  const attemptCount = attempts && attempts.ok && attempts.value >= 1 ? Math.floor(attempts.value) : null;

  const oddsError = oddsText.trim() === '' ? undefined : !odds.ok ? odds.error : n === null ? 'Odds must be 1 in 1 or rarer.' : undefined;
  const luckError = luckText.trim() === '' ? undefined : !luck.ok ? luck.error : luckValue === null ? 'Luck must be above 0.' : undefined;
  const attemptsError = !attempts ? undefined : !attempts.ok ? attempts.error : attemptCount === null ? 'Enter 1 or more attempts.' : undefined;

  const result = useMemo(() => {
    if (n === null || luckValue === null) return null;
    const p = Math.min(1, luckValue / n);
    return {
      p,
      expected: 1 / p,
      chance: attemptCount !== null ? chanceAtLeastOne(p, attemptCount) : null,
      milestones: TARGETS.map((target) => ({ target, attempts: attemptsFor(p, target) })),
    };
  }, [n, luckValue, attemptCount]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-start">
      <div className="space-y-6">
        <section aria-labelledby="odds-inputs" className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h2 id="odds-inputs" className="mb-4 font-display text-lg font-semibold">Your odds</h2>
          <div className="space-y-4">
            <Input
              label="Odds: 1 in"
              value={oddsText}
              onChange={(e) => setOddsText(e.target.value)}
              placeholder="e.g. 100k"
              autoComplete="off"
              spellCheck={false}
              error={oddsError}
            />
            <Input
              label="Attempts (optional)"
              value={attemptsText}
              onChange={(e) => setAttemptsText(e.target.value)}
              placeholder="e.g. 250k"
              autoComplete="off"
              spellCheck={false}
              error={attemptsError}
            />
            <Input
              label="Luck multiplier (optional)"
              value={luckText}
              onChange={(e) => setLuckText(e.target.value)}
              placeholder="1"
              inputMode="decimal"
              autoComplete="off"
              error={luckError}
            />
          </div>
          <p className="mt-4 text-xs text-muted">You can use shorthand: 100k is 100,000 and 2.5m is 2,500,000.</p>
        </section>

        <section aria-labelledby="odds-formula" className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h2 id="odds-formula" className="font-display text-lg font-semibold">How it is calculated</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>Chance per attempt: p = luck / N, capped at 100%.</li>
            <li>At least one success in n attempts: 1 - (1 - p)<sup>n</sup>.</li>
            <li>Expected attempts: 1 / p.</li>
            <li>Attempts for a target chance q: ln(1 - q) / ln(1 - p), rounded up.</li>
          </ul>
          <p className="mt-3 text-xs text-muted">
            Every attempt is treated as independent. Being close to the expected number does not guarantee a success, and real in-game odds may differ.
          </p>
        </section>
      </div>

      <section aria-labelledby="odds-result" className="rounded-2xl border border-border bg-surface p-5 sm:p-6" aria-live="polite">
        <h2 id="odds-result" className="mb-4 font-display text-lg font-semibold">Results</h2>
        {result ? (
          <div className="space-y-5">
            {result.chance !== null && attemptCount !== null && (
              <div>
                <p className="text-sm text-muted">Chance of at least one success in {formatFull(attemptCount)} attempts</p>
                <p className="font-display text-4xl font-bold tracking-tight">{formatPercent(result.chance)}</p>
                <div
                  role="img"
                  aria-label={`Probability bar: ${formatPercent(result.chance)}`}
                  className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-surface-2"
                >
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
                    style={{ width: `${Math.max(result.chance * 100, 0.5)}%` }}
                  />
                </div>
              </div>
            )}

            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-surface-2 px-4 py-3">
                <dt className="text-xs text-muted">Chance per attempt</dt>
                <dd className="font-display text-lg font-semibold">{formatPercent(result.p)}</dd>
              </div>
              <div className="rounded-xl bg-surface-2 px-4 py-3">
                <dt className="text-xs text-muted">Expected attempts</dt>
                <dd className="font-display text-lg font-semibold">{formatCount(result.expected)}</dd>
              </div>
            </dl>

            <div>
              <h3 className="text-sm font-medium">Attempts needed</h3>
              <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
                {result.milestones.map((m) => (
                  <li key={m.target} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span className="text-muted">{Math.round(m.target * 100)}% chance</span>
                    <span className="font-display text-base font-semibold">{formatFull(m.attempts)} attempts</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <EmptyState
            title="Enter your odds"
            description='Type the "N" from "1 in N" odds. Add how many attempts you plan to make to see your chance of at least one success.'
          />
        )}
      </section>
    </div>
  );
}
