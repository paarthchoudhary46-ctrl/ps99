import Link from "next/link";
import snapshot from "@/data/market-pulse.json";
import { TrendingUp, TrendingDown } from "lucide-react";

export function Pulse({ compact = false }: { compact?: boolean }) {
  const { total, up, down, rows, latest, prior } = snapshot;
  const period = (stamp: string) => stamp.slice(0, 16).replace(" ", " · ");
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
      <p className="mt-1 text-xs text-muted">
        {period(prior)} – {latest.slice(11, 16)} UTC ·{" "}
        {total.toLocaleString("en-US")} comparable variants
      </p>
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
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {[true, false].map((rising) => (
          <div key={String(rising)}>
            <h3 className="flex items-center gap-2 text-sm font-bold">
              {rising ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
              {rising ? "Biggest gains" : "Biggest drops"}
            </h3>
            {(rising ? rows.slice(0, 12) : rows.slice(12).reverse())
              .slice(0, compact ? 3 : 12)
              .map((r) => {
                const delta =
                  Number(
                    ((BigInt(r.price) - BigInt(r.base)) * 10000n) /
                      BigInt(r.base),
                  ) / 100;
                return (
                  <Link
                    key={r.id}
                    href={
                      "/values/item/?slug=" +
                      encodeURIComponent(r.slug) +
                      "&variant=" +
                      r.id
                    }
                    className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-surface-2 p-3 text-sm hover:ring-1 hover:ring-accent"
                  >
                    <span className="min-w-0">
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
                      {rising ? "+" : ""}
                      {delta}%
                    </strong>
                  </Link>
                );
              })}
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">
        Ranked by percentage between these two readings. A small gem change can
        look big on low-priced items.
      </p>
    </section>
  );
}
