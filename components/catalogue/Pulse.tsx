"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { loadCatalogueByVariantIds, type CreditedImage } from "@/lib/supabase/catalogue-view";
import { ItemArt } from "./Shared";

type PulseData = {
  total: number;
  up: number;
  down: number;
  latest: string;
  rows: {
    id: number;
    slug: string;
    name: string;
    variant: string;
    base: string;
    price: string;
  }[];
};
import { TrendingUp, TrendingDown } from "lucide-react";

export function Pulse({ compact = false }: { compact?: boolean }) {
  const [snapshot, set] = useState<PulseData>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    let live = true;
    async function read() {
      if (document.hidden) return;
      try {
        const r = await getSupabaseClient()?.rpc("live_market_pulse");
        if (!live) return;
        if (r?.error || !r?.data?.total || !Array.isArray(r.data.rows)) {
          set(undefined);
          fail(true);
          return;
        }
        set(r.data);
        fail(false);
      } catch {
        if (live) fail(true);
      }
    }
    void read();
    const timer = setInterval(read, 300000);
    document.addEventListener("visibilitychange", read);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", read);
    };
  }, []);
  const rows = snapshot?.rows ?? [];
  const groups = [true, false].map((rising) => {
    const movers = rows.filter((r) =>
      rising ? BigInt(r.price) > BigInt(r.base) : BigInt(r.price) < BigInt(r.base),
    );
    // The API returns both groups in descending percentage order.
    if (!rising) movers.reverse();
    return { rising, movers: movers.slice(0, compact ? 3 : 12) };
  }).filter(({ movers }) => movers.length);
  const ids = groups.flatMap(group => group.movers.map(row => row.id)).join(",");
  const [art, setArt] = useState<Record<number, { image?: CreditedImage; category: string }>>({});
  useEffect(() => {
    if (!ids) return;
    let active = true;
    loadCatalogueByVariantIds(ids.split(",").map(Number), true).then(({ items }) => {
      if (!active) return;
      const next: typeof art = {};
      for (const { item, variants } of items) {
        for (const v of variants) next[v.variant.id] = { image: v.image, category: item.game_category };
      }
      setArt(next);
    }).catch(() => { /* Keep rankings usable if artwork is unavailable. */ });
    return () => { active = false; };
  }, [ids]);
  if (!snapshot || !groups.length) return null;
  const { total, up, down, latest } = snapshot;
  return (
    <section className="my-6 rounded-2xl border border-border bg-surface p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Market snapshot</h2>
        {compact && (
          <Link
            href="/tools/market/"
            className="text-sm font-semibold text-accent"
          >
            All movers →
          </Link>
        )}
      </div>
      {(failed || Date.now() - Date.parse(latest) > 5 * 3600000) && (
        <p className="mt-1 text-xs text-muted">Refresh delayed</p>
      )}
      <div className="mt-4 flex overflow-hidden rounded-full h-2" aria-hidden>
        {[up, total - up - down, down].map((n, i) => (
          <span
            key={i}
            className={["bg-emerald-400", "bg-slate-400/40", "bg-rose-400"][i]}
            style={{ width: (100 * n) / total + "%" }}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted">
        <span>↑ {up.toLocaleString("en-US")} up</span>
        <span>{(total - up - down).toLocaleString("en-US")} flat</span>
        <span>↓ {down.toLocaleString("en-US")} down</span>
      </div>
      <div className={groups.length === 2 ? "mt-4 grid gap-4 md:grid-cols-2" : "mt-4"}>
        {groups.map(({ rising, movers }) => (
          <div key={String(rising)}>
            <h3 className="flex items-center gap-2 text-sm font-bold">
              {rising ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
              {rising ? "Biggest gains" : "Biggest drops"}
            </h3>
            {movers.map((r) => {
              const delta =
                ((BigInt(r.price) - BigInt(r.base)) * 10000n) /
                BigInt(r.base);
              return (
                <Link
                  key={r.id}
                  href={
                    "/values/item/?slug=" +
                    encodeURIComponent(r.slug) +
                    "&variant=" +
                    r.id
                  }
                  className="mt-2 flex items-center gap-2 rounded-xl bg-surface-2 p-2 sm:gap-3 text-sm hover:ring-1 hover:ring-accent"
                >
                  <ItemArt compact itemName={r.name} image={art[r.id]?.image}
                    category={art[r.id]?.category} variant={r.variant} />
                  <span className="min-w-0 flex-1 break-words">
                    <strong>{r.name}</strong>
                    <span className="block break-words text-xs capitalize text-muted">
                      {r.variant.replaceAll("-", " ")} ·{" "}
                      {BigInt(r.base).toLocaleString("en-US")} →{" "}
                      {BigInt(r.price).toLocaleString("en-US")}
                    </span>
                  </span>
                  <strong
                    className={
                      rising
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-rose-700 dark:text-rose-300"
                    }
                  >
                    {rising ? "+" : "−"}
                    {delta === 0n
                      ? "<0.01"
                      : `${(delta < 0n ? -delta : delta) / 100n}.${String((delta < 0n ? -delta : delta) % 100n).padStart(2, "0")}`}
                    %
                  </strong>
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
