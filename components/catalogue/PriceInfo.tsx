"use client";
import { compactValue } from "./Shared";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
export type Estimate = {
  preview?:boolean;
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
export type PriceCache = Map<number,{expires:number; row:Estimate}>;
export function usePrices(ids: number[], history = false, revision = 0, cache?:PriceCache) {
  const key = [...new Set(ids)].join(",");
  const [result, set] = useState<{
    key: string;
    revision: number;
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
        const rows: Results = {};
        const all = key.split(",").map(Number).filter(id=>{
          const hit = !history && cache?.get(id);
          if(!hit || hit.expires<=Date.now()) return true;
          rows[id]=hit.row;
          return false;
        });
        for (let i = 0; i < all.length; i += 60) {
          const ids = all.slice(i, i + 60);
          let r = await client?.rpc("development_prices", { ids, with_history: history });
          if (r?.error?.code === "PGRST202") {
            r = await client?.rpc(history ? "variant_estimates" : "catalogue_prices", {
              ids, ...(history ? { with_history: true } : {}),
            });
          }
          if (!r?.data || r.error) throw Error();
          Object.assign(rows, r.data);
        }
        if (live && seq === turn) {
          if(cache && !history){
            if(cache.size>240) cache.clear();
            for(const id of all) if(rows[id] && !rows[id].preview) cache.set(id,{row:rows[id],expires:Date.now()+60000});
          }
          set({ key, revision, rows, failed: false });
        }
      } catch {
        if (live && seq === turn) set({ key, revision, rows: {}, failed: true });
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
  }, [key, history, revision,cache]);
  return result?.key === key && result.revision === revision ? result : undefined;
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
