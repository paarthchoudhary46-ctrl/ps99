"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import data from "@/data/psx-origins.json";
import { loadWatchlist } from "./Watchlist";
import { ItemArt, compactValue, inputClass } from "./Shared";
import {
  variantValue,
  detailHref,
  exactValue,
  type ItemView,
} from "@/lib/supabase/catalogue-view";
import { MARKET_SOURCE } from "@/lib/supabase/ranked-catalogue";
import { Diamond } from "@/components/ui/GameArt";
export function LegacyPets() {
  const [query, search] = useState(""),
    [page, go] = useState(0),
    [kind, filter] = useState(""),
    [rows, set] = useState<ItemView[]>([]),
    [state, status] = useState("Loading prices…");
  const found = data.filter(
    (x) =>
      x.name.startsWith(kind) &&
      x.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const list = found.slice(page * 12, (page + 1) * 12);
  const ids = list.flatMap((x) => (x.id ? [x.id] : [])).join(",");
  useEffect(() => {
    let active = true;
    set([]);
    status("Loading prices…");
    const timer = setTimeout(
      () =>
        loadWatchlist(ids ? ids.split(",").map(Number) : [])
          .then((p) => {
            if (active) {
              set(p.items);
              status("");
            }
          })
          .catch(() => {
            if (active) status("Unable to load prices. Open a pet to retry.");
          }),
      250,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [ids]);
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input
          aria-label="Search PSX pets"
          placeholder="Search PSX pets"
          className={inputClass + " flex-[1_1_230px]"}
          value={query}
          onChange={(e) => {
            search(e.target.value);
            go(0);
          }}
        />
        {["", "Huge", "Titanic"].map((x) => (
          <button
            key={x}
            className={"market-tab " + (kind === x ? "market-tab-active" : "")}
            onClick={() => {
              filter(x);
              go(0);
            }}
          >
            {x || "All"}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted" role="status">
        {found.length} matches · {data.length} documented pets ·{" "}
        {state || "Partial index"}
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((x) => {
          const row = rows.find((i) => i.variants[0].variant.id === x.id),
            v = row?.variants[0],
            price = variantValue(v, MARKET_SOURCE, "rap");
          return (
            <Link
              key={x.name}
              className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3 hover:border-accent"
              href={
                row
                  ? detailHref(row.item.slug) + "&variant=" + x.id
                  : "/values/?search=" + encodeURIComponent(x.name)
              }
            >
              <ItemArt compact category="Pets" image={v?.image} />
              <span className="font-semibold">
                {x.name}
                <span
                  className="block text-sm text-accent"
                  title={exactValue(price)}
                >
                  {price !== null ? (
                    <>
                      <Diamond />
                      {compactValue(price)}
                    </>
                  ) : row ? (
                    "No RAP"
                  ) : (
                    "Search catalogue →"
                  )}
                </span>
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
          disabled={(page + 1) * 12 >= found.length}
          onClick={() => go(page + 1)}
        >
          Next
        </button>
      </div>
    </section>
  );
}
