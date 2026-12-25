"use client";
import { compactValue } from "./Shared";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
export type Estimate = {
  status?: string;
  previous?: string;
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
        const client = getSupabaseClient();
        const ids = key.split(",").map(Number);
        let r = await client?.rpc("development_prices", { ids, with_history: history });
        if (r?.error) {
          r = await client?.rpc(history ? "variant_estimates" : "catalogue_prices", {
            ids, ...(history ? { with_history: true } : {}),
          });
        }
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

export function demandOf(r?: Estimate) {
  return r?.demand && r.demand !== "Unknown" ? r.demand : "—";
}
export function ValueChange({ row }: { row?: Estimate }) {
  const price = priceOf(row);
  if (!row || row.locked || !price) return null;
  const previous =
    row.previous ??
    row.history?.find(
      (h) => row.updated && Date.parse(h.sampled) < Date.parse(row.updated),
    )?.amount;
  if (!previous) return null;
  const delta = BigInt(price) - BigInt(previous);
  if (!delta) return null;
  const up = delta > 0n;
  const magnitude = (up ? delta : -delta).toString();
  return (
    <span
      title={
        "Change from previous saved Value: " +
        (up ? "+" : "−") +
        BigInt(magnitude).toLocaleString("en-US")
      }
      className={
        "inline-block rounded-md px-1.5 py-0.5 text-xs font-bold tabular-nums " +
        (up ? "text-success bg-success/10" : "text-danger bg-danger/10")
      }
    >
      {up ? "+" : "−"}
      {compactValue(magnitude)}
    </span>
  );
}
