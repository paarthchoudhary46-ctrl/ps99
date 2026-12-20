'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { History } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { Input } from '@/components/ui/Input';
import { evaluateShorthand } from './shorthand';
import { formatFullSigned, formatSigned } from './tool-utils';

const EXAMPLES = ['1.5b + 300m - 20m', '(2.5b - 400m) / 3', '250m * 12'];
const MAX_HISTORY = 5;

interface HistoryEntry {
  expr: string;
  value: number;
}

export function GemCalculator() {
  const [expr, setExpr] = useState('');
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const result = useMemo(() => evaluateShorthand(expr), [expr]);
  const hasInput = expr.trim() !== '';
  const rounded = result.ok ? Math.round(result.value) : 0;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!result.ok) return;
    const entry: HistoryEntry = { expr: expr.trim(), value: rounded };
    setHistory((prev) => [entry, ...prev.filter((h) => h.expr !== entry.expr)].slice(0, MAX_HISTORY));
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
      <div className="space-y-6">
        <form onSubmit={handleSubmit} className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <Input
            label="Expression"
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            placeholder="1.5b + 300m - 20m"
            autoComplete="off"
            spellCheck={false}
            inputMode="text"
            maxLength={200}
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted">Try:</span>
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setExpr(example)}
                className="rounded-full border border-border px-3 py-1 text-xs text-muted transition-colors duration-150 hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
              >
                {example}
              </button>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted">
            Use k, m, b and t for thousand, million, billion and trillion. Operators: + - * / and parentheses.
          </p>

          <div className="mt-5 border-t border-border pt-5" aria-live="polite">
            {!hasInput ? (
              <p className="text-sm text-muted">Your result will appear here.</p>
            ) : result.ok ? (
              <div>
                <p className="text-sm text-muted">Result</p>
                <p className="font-display text-4xl font-bold tracking-tight" title={formatFullSigned(rounded)}>
                  {formatSigned(rounded)}
                </p>
                <p className="mt-1 text-sm text-foreground/90">{formatFullSigned(rounded)} gems</p>
                {!Number.isInteger(result.value) && (
                  <p className="mt-1 text-xs text-muted">Rounded to the nearest whole gem.</p>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <CopyButton text={formatSigned(rounded)} label="Copy short" />
                  <CopyButton text={formatFullSigned(rounded)} label="Copy full number" />
                  <Button type="submit" variant="secondary">Save to history</Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-danger">{result.error}</p>
            )}
          </div>
        </form>
      </div>

      <section aria-labelledby="gem-history" className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <h2 id="gem-history" className="flex items-center gap-2 font-display text-lg font-semibold">
          <History className="h-4 w-4 text-muted" aria-hidden="true" />
          Last {MAX_HISTORY} results
        </h2>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Saved results show up here. Press Save to history after a calculation. History is cleared when you leave this page.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {history.map((entry) => (
              <li key={entry.expr}>
                <button
                  type="button"
                  onClick={() => setExpr(entry.expr)}
                  className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-left transition-colors duration-150 hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                >
                  <span className="block truncate text-xs text-muted">{entry.expr}</span>
                  <span className="block font-display text-base font-semibold" title={formatFullSigned(entry.value)}>
                    {formatSigned(entry.value)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
