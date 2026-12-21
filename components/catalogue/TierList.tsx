"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  loadRankedCatalogue,
  MARKET_SOURCE,
  type RankedPage,
} from "@/lib/supabase/ranked-catalogue";
import {
  variantValue,
  detailHref,
  exactValue,
} from "@/lib/supabase/catalogue-view";
import { ItemArt, DataNotice, compactValue, LoadingCatalogue } from "./Shared";
import { Diamond } from "@/components/ui/GameArt";
const cuts = [0, 5, 20, 45, 70, 100];
const letters = ["S", "A", "B", "C", "D"];
const colors = ["#fead2b", "#ef6497", "#a28af7", "#36b3ea", "#10b981"];
const size = 24;
const start = (index: number, total: number) =>
  Math.ceil((total * cuts[index]) / 100);
export function TierList() {
  const [kind, setKind] = useState("Huge"),
    [tier, choose] = useState(0),
    [page, go] = useState(0),
    [result, set] = useState<RankedPage | null>(null),
    [error, fail] = useState(false),
    [retry, refresh] = useState(0);
  const total = result?.total ?? 0;
  const first = start(tier, total) + page * size,
    end = Math.min(first + size, start(tier + 1, total));
  useEffect(() => {
    let active = true;
    fail(false);
    set(null);
    const opts = {
      category: "Pets",
      kind,
      variant: "normal",
      sort: "rap-desc" as const,
    };
    async function run() {
      const head = await loadRankedCatalogue({ ...opts, limit: size });
      if (!active) return;
      const offset = start(tier, head.total) + size * page;
      const batch =
        offset === 0
          ? head
          : await loadRankedCatalogue({ ...opts, offset, limit: size });
      if (active) set(batch);
    }
    run().catch(() => {
      if (active) fail(true);
    });
    return () => {
      active = false;
    };
  }, [kind, tier, page, retry]);
  return (
    <section className="my-5 space-y-4">
      <div className="flex flex-wrap gap-2">
        {["Huge", "Titanic", "Gargantuan"].map((k) => (
          <button
            key={k}
            className={"market-tab " + (kind === k ? "market-tab-active" : "")}
            aria-pressed={kind === k}
            onClick={() => {
              setKind(k);
              go(0);
            }}
          >
            {k}
          </button>
        ))}
        <Link
          className="market-tab ml-auto"
          href={
            "/values/?category=Pets&kind=" +
            kind +
            "&variant=normal&sort=rap-asc"
          }
        >
          Lowest RAP →
        </Link>
      </div>
      <div className="grid grid-cols-5 gap-2">
        {letters.map((letter, i) => (
          <button
            key={letter}
            aria-pressed={tier === i}
            onClick={() => {
              choose(i);
              go(0);
            }}
            className="rounded-xl border border-border bg-surface px-1 py-3"
            style={
              tier === i
                ? {
                    borderColor: colors[i],
                    boxShadow: "inset 0 -4px " + colors[i],
                  }
                : {}
            }
          >
            <strong
              className="mx-auto block w-fit rounded-lg px-3 py-1 text-lg text-slate-950"
              style={{ background: colors[i] }}
            >
              {letter}
            </strong>
            <span className="mt-2 block text-[10px] sm:text-sm">
              {cuts[i]}–{cuts[i + 1]}%
            </span>
          </button>
        ))}
      </div>
      {error ? (
        <DataNotice
          title="Rankings unavailable"
          text="Try again shortly."
          retry={() => refresh(retry + 1)}
        />
      ) : !result ? (
        <LoadingCatalogue />
      ) : (
        <>
          <p role="status" className="text-sm text-muted">
            {total
              ? kind + " · Ranks " + (first + 1) + "–" + end + " of " + total
              : "No matching pets"}
            . Equal RAP is ordered by name. Missing prices are sorted last and
            left ungraded.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {result.items.slice(0, Math.max(0, end - first)).map((item, i) => {
              const v = item.variants[0],
                price = variantValue(v, MARKET_SOURCE, "rap");
              return (
                <Link
                  key={v.variant.id}
                  className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3 hover:border-accent"
                  href={detailHref(item.item.slug) + "&variant=" + v.variant.id}
                >
                  <span className="font-bold text-muted">
                    {price === null ? "—" : "#" + (first + i + 1)}
                  </span>
                  <ItemArt compact category="Pets" image={v.image} />
                  <span className="min-w-0 text-sm font-semibold">
                    {item.item.display_name}
                    <strong
                      className="block text-accent"
                      title={exactValue(price)}
                    >
                      {price !== null && <Diamond />}
                      {compactValue(price)}
                    </strong>
                  </span>
                </Link>
              );
            })}
          </div>
          <div className="flex justify-between">
            <button
              className="market-tab disabled:opacity-40"
              disabled={!page}
              onClick={() => go(page - 1)}
            >
              Previous
            </button>
            <button
              className="market-tab disabled:opacity-40"
              disabled={end >= start(tier + 1, total)}
              onClick={() => go(page + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}
    </section>
  );
}
