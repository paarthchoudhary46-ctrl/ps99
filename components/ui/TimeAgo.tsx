'use client';

import { useEffect, useState } from 'react';
import { formatDate, timeAgo } from '@/lib/format';

/**
 * Hydration-safe relative time (extra helper, not in the contract).
 * Statically exported pages bake `timeAgo()` at build time; this shows the fixed date first,
 * then switches to a live "3h ago" in the browser.
 */
export function TimeAgo({ iso, className }: { iso: string; className?: string }) {
  const [live, setLive] = useState<string | null>(null);

  useEffect(() => {
    setLive(timeAgo(iso));
  }, [iso]);

  return (
    <time dateTime={iso} title={formatDate(iso)} className={className}>
      {live ?? formatDate(iso)}
    </time>
  );
}
