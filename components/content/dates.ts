// Content dates are calendar dates, so they are always formatted in UTC. That keeps the statically
// rendered HTML and the hydrated client output identical for every visitor, whatever their time zone.

const DAY_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

const MONTH_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

function toTime(iso: string): number {
  const time = Date.parse(iso);
  return Number.isNaN(time) ? 0 : time;
}

/** "Dec 19, 2026" */
export function formatPostDate(iso: string): string {
  const time = Date.parse(iso);
  return Number.isNaN(time) ? iso : DAY_FORMAT.format(new Date(time));
}

/** "2026-12", used to group posts by month. */
export function monthKey(iso: string): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return 'undated';
  const date = new Date(time);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** "December 2026" from a `monthKey` value. */
export function monthLabel(key: string): string {
  const time = Date.parse(`${key}-01T00:00:00Z`);
  return Number.isNaN(time) ? 'Undated' : MONTH_FORMAT.format(new Date(time));
}

export function compareNewest(a: { publishedAt: string }, b: { publishedAt: string }): number {
  return toTime(b.publishedAt) - toTime(a.publishedAt);
}
