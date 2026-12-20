const UNITS: { suffix: string; size: number }[] = [
  { suffix: 'T', size: 1e12 },
  { suffix: 'B', size: 1e9 },
  { suffix: 'M', size: 1e6 },
  { suffix: 'K', size: 1e3 },
];

function trimDecimal(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** 950 -> "950", 12500 -> "12.5K", 450e6 -> "450M", 1.2e9 -> "1.2B", 3.4e12 -> "3.4T" */
export function formatValue(n: number): string {
  if (!Number.isFinite(n)) return '-';
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (abs < 1000) return sign + trimDecimal(abs);

  let index = UNITS.findIndex((u) => abs >= u.size);
  if (index === -1) index = UNITS.length - 1;
  let scaled = Math.round((abs / UNITS[index].size) * 10) / 10;
  // 999,950 rounds to "1000K" - promote to the next unit so it reads "1M"
  if (scaled >= 1000 && index > 0) {
    index -= 1;
    scaled = Math.round((abs / UNITS[index].size) * 10) / 10;
  }
  return sign + trimDecimal(scaled) + UNITS[index].suffix;
}

/** 1200000000 -> "1,200,000,000" */
export function formatFull(n: number): string {
  if (!Number.isFinite(n)) return '-';
  return Math.round(n).toLocaleString('en-US');
}

const MULTIPLIERS: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9, t: 1e12 };

/** "1.2b" -> 1200000000, "450m", "12.5k", "1,200,000", "3t". Returns null when invalid. */
export function parseValue(input: string): number | null {
  if (typeof input !== 'string') return null;
  const cleaned = input.trim().toLowerCase().replace(/[,\s_]/g, '');
  const match = /^(\d+(?:\.\d+)?|\.\d+)([kmbt])?$/.exec(cleaned);
  if (!match) return null;
  const base = parseFloat(match[1]);
  const mult = match[2] ? MULTIPLIERS[match[2]] : 1;
  const result = Math.round(base * mult);
  return Number.isFinite(result) ? result : null;
}

/** 0.029 -> "+2.9%", -0.043 -> "-4.3%", 0 -> "0%" */
export function formatChange(fraction: number): string {
  if (!Number.isFinite(fraction)) return '0%';
  const pct = Math.round(fraction * 1000) / 10;
  if (pct === 0) return '0%';
  const text = Number.isInteger(pct) ? String(Math.abs(pct)) : Math.abs(pct).toFixed(1);
  return `${pct > 0 ? '+' : '-'}${text}%`;
}

/** "3h ago", "2d ago". Note: on a statically exported page this is computed at build time; use <TimeAgo /> for live values. */
export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

/** "Dec 19, 2026" (always UTC so server and browser agree) */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
