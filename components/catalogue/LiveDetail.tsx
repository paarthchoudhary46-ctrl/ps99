"use client";
import { pollMarket } from "./Freshness";
import {
  usePrices,
  priceOf,
  demandOf,
  ValueChange,
  type Estimate,
} from "./PriceInfo";
import { BoothCheck } from "./BoothCheck";
import { Related } from "./Related";
import { rememberVariant, WatchButton, useWatchlist } from "./Watchlist";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ChartNoAxesCombined } from "lucide-react";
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
  DataNotice,
  LoadingCatalogue,
  ItemArt,
  VariantPicker,
  inputClass,
  compactValue,
} from "./Shared";

const dayLabel = (date: string | number) =>
  new Date(date).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
type Metric = "rap" | "exists" | "community" | "value";
type Point = { date: string; value: string; basis: string };
function History({
  estimate,
  view,
  source,
  communitySource,
}: {
  estimate?: Estimate;
  view: VariantView;
  source?: PublicSourceAttribution;
  communitySource?: PublicSourceAttribution;
}) {
  const [metric, setMetric] = useState<Metric>(source ? "rap" : "community");
  const activeSource = metric === "community" ? communitySource : source;
  const [days, setDays] = useState(30);
  const [valueDays, setValueDays] = useState(0);
  const reference = metric === "value" && estimate?.confidence === "Reference";
  const range = reference ? valueDays : days;
  const [points, setPoints] = useState<Point[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    setPoints(null);
    setError(null);
    async function run() {
      if (metric === "value") {
        const history: Point[] = estimate?.locked
          ? []
          : (estimate?.history ?? []).map((h) => ({
              date: h.sampled,
              value: h.amount,
              basis: "Value",
            }));
        const amount = priceOf(estimate);
        if (
          amount &&
          estimate?.updated &&
          !history.some(
            (p) => Date.parse(p.date) === Date.parse(estimate.updated!),
          )
        ) {
          history.unshift({
            date: estimate.updated,
            value: amount,
            basis: "Value",
          });
        }
        if (live) setPoints(history);
        return;
      }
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
            )
              .rows.filter(
                (r) =>
                  metric !== "rap" ||
                  activeSource.source_key !== "ps99rap" ||
                  r.value_text !== "0",
              )
              .map((r: PublicMarketHistoryPoint) => ({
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
    estimate,
    view.market,
    view.community,
    activeSource,
    metric,
    retry,
  ]);
  const filtered =
    points?.filter((p) => !range || Date.parse(p.date) >= Date.now() - range * 86400000) ??
    [];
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
  const chart = ordered.map((p) => ({
    ...p,
    timestamp: Date.parse(p.date),
    position:
      max === min
        ? 50
        : Number(((BigInt(p.value) - min) * 10000n) / (max - min)) / 100,
  }));
  const plotted = chart.flatMap((point, index) => {
    const previous = chart[index - 1];
    return metric !== "community" &&
      !(metric === "value" && estimate?.confidence === "Reference") &&
      previous &&
      Math.floor(point.timestamp / 86400000) -
        Math.floor(previous.timestamp / 86400000) >
        1
      ? [
          {
            ...point,
            timestamp: (point.timestamp + previous.timestamp) / 2,
            position: null,
          },
          point,
        ]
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
            <option value="value" disabled={!priceOf(estimate) && !estimate?.history?.length}>
              Value
            </option>
            <option value="rap" disabled={!source}>
              RAP
            </option>
            <option value="exists" disabled={!source}>
              Existence
            </option>
            {communitySource && (
              <option value="community">Staff history</option>
            )}
          </select>
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {(reference ? [7, 30, 90, 0] : [7, 30, 90]).map((d) => (
          <button
            key={d}
            aria-pressed={range === d}
            className={"market-tab " + (days === d ? "market-tab-active" : "")}
            onClick={() => reference ? setValueDays(d) : setDays(d)}
          >
            {d ? `${d}D` : "All"}
          </button>
        ))}
      </div>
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
          No history yet.
        </p>
      ) : (
        <>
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
                Change {change}
              </span>
            )}
            <span>Low {exactValue(min.toString())}</span>
            <span>High {exactValue(max.toString())}</span>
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
                  ticks={chart
                    .filter(
                      (p, i) =>
                        !i || dayLabel(p.date) !== dayLabel(chart[i - 1].date),
                    )
                    .map((p) => p.timestamp)}
                  domain={["dataMin", "dataMax"]}
                  tickFormatter={(t) =>
                    new Date(t).toLocaleDateString(undefined, {
                      timeZone: "UTC",
                      month: "short",
                      year: !range ? "2-digit" : undefined,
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
                          {dayLabel(payload[0].payload.date)}
                        </p>
                        <p className="mt-1 font-semibold">
                          {exactValue(payload[0].payload.value)}
                        </p>
                      </div>
                    ) : null
                  }
                />
                <Line
                  dataKey="position"
                  stroke="#22b8d0"
                  strokeWidth={2.5}
                  type="linear"
                  dot={chart.length <= 10 || plotted.length !== chart.length}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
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
                  <span>{dayLabel(p.date)}</span>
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
    let seq = 0;
    function fetchItem(background = false) {
      const id = ++seq;
      loadCatalogue({ slug, limit: 1 })
        .then((r) => {
          if (current && id === seq) {
            setPage(r);
            setError(null);
          }
        })
        .catch((err) => {
          if (current && !background && id === seq)
            setError(dataErrorMessage(err));
        });
    }
    fetchItem();
    const stop = pollMarket(() => fetchItem(true));
    return () => {
      stop();
      current = false;
    };
  }, [slug, retry, initialVariant]);
  const item = page?.items[0];
  const variant =
    item?.variants.find((v) => v.variant.id === chosen) ?? item?.variants[0];
  const variantId = variant?.variant.id;
  const prices = usePrices(variantId ? [variantId] : [], true);
  const estimate = variantId ? prices?.rows[variantId] : undefined;
  const amount = priceOf(estimate);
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
            <div>
              <ItemArt
                large
                image={variant?.image}
                itemName={item.item.display_name}
                category={item.item.game_category}
                variant={variant?.variant.variant_key}
              />
              {variant?.image?.preview && (
                <p className="mt-2 text-xs text-muted">
                  Variant preview ·{" "}
                  {variant.variant.variant_key.replaceAll("-", " ")}
                </p>
              )}
            </div>
            <div>
              <p className="text-sm text-accent">
                {item.item.game_category}
                {item.item.kind ? " · " + item.item.kind : ""}
              </p>
              <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
                {item.item.display_name}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <strong
                  className="text-3xl font-bold text-accent tabular-nums"
                  title={estimate?.status ?? exactValue(amount)}
                >
                  <span className="mr-2 text-base">Value</span>
                  {!prices ? "…" : estimate?.status ?? compactValue(amount)}
                </strong>
                <ValueChange row={estimate} />
              </div>
              <dl className="mt-4 grid gap-2 sm:grid-cols-3">
                {[
                  ["Demand", demandOf(estimate)],
                  [
                    "RAP",
                    variant?.zeroRap
                      ? "Unpriced"
                      : exactValue(latest?.rap?.value_text),
                  ],
                  ["Exists", exactValue(latest?.exists?.value_text)],
                ].map(([name, value]) => (
                  <div
                    key={name}
                    className="flex flex-wrap justify-between gap-2 rounded-xl bg-surface-2 p-2 sm:block sm:p-3"
                  >
                    <dt className="text-xs text-muted">{name}</dt>
                    <dd className="sm:mt-1 font-semibold tabular-nums [overflow-wrap:anywhere]">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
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
                {item.item.rarity ? " · " + item.item.rarity : ""}
              </p>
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
          {(source || communitySource) && variant ? (
            <History
              estimate={estimate}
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
          {variantId && latest?.rap?.value_text != null && (
            <BoothCheck
              key={"price" + variantId}
              price={latest.rap.value_text}
            />
          )}
          {variantId && <Related key={variantId} item={item} id={variantId} />}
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
