'use client';

import { useEffect, useState } from 'react';
import { timeAgo } from '@/lib/format';
import { formatDay } from './dates';

interface RelativeTimeProps {
  iso: string;
  prefix?: string;
}

/** Shows a fixed date in the static HTML, then switches to "3h ago" after mount to avoid hydration mismatches. */
export function RelativeTime({ iso, prefix = '' }: RelativeTimeProps) {
  const [label, setLabel] = useState(() => formatDay(iso));
  useEffect(() => {
    setLabel(timeAgo(iso));
  }, [iso]);
  return (
    <time dateTime={iso} title={formatDay(iso)}>
      {prefix}
      {label}
    </time>
  );
}
