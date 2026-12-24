"use client";
import { Pulse } from "@/components/catalogue/Pulse";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { loadWatchlist, useWatchlist } from "@/components/catalogue/Watchlist";
import {
  loadRankedCatalogue,
  MARKET_SOURCE,
} from "@/lib/supabase/ranked-catalogue";
import { fetchMarketHistory } from "@/lib/supabase/public-history";
import {
  detailHref,
  variantLabel,
  exactValue,
  type ItemView,
} from "@/lib/supabase/catalogue-view";
import { ItemArt, inputClass } from "@/components/catalogue/Shared";
export function movement(price: string, base: string) {
  if (!BigInt(price) || !BigInt(base)) return null;
  return Number(((BigInt(price) - BigInt(base)) * 10000n) / BigInt(base)) / 100;
}
type Tile = {
  item: ItemView;
  id: number;
  price: string | null;
  date?: string;
  previous?: string;
  change: number | null;
};
type Rule = { target: string; above: boolean };
const key = "ps99:alerts:1";
export function Market({ alerts }: { alerts: boolean }) {
  const ids = useWatchlist().ids.join(",");
  const [group, choose] = useState("Huge"),
    [rows, setRows] = useState<Tile[]>([]),
    [status, setStatus] = useState(""),
    [tick, reload] = useState(0),
    [rules, setRules] = useState<Record<number, Rule>>({}),
    [warning, warn] = useState(""),
    [descending, sort] = useState(true);
  const last = useRef(new Map<number, boolean>());
  const selection = alerts ? ids : "";
  useEffect(() => {
    if (!alerts) return;
    try {
      const data = JSON.parse(localStorage.getItem(key) ?? "{}");
      if (data && typeof data === "object") setRules(data);
    } catch {
      warn("Storage unavailable.");
    }
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") reload((x) => x + 1);
    }, 300000);
    return () => clearInterval(timer);
  }, [alerts]);
  function save(id: number, rule: Rule) {
    const next = { ...rules, [id]: rule };
    setRules(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      warn("Rules will only last for this session.");
    }
  }
  useEffect(() => {
    let active = true;
    async function run() {
      setStatus("Loading prices…");
      const list = alerts
        ? await loadWatchlist(selection ? selection.split(",").map(Number) : [])
        : await loadRankedCatalogue({
            category: ["Huge", "Titanic", "Gargantuan"].includes(group)
              ? "Pets"
              : group,
            kind: ["Huge", "Titanic", "Gargantuan"].includes(group)
              ? group
              : "",
            limit: 12,
          });
      if (!active) return;
      const tiles: Tile[] = list.items.map((item) => {
        const v = item.variants[0],
          rap = v.market.find((x) => x.source_key === MARKET_SOURCE)?.rap;
        return {
          item,
          id: v.variant.id,
          price: rap?.value_text ?? null,
          date: rap?.fetched_at,
          change: null,
        };
      });
      let failed = 0;
      if (!alerts)
        for (let i = 0; i < tiles.length && active; i += 4) {
          await Promise.all(
            tiles.slice(i, i + 4).map(async (tile) => {
              if (!tile.price || !tile.date) return;
              const r = await fetchMarketHistory({
                sourceKey: MARKET_SOURCE,
                variantId: tile.id,
                metric: "rap",
                limit: 2,
              });
              if (!r.ok) {
                failed++;
                return;
              }
              const prior = r.data.rows.find(
                (x) => Date.parse(x.observed_at) < Date.parse(tile.date!),
              );
              if (prior) {
                tile.previous = prior.observed_at;
                tile.change = movement(tile.price, prior.value_text);
              }
            }),
          );
        }
      if (active) {
        setRows(tiles);
        setStatus(
          failed ? "Some history requests failed. Refresh to retry." : "",
        );
      }
    }
    run().catch(() => {
      if (active) setStatus("Could not refresh prices. Try again.");
    });
    return () => {
      active = false;
    };
  }, [selection, alerts, group, tick]);
  function hit(t: Tile) {
    const rule = rules[t.id];
    return !!(
      t.price !== null &&
      rule &&
      /^\d{1,20}$/.test(rule.target) &&
      (rule.above
        ? BigInt(t.price) >= BigInt(rule.target)
        : BigInt(t.price) <= BigInt(rule.target))
    );
  }
  useEffect(() => {
    if (!alerts) return;
    for (const t of rows) {
      const reached = hit(t);
      if (
        reached &&
        !last.current.get(t.id) &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification(t.item.item.display_name, {
            body: "Target reached at " + exactValue(t.price) + " RAP",
            tag: "rap-" + t.id,
          });
        } catch {
          warn(
            "Desktop notifications unavailable. Check the highlighted cards.",
          );
        }
      }
      last.current.set(t.id, reached);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, rules, alerts]);
  const sorted = alerts
    ? rows
    : [...rows].sort((a, b) =>
        a.change === null
          ? b.change === null
            ? 0
            : 1
          : b.change === null
            ? -1
            : (descending ? -1 : 1) * (a.change - b.change),
      );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {alerts ? (
          <>
            <Link className="market-tab" href="/values/?saved=1">
              Watchlist
            </Link>
            <button
              className="market-tab"
              onClick={async () => {
                try {
                  const status = await Notification.requestPermission();
                  warn(
                    status === "granted"
                      ? "Desktop alerts enabled for new threshold crossings."
                      : "Desktop alerts blocked. In-page alerts still work.",
                  );
                } catch {
                  warn("This browser only supports in-page alerts.");
                }
              }}
            >
              Enable desktop alerts
            </button>
          </>
        ) : (
          <>
            {[
              "Huge",
              "Titanic",
              "Gargantuan",
              "Eggs",
              "Booths",
              "Hoverboards",
              "Enchants",
            ].map((g) => (
              <button
                key={g}
                className={
                  "market-tab " + (group === g ? "market-tab-active" : "")
                }
                onClick={() => {
                  if (g === group) return;
                  setRows([]);
                  choose(g);
                }}
              >
                {g}
              </button>
            ))}
            <button className="market-tab" onClick={() => sort(!descending)}>
              {descending ? "Gainers first ↓" : "Losers first ↑"}
            </button>
          </>
        )}
        <button className="market-tab" onClick={() => reload((x) => x + 1)}>
          Refresh
        </button>
      </div>
      <p className="text-sm text-muted">
        {alerts
          ? "Star items in Values to add them here. Checks the latest published RAP every five minutes while this tab is visible. Targets stay on this browser."
          : "Top 12 by RAP in this category, compared with the preceding recorded snapshot. Green means up, red means down. Moves of 50% or more are flagged for review."}
      </p>
      <p role="status">
        {status ||
          warning ||
          (!rows.length
            ? alerts
              ? "No watchlist entries yet."
              : "No observations available."
            : "")}
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((t) => {
          const v = t.item.variants[0],
            name = t.item.item.display_name,
            rule = rules[t.id] ?? { target: "", above: false };
          const tone = alerts ? (hit(t) ? 1 : 0) : (t.change ?? 0);
          return (
            <article
              key={t.id}
              className={
                "min-w-0 rounded-2xl border p-4 " +
                (tone > 0
                  ? "border-emerald-500/50 bg-emerald-500/10"
                  : tone < 0
                    ? "border-rose-500/50 bg-rose-500/10"
                    : "border-border bg-surface")
              }
            >
              <Link
                href={detailHref(t.item.item.slug) + "&variant=" + t.id}
                className="flex items-center gap-2"
              >
                <ItemArt
                  compact
                  image={v.image}
                  category={t.item.item.game_category}
                  itemName={name}
                  variant={v.variant.variant_key}
                />
                <span className="min-w-0 font-semibold">
                  {name}
                  <span className="block text-xs text-muted">
                    {variantLabel(v.variant)}
                  </span>
                </span>
              </Link>
              <p className="my-2 break-all font-bold">
                {exactValue(t.price)} RAP
              </p>
              {alerts ? (
                <>
                  <div className="flex gap-2">
                    <select
                      className={inputClass}
                      aria-label={"Direction for " + name}
                      value={rule.above ? "above" : "below"}
                      onChange={(e) =>
                        save(t.id, {
                          ...rule,
                          above: e.target.value === "above",
                        })
                      }
                    >
                      <option value="below">At or below</option>
                      <option value="above">At or above</option>
                    </select>
                    <input
                      aria-label={"Target for " + name}
                      placeholder="Target gems"
                      className={inputClass + " min-w-0"}
                      value={rule.target}
                      inputMode="numeric"
                      onChange={(e) => {
                        if (/^\d{0,20}$/.test(e.target.value))
                          save(t.id, { ...rule, target: e.target.value });
                      }}
                    />
                  </div>
                  <p role="status">
                    {hit(t)
                      ? "Target reached"
                      : rule.target
                        ? "Watching"
                        : "No target"}
                  </p>
                </>
              ) : (
                <strong>
                  {t.change === null
                    ? "No comparison"
                    : (t.change > 0 ? "+" : "") + t.change + "%"}{" "}
                  {t.change !== null && Math.abs(t.change) >= 50
                    ? "· Check price spike"
                    : ""}
                </strong>
              )}
              <p className="mt-2 text-xs text-muted">
                {t.previous && new Date(t.previous).toLocaleDateString(undefined,{timeZone:"UTC"}) + " → "}
                {t.date && new Date(t.date).toLocaleDateString(undefined,{timeZone:"UTC"})}
              </p>
            </article>
          );
        })}
      </div>
      {!alerts && <Pulse />}{" "}
    </div>
  );
}
