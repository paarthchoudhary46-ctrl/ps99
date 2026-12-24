'use client';

import { formatDay } from './dates';

interface RelativeTimeProps {
  iso: string;
  prefix?: string;
}

export function RelativeTime({ iso, prefix = '' }: RelativeTimeProps) {
  const label = formatDay(iso);
  return (
    <time dateTime={iso} title={formatDay(iso)}>
      {prefix}
      {label}
    </time>
  );
}
