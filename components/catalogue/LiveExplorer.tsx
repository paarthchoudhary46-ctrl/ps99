"use client";
import { pollMarket } from "./Freshness";
import { usePrices, priceOf, ValueChange, demandOf } from "./PriceInfo";
import { useRecent } from "./Watchlist";
import {
  useWatchlist,
  WatchButton,
  loadWatchlist,
  SinceSaved,
} from "./Watchlist";
import { Diamond, GameArt } from "@/components/ui/GameArt";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Search,
  LayoutGrid,
  List,
  ChevronLeft,
  ChevronRight,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  variantValue,
  COMMUNITY_SOURCE,
  exactValue,
  variantLabel,
  dataErrorMessage,
  detailHref,
  type ItemView,
} from "@/lib/supabase/catalogue-view";
import {
  loadRankedCatalogue,
  MARKET_SOURCE,
  RANKED_PAGE_SIZE,
  SORTS,
  VARIANTS,
  type RankSort,
  type RankedPage,
} from "@/lib/supabase/ranked-catalogue";
import {
  ItemArt,
  LoadingCatalogue,
  DataNotice,
  inputClass,
  compactValue,
} from "./Shared";

const categories = [
  ["All", "", "", "gem"],
  ["Gargantuans", "Pets", "Gargantuan", "giant"],
  ["Titanics", "Pets", "Titanic", "titanic"],
  ["Huges", "Pets", "Huge", "huge"],
  ["Pets", "Pets", "", "cat"],
  ["Eggs", "Eggs", "", "egg"],
  ["Misc", "Misc", "", "chest"],
] as const;

const miscTypes = [
  ["Misc", "All Misc"],
  ["Booths", "Booths"],
  ["Boxes", "Boxes"],
  ["Charms", "Charms"],
  ["Enchants", "Enchants"],
  ["Fruits", "Fruits"],
  ["Hoverboards", "Hoverboards"],
  ["Lootboxes", "Lootboxes"],
  ["MiscItems", "Other items"],
  ["Potions", "Potions"],
  ["Seeds", "Seeds"],
  ["Ultimates", "Ultimates"],
  ["XPPotions", "XP potions"],
] as const;
const variantNames = [
  "Default variant",
  "All variants",
  "Normal",
  "Golden",
  "Rainbow",
  "Shiny",
  "Golden shiny",
  "Rainbow shiny",
];
import { parseBudget } from "@/lib/gem-budget";
export function LiveExplorer({
  collection = "",
  petKind = "",
  defaultVariant = "",
}: {
  collection?: string;
  petKind?: string;
  defaultVariant?: string;
}) {
  const params = useSearchParams(),
    router = useRouter();
  const search = (params.get("search") ?? "").slice(0, 80),
    category = (params.get("category") ?? collection).slice(0, 100),
    kind = (params.get("kind") ?? petKind).slice(0, 100);
  const rawVariant = params.get("variant") ?? defaultVariant,
    variant = VARIANTS.includes(rawVariant as (typeof VARIANTS)[number])
      ? rawVariant
      : "";
  const watch = useWatchlist(),
    saved = params.get("saved") === "1";
  const historyList = useRecent();
  const recent = !saved && params.get("recent") === "1";
  const privateList = saved || recent;
  const savedKey = recent
    ? historyList.ids.join(",")
    : saved
      ? watch.ids.join(",")
      : "";
  const rawBudget = params.get("budget") ?? "";
  const budget =
    !privateList && /^[0-9]{1,20}$/.test(rawBudget) ? rawBudget : "";
  const [draft, setDraft] = useState(budget);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setDraft(budget);
    setInvalid(false);
  }, [budget, privateList]);
  const rawSort = params.get("sort") ?? "rap-desc",
    sort = budget
      ? "rap-asc"
      : SORTS.includes(rawSort as RankSort)
        ? (rawSort as RankSort)
        : "rap-desc";
  const rawPage = Number(params.get("page") ?? 1),
    pageNo = privateList
      ? 1
      : Number.isSafeInteger(rawPage) && rawPage >= 1 && rawPage <= 834
        ? rawPage
        : 1;
  const [term, setTerm] = useState(search),
    [view, setView] = useState<"grid" | "table">("grid"),
    [page, setPage] = useState<RankedPage | null>(null),
    [error, setError] = useState<string | null>(null),
    [retry, setRetry] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => setTerm(search), [search]);
  useEffect(() => {
    if (params.get("focus") === "search") input.current?.focus();
  }, [params]);
  useEffect(() => {
    let active = true;
    setPage(null);
    setError(null);
    let seq = 0;
    function fetchPage(background = false) {
      const id = ++seq;
      const request = privateList
        ? loadWatchlist(savedKey ? savedKey.split(",").map(Number) : [])
        : loadRankedCatalogue({
            search,
            category,
            kind,
            variant,
            sort,
            offset: (pageNo - 1) * RANKED_PAGE_SIZE,
            limit: RANKED_PAGE_SIZE + (budget ? 1 : 0),
          });
      request
        .then((p) => {
          if (active && id === seq) {
            setPage(p);
            setError(null);
          }
        })
        .catch((e) => {
          if (active && !background && id === seq)
            setError(dataErrorMessage(e));
        });
    }
    fetchPage();
    const stop = pollMarket(() => fetchPage(true));
    return () => {
      stop();
      active = false;
    };
  }, [
    search,
    category,
    kind,
    variant,
    sort,
    pageNo,
    retry,
    privateList,
    savedKey,
    budget,
  ]);
  function apply(p: Record<string, string | number>) {
    const q = new URLSearchParams();
    Object.entries({
      search,
      category,
      kind,
      variant,
      sort,
      budget,
      page: 1,
      ...p,
    }).forEach(([k, v]) => {
      if (
        v &&
        !(k === "page" && v === 1) &&
        !(k === "sort" && v === "rap-desc")
      )
        q.set(k, String(v));
    });
    router.replace("/values/" + (q.size ? "?" + q.toString() : ""), {
      scroll: false,
    });
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseBudget(draft);
    if (value === null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setDraft(value);
    apply({ search: term.trim(), budget: value });
  }
  const rows = page?.items ?? [],
    lastPage = Math.max(1, Math.ceil((page?.total ?? 0) / RANKED_PAGE_SIZE));
  const get = (i: ItemView, m: "rap" | "exists" | "community") =>
    variantValue(
      i.variants[0],
      m === "community" ? COMMUNITY_SOURCE : MARKET_SOURCE,
      m,
    );
  const matches = budget
    ? rows.filter((i) => {
        const price = get(i, "rap");
        return price !== null && BigInt(price) <= BigInt(budget);
      })
    : rows;
  const items = matches.slice(0, RANKED_PAGE_SIZE);
  const hasNext = budget
    ? matches.length > RANKED_PAGE_SIZE
    : pageNo < lastPage;
  const estimates = usePrices(items.map((i) => i.variants[0].variant.id));
  const model = (i: ItemView) => estimates?.rows[i.variants[0].variant.id];
  const valueText = (i: ItemView) =>
    estimates ? compactValue(priceOf(model(i))) : "…";
  const counts = items.some((i) => get(i, "exists") !== null);
  const star = (i: ItemView) => (
    <WatchButton
      watch={watch}
      rap={get(i, "rap")}
      id={i.variants[0].variant.id}
      name={i.item.display_name}
    />
  );
  const inMisc = miscTypes.some(([key]) => key === category);
  const selected = categories.findIndex(
    ([, c, k]) => c === (inMisc ? "Misc" : category) && kind === k,
  );
  function choose(index: number) {
    const [, category, kind] = categories[index];
    apply({ category, kind, variant: variant === "all" ? "all" : "" });
  }
  const href = (i: ItemView) =>
    detailHref(i.item.slug) +
    (i.variants[0] ? "&variant=" + i.variants[0].variant.id : "");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          className={"market-tab " + (!privateList ? "market-tab-active" : "")}
          aria-pressed={!privateList}
          onClick={() => apply({ page: pageNo })}
        >
          Catalogue
        </button>
        <button
          className={"market-tab " + (saved ? "market-tab-active" : "")}
          aria-pressed={saved}
          onClick={() => apply({ saved: 1 })}
        >
          <Star size={16} className="mr-2 inline" />
          Watchlist ({watch.ids.length})
        </button>
        <button
          className={"market-tab " + (recent ? "market-tab-active" : "")}
          aria-pressed={recent}
          onClick={() => apply({ recent: 1 })}
        >
          Recently viewed
        </button>
        {!privateList &&
          (search ||
            category ||
            kind ||
            variant ||
            budget ||
            draft ||
            term ||
            sort !== "rap-desc" ||
            pageNo > 1) && (
            <button
              className="ml-auto text-sm font-semibold text-accent"
              onClick={() => {
                setInvalid(false);
                setTerm("");
                setDraft("");
                router.replace("/values/", { scroll: false });
              }}
            >
              Reset filters
            </button>
          )}
        <span className="text-sm text-muted" role="status">
          {watch.message}
        </span>
      </div>
      <div
        className={
          privateList
            ? ""
            : "lg:grid lg:grid-cols-[204px_minmax(0,1fr)] xl:grid-cols-[236px_minmax(0,1fr)] lg:gap-6"
        }
      >
        {!privateList && (
          <aside aria-label="Categories" className="hidden lg:block">
            <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto space-y-2.5 p-1">
              {categories.map(([label, , , icon], idx) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={idx === selected}
                  className={
                    "flex w-full items-center gap-3 rounded-xl border px-3 xl:px-4 py-3 text-left text-lg font-bold tracking-tight transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent " +
                    (idx === selected
                      ? "border-primary bg-gradient-to-br from-primary to-primary-hover text-white shadow-md"
                      : "border-border bg-surface text-foreground hover:border-accent/60 hover:bg-surface-2")
                  }
                  onClick={() => choose(idx)}
                >
                  <GameArt name={icon} className="h-7 w-7 shrink-0 object-contain" />
                  {label}
                </button>
              ))}
            </div>
          </aside>
        )}
        <div className="min-w-0 space-y-4">
          {recent ? (
            <div className="flex flex-wrap gap-3 justify-between text-sm text-muted">
              Last 18 variants viewed in this browser.
              {historyList.ids.length > 0 && (
                <button className="text-accent" onClick={historyList.clear}>
                  Clear history
                </button>
              )}
            </div>
          ) : saved ? (
            <p className="text-sm text-muted">
              Up to 36 variants saved on this browser. Prices update when you
              open this list.
            </p>
          ) : (
            <div className="market-toolbar rounded-2xl border border-border bg-surface p-4 sm:p-5">
              <form
                onSubmit={submit}
                role="search"
                className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_12rem_auto]"
              >
                <label className="relative col-span-2 sm:col-span-1 flex-1 min-w-0">
                  <span className="sr-only">Search pets and items</span>
                  <Search
                    size={19}
                    className="absolute left-3 top-3.5 text-muted"
                  />
                  <input
                    ref={input}
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                    maxLength={80}
                    className={inputClass + " pl-10"}
                    placeholder="Find a pet or item…"
                  />
                </label>
                <label className="relative">
                  <span className="absolute left-3 top-3">
                    <Diamond />
                  </span>
                  <input
                    aria-label="Max RAP in gems"
                    placeholder="Max RAP · 2.5M"
                    maxLength={32}
                    aria-invalid={invalid}
                    className={inputClass + " pl-10"}
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      setInvalid(false);
                    }}
                  />
                </label>
                <Button type="submit" className="h-11">
                  Search
                </Button>
              </form>
              {invalid && (
                <p className="mt-2 text-sm text-danger" role="alert">
                  Enter a whole gem amount up to 20 digits, such as 25,000 or
                  2.5M.
                </p>
              )}
              <details open={!!budget} className="mt-3">
                <summary className="cursor-pointer text-sm font-semibold text-muted hover:text-accent">
                  RAP budgets & shortcuts
                </summary>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-muted">Gem budget</span>
                  {["1000000", "10000000", "100000000", "1000000000"].map(
                    (n, index) => (
                      <button
                        key={n}
                        className={
                          "market-tab " +
                          (budget === n ? "market-tab-active" : "")
                        }
                        onClick={() => {
                          setInvalid(false);
                          setDraft(n);
                          apply({ budget: n, search: term.trim() });
                        }}
                      >
                        {["1M", "10M", "100M", "1B"][index]}
                      </button>
                    ),
                  )}
                  {budget && (
                    <button
                      className="text-accent"
                      onClick={() => apply({ budget: "", sort: "rap-desc" })}
                    >
                      Clear budget
                    </button>
                  )}
                  <Link
                    className="ml-auto font-semibold text-accent"
                    href="/values/?category=Pets&kind=Huge&variant=normal&sort=rap-asc"
                  >
                    Cheapest Huges →
                  </Link>
                </div>
                <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold text-accent">
                  <Link href="/values/?category=Pets&kind=Titanic&variant=normal&sort=rap-asc">
                    Cheapest Titanics →
                  </Link>
                  <Link href="/tools/market/">Market movers →</Link>
                  <Link href="/tools/alerts/">Price alerts →</Link>
                </div>
              </details>
              {budget && (
                <p className="mt-2 text-sm text-muted">
                  Up to {exactValue(budget)} gems by RAP · Cheapest first ·
                  Actual sale prices may differ.
                </p>
              )}
              <div className={"mt-3 grid grid-cols-2 gap-2 [&_select]:min-w-0 [&_select]:max-w-full " + (inMisc ? "sm:grid-cols-4 lg:grid-cols-3" : "sm:grid-cols-3 lg:grid-cols-2")}>
                <label className={"min-w-0 text-xs font-medium text-muted lg:hidden " + (inMisc ? "" : "col-span-2 sm:col-span-1")}>
                  Category
                  <select
                    className={inputClass + " mt-1"}
                    value={selected}
                    onChange={(e) => choose(Number(e.target.value))}
                  >
                    {selected < 0 && (
                      <option value="-1">{kind || category}</option>
                    )}
                    {categories.map(([label], idx) => (
                      <option value={idx} key={label}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                {inMisc && (
                  <label className="min-w-0 text-xs font-medium text-muted">
                    Item type
                    <select className={inputClass + " mt-1"} value={category}
                      onChange={e => apply({category:e.target.value,kind:"",variant:variant==="all"?"all":""})}>
                      {miscTypes.map(([key,label]) => <option key={key} value={key}>{label}</option>)}
                    </select>
                  </label>
                )}
                <label className="min-w-0 text-xs font-medium text-muted">
                  Variant
                  <select
                    value={variant}
                    onChange={(e) => apply({ variant: e.target.value })}
                    className={inputClass + " mt-1"}
                  >
                    {VARIANTS.map((v, i) => (
                      <option key={v} value={v}>
                        {variantNames[i]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="min-w-0 text-xs font-medium text-muted">
                  Sort by
                  <select
                    disabled={!!budget}
                    value={sort}
                    onChange={(e) => apply({ sort: e.target.value })}
                    className={inputClass + " mt-1"}
                  >
                    <option value="rap-desc">Highest RAP</option>
                    <option value="rap-asc">Lowest RAP</option>
                    <option value="exists-desc">Most copies</option>
                    <option value="exists-asc">Fewest copies</option>
                    <option value="name">Name A–Z</option>
                  </select>
                </label>
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted" aria-live="polite">
              {page && budget ? (
                items.length + " matches on this page"
              ) : page ? (
                page.total ? (
                  <>
                    <strong className="text-foreground">
                      {page.total.toLocaleString()}{" "}
                      {page.total === 1 ? "item" : "items"}
                    </strong>{" "}
                    · {((pageNo - 1) * RANKED_PAGE_SIZE + 1).toLocaleString()}–
                    {Math.min(
                      pageNo * RANKED_PAGE_SIZE,
                      page.total,
                    ).toLocaleString()}
                  </>
                ) : (
                  "No results"
                )
              ) : error ? (
                "Unable to load"
              ) : (
                "Loading items…"
              )}
            </p>
            <div className="flex gap-1 rounded-xl border border-border bg-surface p-1">
              <button
                onClick={() => setView("table")}
                aria-label="List view"
                aria-pressed={view === "table"}
                className={
                  "rounded-lg p-2 " +
                  (view === "table" ? "bg-accent/15 text-accent" : "text-muted")
                }
              >
                <List size={18} />
              </button>
              <button
                onClick={() => setView("grid")}
                aria-label="Grid view"
                aria-pressed={view === "grid"}
                className={
                  "rounded-lg p-2 " +
                  (view === "grid" ? "bg-accent/15 text-accent" : "text-muted")
                }
              >
                <LayoutGrid size={18} />
              </button>
            </div>
          </div>
          {saved && watch.ids.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Link href="/tools/alerts/" className="market-tab">
                Set price alerts
              </Link>
              <Link
                href={
                  "/tools/compare/?variant=" + watch.ids.slice(0, 4).join(",")
                }
                className="market-tab"
              >
                Compare {Math.min(4, watch.ids.length)} most recent
              </Link>
              <Link href="/tools/inventory/" className="market-tab">
                My portfolio
              </Link>
            </div>
          )}
          {estimates?.failed && (
            <p role="status" className="text-sm text-warning">
              Values temporarily unavailable.
            </p>
          )}
          {error ? (
            <DataNotice
              title="Values unavailable"
              text={error}
              error
              retry={() => setRetry((x) => x + 1)}
            />
          ) : !page ? (
            <LoadingCatalogue />
          ) : !items.length && recent ? (
            <DataNotice
              title="No recent items"
              text="Open an item from the catalogue to see it here."
            />
          ) : !items.length && saved ? (
            <DataNotice
              title="No visible favourites"
              text="Select the star on any item to save its variant here."
            />
          ) : !items.length ? (
            <DataNotice
              title="No matching items"
              text="Try a different search or variant."
              retry={() =>
                apply({
                  budget: "",
                  search: "",
                  category: "",
                  kind: "",
                  variant: "",
                  sort: "rap-desc",
                })
              }
            />
          ) : view === "table" ? (
            <div className="overflow-hidden rounded-2xl border border-border bg-surface">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead className="bg-surface-2/70 text-xs text-muted">
                    <tr>
                      <th className="p-4 font-semibold">Item</th>
                      <th className="px-3 py-3 text-right font-bold text-accent">
                        Value
                      </th>
                      <th className="px-3 py-3 text-right font-semibold">
                        <button
                          disabled={privateList || !!budget}
                          className="hover:text-accent"
                          onClick={() =>
                            apply({
                              sort:
                                sort === "rap-desc" ? "rap-asc" : "rap-desc",
                            })
                          }
                        >
                          RAP{" "}
                          {sort === "rap-desc"
                            ? "↓"
                            : sort === "rap-asc"
                              ? "↑"
                              : ""}
                        </button>
                      </th>
                      {counts && (
                        <th className="px-3 py-3 text-right font-semibold">
                          <button
                            disabled={privateList || !!budget}
                            className="hover:text-accent"
                            onClick={() =>
                              apply({
                                sort:
                                  sort === "exists-desc"
                                    ? "exists-asc"
                                    : "exists-desc",
                              })
                            }
                          >
                            Exists{" "}
                            {sort === "exists-desc"
                              ? "↓"
                              : sort === "exists-asc"
                                ? "↑"
                                : ""}
                          </button>
                        </th>
                      )}
                      <th className="p-3">
                        <span className="sr-only">Watchlist</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {items.map((i) => {
                      const v = i.variants[0];
                      return (
                        <tr
                          key={v.variant.id}
                          className="group transition-colors hover:bg-surface-2/60"
                        >
                          <th className="p-3 font-normal">
                            <Link
                              href={href(i)}
                              className="flex items-center gap-3"
                            >
                              <ItemArt
                                image={v?.image}
                                itemName={i.item.display_name}
                                category={i.item.game_category}
                                variant={v?.variant.variant_key}
                                compact
                              />
                              <span className="min-w-0">
                                <span className="block font-semibold group-hover:text-accent">
                                  {i.item.display_name}
                                </span>
                                <span className="text-xs text-muted">
                                  {i.item.kind || i.item.game_category} ·{" "}
                                  {v ? variantLabel(v.variant) : "—"}
                                </span>
                              </span>
                            </Link>
                          </th>
                          <td
                            className="px-3 text-right tabular-nums"
                            title={exactValue(priceOf(model(i)))}
                          >
                            <strong className="text-base text-accent">
                              {valueText(i)}
                            </strong>
                            <div>
                              <ValueChange row={model(i)} />
                            </div>
                          </td>
                          <td
                            className="px-3 text-right font-semibold tabular-nums"
                            title={exactValue(get(i, "rap"))}
                          >
                            {v?.zeroRap
                              ? "Unpriced"
                              : compactValue(get(i, "rap"))}
                            {saved && (
                              <SinceSaved
                                base={watch.bases[v.variant.id]}
                                price={get(i, "rap")}
                              />
                            )}
                          </td>
                          {counts && (
                            <td
                              className="px-3 text-right tabular-nums"
                              title={exactValue(get(i, "exists"))}
                            >
                              {compactValue(get(i, "exists"))}
                            </td>
                          )}
                          <td className="p-3 text-muted">{star(i)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {items.map((i) => {
                const v = i.variants[0];
                return (
                  <article key={v.variant.id} className="relative min-w-0">
                    <div className="absolute right-2 top-2 z-10">{star(i)}</div>
                    <Link
                      href={href(i)}
                      className="flex h-full flex-col group market-item rounded-2xl border border-border bg-surface p-2 transition hover:-translate-y-1 hover:border-accent/60 sm:p-3"
                    >
                      <div className="flex items-center justify-center rounded-xl bg-[radial-gradient(ellipse_at_center,rgb(var(--ps-accent)/0.14),rgb(var(--ps-surface-2)/0.45))] p-2 [&>*]:max-w-[132px]">
                        <ItemArt
                          large
                          image={v?.image}
                          itemName={i.item.display_name}
                          category={i.item.game_category}
                          variant={v?.variant.variant_key}
                        />
                      </div>
                      <div className="flex-1 px-1 py-3">
                        <h3 className="text-sm sm:text-base font-bold leading-snug group-hover:text-accent [overflow-wrap:anywhere]">
                          {i.item.display_name}
                        </h3>
                        <p className={"mt-1 text-[11px] font-bold uppercase tracking-wider " +
                          (v.variant.variant_key.includes("rainbow") ? "text-success" :
                           v.variant.variant_key.includes("golden") ? "text-warning" :
                           v.variant.variant_key.includes("shiny") ? "text-accent" : "text-muted")}>
                          {variantLabel(v.variant)}
                        </p>
                      </div>
                      <dl className="px-1 text-xs tabular-nums">
                        <div className="border-t border-dashed border-border pt-2">
                          <dt className="font-semibold text-muted">Value</dt>
                          <dd className="flex flex-wrap items-center justify-between gap-1">
                            <strong
                              className="text-2xl sm:text-[1.7rem] tracking-tight"
                              title={exactValue(priceOf(model(i)))}
                            >
                              {valueText(i)}
                            </strong>
                            <ValueChange row={model(i)} />
                          </dd>
                        </div>
                        {demandOf(model(i)) !== "—" && (
                          <div className="mt-1 font-bold text-warning">
                            <dt className="sr-only">Demand</dt>
                            <dd>{demandOf(model(i))}</dd>
                          </div>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-x-1 border-t border-border pt-2 pb-1 font-semibold">
                          <dt className="text-muted">RAP</dt>
                          <dd title={exactValue(get(i, "rap"))}>
                            {v.zeroRap
                              ? "Unpriced"
                              : compactValue(get(i, "rap"))}
                            {saved && (
                              <SinceSaved
                                base={watch.bases[v.variant.id]}
                                price={get(i, "rap")}
                              />
                            )}
                          </dd>
                        </div>
                        {counts && (
                          <div className="flex flex-wrap items-center gap-x-1 pb-1">
                            <dt className="text-muted">Exists</dt>
                            <dd title={exactValue(get(i, "exists"))}>
                              {compactValue(get(i, "exists"))}
                            </dd>
                          </div>
                        )}
                      </dl>
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
          {!privateList && (
            <div className="flex items-center justify-between gap-2">
              <Button
                variant="secondary"
                disabled={pageNo === 1 || !page}
                onClick={() => {
                  apply({ page: pageNo - 1 });
                  window.scrollTo({ top: 0, behavior: "instant" });
                }}
              >
                <ChevronLeft size={16} />
                Previous
              </Button>
              <span className="text-xs text-muted">
                Page {pageNo}
                {!budget && " of " + lastPage}
              </span>
              <Button
                variant="secondary"
                disabled={!page || !hasNext}
                onClick={() => {
                  apply({ page: pageNo + 1 });
                  window.scrollTo({ top: 0, behavior: "instant" });
                }}
              >
                Next
                <ChevronRight size={16} />
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
