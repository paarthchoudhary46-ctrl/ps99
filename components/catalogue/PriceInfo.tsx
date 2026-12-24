"use client";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
type Estimate = {
  suggested: string | null;
  flag: string | null;
  confidence: string;
  sampled: string;
  days7: number;
  days30: number;
  median7: string;
  median30: string;
  rap: string;
  supply: string;
  trend: string;
  interest: string;
  locked: boolean;
  staff: string | null;
  updated: string;
  staffTrend: string;
  demand: string;
  history: { amount: string; sampled: string; confidence: string }[] | null;
};
type Results = Record<number, Estimate>;
export function usePrices(ids: number[], history = false) {
  const key = ids.join(",");
  const [result, set] = useState<{
    key: string;
    rows: Results;
    failed: boolean;
  }>();
  useEffect(() => {
    if (!key) return;
    let live = true,
      seq = 0;
    async function check() {
      if (document.hidden) return;
      const turn = ++seq;
      try {
        const r = await getSupabaseClient()?.rpc("variant_estimates", {
          ids: key.split(",").map(Number),
          with_history: history,
        });
        if (!r?.data || r.error) throw Error();
        if (live && seq === turn) set({ key, rows: r.data, failed: false });
      } catch {
        if (live && seq === turn) set({ key, rows: {}, failed: true });
      }
    }
    void check();
    const timer = setInterval(check, 300000);
    document.addEventListener("visibilitychange", check);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [key, history]);
  return result?.key === key ? result : undefined;
}
export const priceOf = (r?: Estimate) =>
  r?.locked ? r.staff : (r?.suggested ?? null);
export const labelOf = (r?: Estimate) =>
  !r
    ? "Estimate"
    : r.locked
      ? "Staff"
      : r.suggested
        ? r.confidence === "Provisional"
          ? "Provisional"
          : "Estimate"
        : r.flag === "No priced RAP"
          ? "Unpriced"
          : r.flag === "Insufficient history"
            ? "Too few days"
            : "Review";
function amount(v?: string | null) {
  if (!v) return "—";
  const [whole, fraction] = v.split(".");
  return (
    BigInt(whole).toLocaleString("en-US") +
    (fraction?.startsWith("5") ? ".5" : "")
  );
}
const date = (s: string) => new Date(s).toLocaleString();
export function PriceInfo({ id }: { id: number }) {
  const result = usePrices([id], true),
    r = result?.rows[id],
    price = priceOf(r);
  if (!result) return <p role="status">Checking estimate…</p>;
  if (!r) return <p className="text-sm text-muted">Estimate unavailable.</p>;
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">PS99 Values estimate</h2>
        <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-bold">
          {r.locked ? "Staff override" : r.flag || r.confidence}
        </span>
      </div>
      <p className="text-2xl font-bold text-accent">
        {price !== null ? amount(price) + " gems" : "No estimate yet"}
      </p>
      {r.locked && (
        <p className="text-sm">
          Set by staff {date(r.updated)} · Demand {r.demand} · Trend{" "}
          {r.staffTrend}
        </p>
      )}
      {r.flag && (
        <p className="text-sm text-muted">
          Automatic estimate withheld · {r.flag}.{" "}
          {r.flag === "Insufficient history"
            ? "At least three priced days in the past week are needed."
            : r.flag === "Scarce supply"
              ? "100 or fewer recorded in existence."
              : ""}
        </p>
      )}
      {r.sampled && (
        <>
          <p className="text-sm text-muted">
            RAP reading {date(r.sampled)} · {r.days7}/7 priced days · {r.days30}
            /30 priced days
          </p>
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            {[
              ["7-day median", amount(r.median7)],
              ["30-day median", amount(r.median30)],
              ["Price trend", r.trend],
              ["Trade board interest", r.interest],
            ].map(([title, value]) => (
              <div key={title} className="min-w-0 rounded-xl bg-surface-2 p-3">
                <span className="text-xs text-muted">{title}</span>
                <p className="break-words font-semibold">{value}</p>
              </div>
            ))}
          </div>
          {r.locked && r.suggested && (
            <p className="text-sm">
              Model reference · {amount(r.suggested)} gems ({r.confidence})
            </p>
          )}
        </>
      )}
      <details className="text-sm text-muted">
        <summary className="cursor-pointer font-semibold">
          How this estimate works
        </summary>
        <p className="mt-2">
          Each variant uses one positive RAP per UTC day, including the latest
          reading today. The first estimate weights the available 7-day median
          at 90% and current RAP at 10%. From 14 priced days in the last 30,
          weights are 60% for the weekly median, 30% for the monthly median and
          10% for current RAP.
        </p>
        <p className="mt-2">
          Fewer than five priced days this week means provisional. Coverage
          describes the sample, not guaranteed accuracy. Large swings, scarce
          supply and stale data pause automatic pricing. Missing days stay
          empty. Estimates are not verified sales.
        </p>
        <p className="mt-2">
          Trend compares two weekly medians with at least four days each.
          Interest counts distinct traders requesting this variant in active ads
          and appears only from five traders. It never changes the price.
        </p>
      </details>
      {r.history?.length ? (
        <details className="text-sm">
          <summary className="cursor-pointer font-bold">
            Daily model history ({r.history.length})
          </summary>
          <p className="my-2 text-xs text-muted">
            First eligible reading per UTC day, separate from staff decisions.
          </p>
          <ul className="max-h-60 divide-y divide-border overflow-y-auto">
            {r.history.map((h) => (
              <li
                key={h.sampled}
                className="flex flex-wrap justify-between gap-2 py-2"
              >
                <span>{date(h.sampled)}</span>
                <b>{amount(h.amount)} gems</b>
                <span>{h.confidence}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
