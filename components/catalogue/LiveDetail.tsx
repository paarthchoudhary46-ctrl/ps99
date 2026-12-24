"use client";
import {PriceInfo} from "./PriceInfo";

import { rapInsights, recentRapRange, spikeDirection } from "@/lib/rap-insights";
import { movement } from "@/components/tools/Market";
import { BoothCheck } from "./BoothCheck";
import { Related } from "./Related";
import { rememberVariant, WatchButton, useWatchlist } from "./Watchlist";
import { Diamond } from "@/components/ui/GameArt";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Clock, ChartNoAxesCombined } from "lucide-react";
import {
  LineChart,
  Line,
  Tooltip,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  loadCatalogue,
  COMMUNITY_SOURCE,
  dataErrorMessage,
  exactValue,
  type CataloguePage,
  type VariantView,
} from "@/lib/supabase/catalogue-view";
import {
  fetchMarketHistory,
  fetchCommunityValueHistory,
  type PublicMarketHistoryPoint,
  type PublicCommunityValue,
} from "@/lib/supabase/public-history";
import {
  fetchSourceAttribution,
  type PublicSourceAttribution,
} from "@/lib/supabase/public-data";
import { unwrap } from "@/lib/supabase/catalogue-view";
import {
  PriceAge, FetchTime,
  DataNotice,
  LoadingCatalogue,
  ItemArt,
  VariantPicker,
  inputClass,
  compactValue,
} from "./Shared";

type Metric = "rap" | "exists" | "community";
type Point = { date: string; value: string; basis: string };
function History({
  view,
  source,
  communitySource,
}: {
  view: VariantView;
  source?: PublicSourceAttribution;
  communitySource?: PublicSourceAttribution;
}) {
  const [metric, setMetric] = useState<Metric>(source ? "rap" : "community");
  const activeSource = metric === "community" ? communitySource : source;
  const [days, setDays] = useState(30);
  const [points, setPoints] = useState<Point[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    setPoints(null);
    setError(null);
    async function run() {
      if (!activeSource) {
        if (live) setPoints([]);
        return;
      }
      // Recheck attribution before exposing historical observations.
      const attrs = unwrap(
        await fetchSourceAttribution([activeSource.source_key]),
      );
      if (!attrs.sources.some((s) => s.source_key === activeSource.source_key))
        throw new Error("Source no longer available");
      const rows =
        metric === "community"
          ? unwrap(
              await fetchCommunityValueHistory({
                variantId: view.variant.id,
                sourceKey: activeSource.source_key,
                limit: 100,
              }),
            ).rows.map((r: PublicCommunityValue) => ({
              date: r.effective_at,
              value: r.value_text,
              basis: "Approved community value",
            }))
          : unwrap(
              await fetchMarketHistory({
                variantId: view.variant.id,
                sourceKey: activeSource.source_key,
                metric,
                limit: 100,
              }),
            ).rows.filter(r => metric !== "rap" || activeSource.source_key !== "ps99rap" || r.value_text !== "0").map((r: PublicMarketHistoryPoint) => ({
              date: r.observed_at,
              value: r.value_text,
              basis:
                r.observed_at_basis === "provider_reported"
                  ? "Provider reported"
                  : "Collected snapshot",
            }));
      if (live) {
        const latest =
          metric === "community"
            ? view.community.find(
                (v) => v.source_key === activeSource.source_key,
              )
            : view.market.find(
                (v) => v.source_key === activeSource.source_key,
              )?.[metric];
        const time =
          latest &&
          ("effective_at" in latest ? latest.effective_at : latest.fetched_at);
        const point =
          latest && time
            ? {
                date: time,
                value: latest.value_text,
                basis: "Latest recorded value",
              }
            : null;
        setPoints(
          point &&
            !rows.some((r) => Date.parse(r.date) === Date.parse(point.date))
            ? [point, ...rows]
            : rows,
        );
      }
    }
    run().catch((err) => {
      if (live) setError(dataErrorMessage(err));
    });
    return () => {
      live = false;
    };
  }, [
    view.variant.id,
    view.market,
    view.community,
    activeSource,
    metric,
    retry,
  ]);
  const filtered =
    points?.filter((p) => Date.parse(p.date) >= Date.now() - days * 86400000) ??
    [];
  const insight = rapInsights(points ?? [], Date.now());
  const range = recentRapRange(points ?? [], Date.now());
  const current = view.market.find(r => r.source_key === activeSource?.source_key)?.rap;
  const spike = spikeDirection(current?.value_text ?? undefined, insight.median);
  const big = filtered.map((p) => BigInt(p.value));
  const min = big.reduce((m, v) => (v < m ? v : m), big[0] ?? 0n),
    max = big.reduce((m, v) => (v > m ? v : m), big[0] ?? 0n);
  const ordered = filtered
    .slice()
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  const first = ordered[0],
    last = ordered[ordered.length - 1];
  const move =
    ordered.length > 1 && BigInt(first.value) > 0n
      ? ((BigInt(last.value) - BigInt(first.value)) * 10000n) /
        BigInt(first.value)
      : null;
  const change =
    move === null
      ? null
      : (move >= 0n ? "+" : "-") +
        (move < 0n ? -move : move) / 100n +
        "." +
        ((move < 0n ? -move : move) % 100n).toString().padStart(2, "0") +
        "%";
  const chart = ordered
    .map((p) => ({
      ...p,
      timestamp: Date.parse(p.date),
      position:
        max === min
          ? 50
          : Number(((BigInt(p.value) - min) * 10000n) / (max - min)) / 100,
      label: new Date(p.date).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
    }));
  const plotted=chart.flatMap((point,index)=>{
    const previous=chart[index-1];
    return metric!=="community"&&previous&&point.timestamp-previous.timestamp>36*3600000
      ? [{...point,timestamp:(point.timestamp+previous.timestamp)/2,position:null},point]
      : [point];
  });
  return (
    <section className="rounded-2xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <ChartNoAxesCombined size={20} className="text-accent" />
          History
        </h2>
        <label className="text-xs text-muted">
          Metric
          <select
            value={metric}
            className={inputClass + " mt-1"}
            onChange={(e) => setMetric(e.target.value as Metric)}
          >
            <option value="rap" disabled={!source}>
              RAP
            </option>
            <option value="exists" disabled={!source}>
              Existence
            </option>
            <option value="community" disabled={!communitySource}>
              Staff value record
            </option>
          </select>
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {[7, 30, 90].map((d) => (
          <button
            key={d}
            aria-pressed={days === d}
            className={"market-tab " + (days === d ? "market-tab-active" : "")}
            onClick={() => setDays(d)}
          >
            {d}D
          </button>
        ))}
      </div>
      {points?.length && !error ? (
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          {[1, 7, 30].map((period) => {
            const latest = points[0],
              target = Date.parse(latest.date) - period * 86400000;
            const baseline = points
              .slice(1)
              .filter((x) => Math.abs(Date.parse(x.date) - target) <= 43200000)
              .sort(
                (a, b) =>
                  Math.abs(Date.parse(a.date) - target) -
                  Math.abs(Date.parse(b.date) - target),
              )[0];
            const pct = baseline
              ? movement(latest.value, baseline.value)
              : null;
            return (
              <span
                className="rounded-xl bg-surface-2 p-3"
                key={period}
                title={
                  baseline
                    ? new Date(baseline.date).toLocaleString()
                    : undefined
                }
              >
                {period === 1 ? "24h" : period + "d"} ·{" "}
                {pct === null
                  ? "Insufficient history"
                  : (pct > 0 ? "+" : "") + pct + "%"}
              </span>
            );
          })}
          <span className="self-center text-xs text-muted">
            Nearest daily snapshot within 12 hours of each target.
          </span>
        </div>
      ) : null}
      {metric === "rap" && points && !error && (
        <div className="mt-4 rounded-xl border border-border p-4 text-sm">
          <h3 className="font-bold">Typical RAP · previous 30 days</h3>
          <p className="mt-1 text-muted">{insight.days} of 30 completed days with positive prices. One reading per day.</p>
          {insight.median === null ? <p className="mt-1">Needs {7-insight.days} more priced {insight.days===6?"day":"days"} to show a median.</p> :
            <p className="mt-1">Median · <strong>{exactValue(insight.median.toString())} gems</strong></p>}
          {range && <p className="mt-2">Typical range · <strong>{exactValue(range.low.toString())}–{exactValue(range.high.toString())} gems</strong><span className="block text-xs text-muted">Central RAP readings from {range.days} of the last 14 completed days. Individual trades can differ.</span></p>}
          {spike && <p className="mt-2 font-semibold text-warning">Latest RAP is at least 50% {spike} its median. Check recent sales before trading.</p>}
        </div>
      )}
      {metric === "rap" && !spike &&
        move !== null &&
        (move >= 5000n || move <= -5000n) && (
          <p className="mt-3 text-sm text-warning">
            Large change over this chart period. Check recent sales before
            relying on RAP.
          </p>
        )}
      {error ? (
        <DataNotice
          title="History unavailable"
          text={error}
          error
          retry={() => setRetry((x) => x + 1)}
        />
      ) : points === null ? (
        <div
          className="mt-6 h-44 animate-pulse rounded-xl bg-surface-2"
          aria-label="Loading history"
        />
      ) : !filtered.length ? (
        <p className="mt-6 rounded-xl border border-dashed border-border p-7 text-center text-sm text-muted">
          Historical data is not available for this variant yet.
        </p>
      ) : (
        <>
          {filtered.length === 1 && (
            <p className="mt-4 text-sm text-muted">
              One recorded observation. A trend will appear once more
              observations are available.
            </p>
          )}
          <div className="mt-5 flex flex-wrap justify-between gap-2 text-xs text-muted">
            {change !== null && (
              <span
                className={
                  move! > 0n
                    ? "font-semibold text-success"
                    : move! < 0n
                      ? "font-semibold text-danger"
                      : "font-semibold"
                }
              >
                Recorded change: {change}
              </span>
            )}
            <span>Low: {exactValue(min.toString())}</span>
            <span>High: {exactValue(max.toString())}</span>
          </div>
          <div
            className="mt-3 h-56 w-full"
            role="img"
            aria-label="Relative value history chart. Exact observations listed below."
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={plotted}
                margin={{ top: 10, right: 12, left: 12, bottom: 6 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="currentColor"
                  opacity={0.08}
                />
                <XAxis
                  dataKey="timestamp"
                  type="number"
                  scale="time"
                  domain={["dataMin", "dataMax"]}
                  tickFormatter={(t) =>
                    new Date(t).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })
                  }
                  tick={{ fontSize: 11, fill: "currentColor" }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={30}
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={max === min ? [50] : [0, 25, 50, 75, 100]}
                  tickFormatter={(p) =>
                    compactValue(
                      (
                        min +
                        ((max - min) * BigInt(Math.round(p))) / 100n
                      ).toString(),
                    )
                  }
                  tick={{ fontSize: 11, fill: "currentColor" }}
                  tickLine={false}
                  axisLine={false}
                  width={65}
                />
                <Tooltip
                  content={({ active, payload }) =>
                    active && payload?.length ? (
                      <div className="rounded-xl border border-border bg-surface p-3 text-xs shadow-card">
                        <p className="text-muted">
                          {new Date(payload[0].payload.date).toLocaleString()}
                        </p>
                        <p className="mt-1 font-semibold">
                          {exactValue(payload[0].payload.value)}
                        </p>
                        <p className="text-muted">{payload[0].payload.basis}</p>
                      </div>
                    ) : null
                  }
                />
                <Line
                  dataKey="position"
                  stroke="#22b8d0"
                  strokeWidth={2.5}
                  type="linear"
                  dot={chart.length <= 10 || plotted.length!==chart.length}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {plotted.length!==chart.length&&<p className="text-xs text-muted">Gaps indicate more than 36 hours between recorded readings.</p>}
          <details className="mt-3 rounded-xl border border-border p-3">
            <summary className="cursor-pointer text-sm font-medium">
              Exact historical observations ({filtered.length})
            </summary>
            <ul className="mt-2 max-h-72 divide-y divide-border overflow-y-auto">
              {filtered.map((p, i) => (
                <li
                  key={i}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                >
                  <span>
                    {new Date(p.date).toLocaleString()} · {p.basis}
                  </span>
                  <strong className="tabular-nums">
                    {exactValue(p.value)}
                  </strong>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </section>
  );
}

export function LiveDetail() {
  const watch = useWatchlist();
  const [share, setShare] = useState("");
  const [manual, setManual] = useState("");
  const slug = useSearchParams().get("slug") ?? "";
  const [page, setPage] = useState<CataloguePage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [chosen, setChosen] = useState<number>();
  const sourceKey = "ps99rap";
  const initialVariant = Number(useSearchParams().get("variant"));
  useEffect(() => {
    let current = true;
    setPage(null);
    setError(null);
    setChosen(initialVariant > 0 ? initialVariant : undefined);
    if (!slug || slug.length > 200) {
      setError("This item link is incomplete or invalid.");
      return;
    }
    loadCatalogue({ slug, limit: 1 })
      .then((r) => {
        if (current) setPage(r);
      })
      .catch((err) => {
        if (current) setError(dataErrorMessage(err));
      });
    return () => {
      current = false;
    };
  }, [slug, retry, initialVariant]);
  const item = page?.items[0];
  const variant =
    item?.variants.find((v) => v.variant.id === chosen) ?? item?.variants[0];
  const variantId = variant?.variant.id;
  useEffect(() => {
    setShare("");
    setManual("");
    if (variantId && item?.item.slug === slug) rememberVariant(variantId);
  }, [variantId, slug, item?.item.slug]);
  async function copyItem() {
    if (!variantId) return;
    const url = new URL("/values/item/", window.location.origin);
    url.searchParams.set("slug", slug);
    url.searchParams.set("variant", String(variantId));
    try {
      await navigator.clipboard.writeText(url.href);
      setShare("Link copied");
      setManual("");
    } catch {
      setManual(url.href);
      setShare("Select and copy the link below.");
    }
  }
  const availableKeys = new Set([
    ...(variant?.market.map((v) => v.source_key) ?? []),
    ...(variant?.community.map((v) => v.source_key) ?? []),
  ]);
  const sources = [...(page?.sources.values() ?? [])].filter((s) =>
    availableKeys.has(s.source_key),
  );
  const source = sources.find((s) => s.source_key === sourceKey);
  const latest = variant?.market.find(
    (v) => v.source_key === source?.source_key,
  );
  const communitySource = sources.find(
    (s) => s.source_key === COMMUNITY_SOURCE,
  );
  const community = variant?.community.find(
    (v) => v.source_key === communitySource?.source_key,
  );
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <Link
          className="inline-flex items-center gap-2 text-sm text-muted hover:text-accent"
          href="/values/"
        >
          <ArrowLeft size={16} />
          Back to values
        </Link>
        {variantId && (
          <button className="market-tab" onClick={copyItem}>
            Copy variant link
          </button>
        )}
      </div>
      {share && (
        <p role="status" className="text-sm text-accent">
          {share}
        </p>
      )}
      {manual && (
        <input
          aria-label="Variant link"
          readOnly
          className="w-full rounded-xl bg-surface p-3"
          value={manual}
          onFocus={(e) => e.target.select()}
        />
      )}
      {error ? (
        <DataNotice
          title="Item unavailable"
          text={error}
          error
          retry={() => setRetry((x) => x + 1)}
        />
      ) : !page ? (
        <LoadingCatalogue count={2} />
      ) : !item ? (
        <DataNotice
          title="Item not published"
          text="This item may not have been imported or published yet. Browse the available catalogue."
        />
      ) : (
        <>
          <section className="grid items-center gap-6 rounded-2xl border border-border bg-surface p-5 sm:grid-cols-[200px_1fr] sm:p-7">
            <div><ItemArt
              large
              image={variant?.image}
              itemName={item.item.display_name}
              category={item.item.game_category}
              variant={variant?.variant.variant_key}
            />
            {variant?.image?.preview && <p className="mt-2 text-xs text-muted">Variant preview · {variant.variant.variant_key.replaceAll("-", " ")}</p>}</div>
            <div>
              <p className="text-sm text-accent">
                {item.item.game_category}
                {item.item.kind ? " · " + item.item.kind : ""}
              </p>
              <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
                {item.item.display_name}
              </h1>
              {item.item.description && (
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  {item.item.description}
                </p>
              )}
              <p className="mt-3 text-sm text-muted">
                {item.item.tradeable === true
                  ? "Tradeable"
                  : item.item.tradeable === false
                    ? "Not tradeable"
                    : ""}
                {item.item.rarity ? item.item.rarity : ""}
              </p>
              {item.variants.length > 1 && item.variants.length <= 12 && (
                <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-3">
                  {item.variants.map((v) => (
                    <button
                      key={v.variant.id}
                      className={
                        "market-tab flex min-w-0 flex-wrap items-center gap-1 text-left !p-1.5 " +
                        (variantId === v.variant.id ? "market-tab-active" : "")
                      }
                      aria-pressed={variantId === v.variant.id}
                      onClick={() => setChosen(v.variant.id)}
                    >
                      {item.item.game_category === "Pets" && (
                        <ItemArt compact category="Pets" variant={v.variant.variant_key} image={v.image} itemName={item.item.display_name} />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block capitalize leading-tight">{v.variant.variant_key.replaceAll("-", " ")}</span>
                        <span className="block text-xs font-normal tabular-nums">
                      {v.zeroRap ? "Unpriced" : compactValue(
                        v.market.find((m) => m.source_key === sourceKey)?.rap
                          ?.value_text,
                      )}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-5 grid items-end gap-3 sm:grid-cols-2">
                {variant && (
                  <WatchButton
                    full
                    watch={watch}
                    rap={latest?.rap?.value_text}
                    id={variant.variant.id}
                    name={item.item.display_name}
                  />
                )}
                <VariantPicker
                  item={item}
                  selected={variant}
                  onChange={setChosen}
                />
              </div>
              <p role="status" className="text-sm text-muted">
                {watch.message}
              </p>
            </div>
          </section>
          <section
            className={
              community
                ? "grid gap-4 sm:grid-cols-3"
                : "grid gap-4 sm:grid-cols-2"
            }
          >
            {[
              {
                label: "Recent average price (RAP)",
                value: latest?.rap?.value_text,
                time: latest?.rap?.fetched_at,
                basis: latest?.rap?.provider_observed_at,
              },
              {
                label: "Staff value record",
                value: community?.value_text,
                time: community?.effective_at,
                basis: null,
              },
              {
                label: "Existence count",
                value: latest?.exists?.value_text,
                time: latest?.exists?.fetched_at,
                basis: latest?.exists?.provider_observed_at,
              },
            ]
              .filter((r) => r.label !== "Staff value record" || community)
              .map(({ label, value, time, basis }) => (
                <div
                  key={label}
                  className="rounded-2xl border border-border bg-surface p-5"
                >
                  <p className="text-sm text-muted">{label}</p>
                  <p className="mt-3 break-all font-display text-2xl font-bold tabular-nums">
                    {value != null && label !== "Existence count" && (
                      <Diamond />
                    )}
                    {variant?.zeroRap && label.startsWith("Recent") ? "Unpriced" : exactValue(value)}
                  </p>
                  {variant?.zeroRap && label.startsWith("Recent") && (
                    <p className="mt-2 text-sm text-muted">
                      The latest reading was zero. This variant is excluded from price calculations until a positive RAP is reported.
                    </p>
                  )}
                  {time && (
                    <p className="mt-3 flex flex-wrap items-center gap-1 text-xs">
                      <Clock size={13} className="text-muted" />
                      <FetchTime
                        time={time}
                        label={
                          label === "Staff value record" ? "Effective" : "Fetched"
                        }
                      />
                    </p>
                  )}
                  {time && label.startsWith("Recent") && <PriceAge time={time} />}
                  {basis && (
                    <p>
                      <FetchTime time={basis} label="Provider observation" />
                    </p>
                  )}
                </div>
              ))}
          </section>
          {variant && <PriceInfo id={variant.variant.id} key={"model"+variant.variant.id}/>}
          {variantId && latest?.rap?.value_text != null && (
            <BoothCheck
              key={"price" + variantId}
              price={latest.rap.value_text}
            />
          )}
          {variantId && <Related key={variantId} item={item} id={variantId} />}
          {(source || communitySource) && variant ? (
            <History
              key={
                variant.variant.id +
                ":" +
                (source?.source_key ?? communitySource?.source_key)
              }
              view={variant}
              source={source}
              communitySource={communitySource}
            />
          ) : (
            <DataNotice
              title="No price data available"
              text="This variant has no recorded price or existence count yet."
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5">
            <p className="text-sm text-muted">Check this item in a trade.</p>
            <Link
              href={
                "/calculator/?slug=" +
                encodeURIComponent(item.item.slug) +
                (variant ? "&variant=" + variant.variant.id : "")
              }
              className="font-semibold text-accent"
            >
              Add to calculator →
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
