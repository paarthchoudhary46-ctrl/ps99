'use client';

import { useEffect, useRef, useState } from 'react';
import type { Code } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { CopyButton } from '@/components/ui/CopyButton';
import { formatDay } from './dates';
import { RelativeTime } from './RelativeTime';

const STATUS: Record<Code['status'], { label: string; tone: 'success' | 'neutral' | 'warning' }> = {
  active: { label: 'Active', tone: 'success' },
  expired: { label: 'Expired', tone: 'neutral' },
  unknown: { label: 'Unknown', tone: 'warning' },
};

export function CodeCard({ code }: { code: Code }) {
  const [flash, setFlash] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const status = STATUS[code.status];
  const expired = code.status === 'expired';

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function handleCopyClick() {
    setFlash(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setFlash(false), 900);
  }

  return (
    <li
      className={cn(
        'rounded-2xl border p-4 transition-[border-color,background-color,box-shadow,opacity] duration-300 sm:p-5',
        flash
          ? 'border-success/60 bg-success/5 shadow-[0_0_0_3px_rgba(52,211,153,0.15)]'
          : 'border-border bg-surface',
        expired && !flash && 'opacity-60',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <code className="block break-all font-mono text-lg font-semibold tracking-wide text-foreground">
            {code.code}
          </code>
          <p className="mt-1 text-sm text-muted">{code.reward}</p>
        </div>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span>Added {formatDay(code.addedAt)}</span>
          {code.expiresAt && (
            <span>
              {expired ? 'Expired' : 'Expires'} {formatDay(code.expiresAt)}
            </span>
          )}
          <span>
            <RelativeTime iso={code.lastCheckedAt} prefix="Checked " />
          </span>
        </p>
        <div onClick={handleCopyClick}>
          <CopyButton text={code.code} label="Copy" />
        </div>
      </div>
    </li>
  );
}
