type Reading = { date: string; value: string };

// Compare one positive reading per completed UTC day. Never interpolate gaps.
export function rapInsights(rows: Reading[], now: number) {
  const days = new Map<string,bigint>();
  const today = new Date(now).toISOString().slice(0,10);
  const cutoff = Date.parse(today + 'T00:00:00Z') - 30 * 86400000;
  for (const row of rows.slice().sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))) {
    const time = Date.parse(row.date);
    if (!Number.isFinite(time) || time < cutoff || time > now || !/^[1-9]\d{0,19}$/.test(row.value)) continue;
    const key = new Date(time).toISOString().slice(0,10);
    if (key !== today && !days.has(key)) days.set(key,BigInt(row.value));
  }
  const values = [...days.values()].sort((a,b)=>a<b?-1:a>b?1:0);
  const n = values.length;
  // Round half gems up, using exact arithmetic even on 20-digit observations.
  const median = n < 7 ? null : (values[(n-1)>>1]+values[n>>1]+1n)/2n;
  return { days:n, median };
}

export function spikeDirection(current: string | undefined, median: bigint | null) {
  if (!median || !current || !/^[1-9]\d{0,19}$/.test(current)) return null;
  const doubled = BigInt(current)*2n;
  return doubled >= 3n*median ? 'above' : doubled <= median ? 'below' : null;
}
