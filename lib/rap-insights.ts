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

// Central half of the daily RAP observations, never an estimate of a completed sale.
export function recentRapRange(rows: Reading[], now: number) {
  const day = 86_400_000;
  const today = Math.floor(now / day);
  const samples = new Map<number, bigint>();
  for (const row of [...rows].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))) {
    const age = today - Math.floor(Date.parse(row.date)/day);
    if (!Number.isFinite(age) || age<1 || age>14 || samples.has(age) || !/^[1-9]\d{0,19}$/.test(row.value)) continue;
    samples.set(age,BigInt(row.value));
  }
  if (samples.size < 7 || !samples.has(1)) return null;
  const prices = [...samples.values()].sort((a,b)=>a<b?-1:a>b?1:0);
  const trim = Math.floor(prices.length/4);
  return {low:prices[trim],high:prices[prices.length-1-trim],days:prices.length};
}
