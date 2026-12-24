"use client";
import {Freshness} from "./Freshness";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
type Estimate = {
  suggested?: string;
  staff?: string;
  confidence: string;
  locked: boolean;
  updated?: string;
  trend?: string;
  demand?: string;
  interest?: string;
  history?: { amount: string; sampled: string }[];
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
  (r?.locked ? r.staff : r?.suggested) ?? null;
export const labelOf = (r?: Estimate) => r?.confidence || "Estimate";
const amount = (v: string) => BigInt(v).toLocaleString("en-US");
const date = (s: string) => new Date(s).toLocaleString();
export function PriceInfo({ id }: { id: number }) {
  const result = usePrices([id], true),
    r = result?.rows[id],
    price = priceOf(r);
  return (
    <section className="min-w-0 space-y-3 rounded-2xl border border-accent/40 bg-accent/10 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-accent">Value</h2>
        {price !== null && (
          <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-bold">
            {labelOf(r)}
          </span>
        )}
      </div>
      <p className="text-xl font-display font-bold tabular-nums text-accent [overflow-wrap:anywhere]">
        {!result ? "Loading…" : price !== null ? amount(price) + " gems" : result.failed ? "Unavailable" : "Not listed"}
      </p>
      {r && price !== null && <Freshness label="Value updated" stamp={r.updated}/>}
      {r && price !== null && (
        <p className="text-sm text-muted">
          {[
            r.trend && r.trend !== "Unknown" && "Trend · " + r.trend,
            r.demand && r.demand !== "Unknown" && "Demand · " + r.demand,
            r.interest &&
              r.interest !== "Unknown" &&
              "Trade interest · " + r.interest,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      {r && !r.locked && r.history?.length ? (
        <details className="text-sm">
          <summary className="cursor-pointer font-bold">
            Value history ({r.history.length})
          </summary>
          <ul className="max-h-60 divide-y divide-border overflow-y-auto">
            {r.history.map((h) => (
              <li
                key={h.sampled}
                className="flex flex-wrap justify-between gap-2 py-2"
              >
                <span>{date(h.sampled)}</span>
                <b>{amount(h.amount)} gems</b>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
