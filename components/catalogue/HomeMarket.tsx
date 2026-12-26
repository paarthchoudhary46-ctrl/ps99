"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Star } from "lucide-react";
import { Diamond, GameArt } from "@/components/ui/GameArt";
import { loadRankedCatalogue, MARKET_SOURCE, type RankedPage, type RankSort } from "@/lib/supabase/ranked-catalogue";
import { detailHref, variantValue, exactValue, variantLabel } from "@/lib/supabase/catalogue-view";
import { ItemArt, compactValue } from "./Shared";
import { useWatchlist, WatchButton } from "./Watchlist";
import { usePrices, priceOf, ValueChange } from "./PriceInfo";
import { pollMarket } from "./Freshness";

const groups = [["", "All pets", "cat"], ["Huge", "Huge", "huge"], ["Titanic", "Titanic", "titanic"], ["Gargantuan", "Gargantuan", "giant"]] as const;
const limit = 10;

export function HomeMarket() {
  const [kind, setKind] = useState("");
  const [variant, setVariant] = useState("");
  const [sort, setSort] = useState<RankSort>("rap-desc");
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState<RankedPage>();
  const [error, setError] = useState(false);
  const [retry, refresh] = useState(0);
  const watch = useWatchlist();
  const prices = usePrices(page?.items.map(i => i.variants[0].variant.id) ?? []);

  useEffect(() => {
    let active = true;
    let request = 0;
    setPage(undefined);
    setError(false);
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    async function read(retrying = false) {
      clearTimeout(retryTimer);
      const current = ++request;
      try {
        const result = await loadRankedCatalogue({ category: "Pets", kind, variant, sort, offset, limit });
        if (!active || current !== request) return;
        setPage(result);
        setError(false);
      } catch {
        if (!active || current !== request) return;
        if (retrying) setError(true);
        else retryTimer = setTimeout(() => void read(true), 1200);
      }
    }
    void read();
    const stop = pollMarket(read);
    return () => { active = false; clearTimeout(retryTimer); stop(); };
  }, [kind, variant, sort, offset, retry]);

  return (
    <section className="mt-7" aria-labelledby="pets-heading">
      <div className="flex items-center justify-between gap-2">
        <h2 id="pets-heading" className="text-xl font-bold tracking-tight sm:text-2xl">Pet value list</h2>
        <Link className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline" href="/values/">All values <ArrowRight size={16}/></Link>
      </div>
      <div className="my-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex max-w-full gap-1.5 overflow-auto" aria-label="Pet size" role="group">
          {groups.map(([key, label, art]) => (
            <button key={key} type="button" aria-pressed={kind === key}
              className={"flex shrink-0 items-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors sm:px-3 sm:text-sm " +
                (kind === key ? "border-primary bg-primary text-white" : "border-border bg-surface hover:border-accent")}
              onClick={() => { setKind(key); setOffset(0); }}>
              <GameArt name={art} className="hidden h-6 w-6 object-contain sm:block"/>{label}
            </button>
          ))}
        </div>
        <div className="flex max-w-full gap-2 text-sm">
          <select aria-label="Variant" className="min-w-0 rounded-xl border border-border bg-surface px-2 py-2" value={variant}
            onChange={e => { setVariant(e.target.value); setOffset(0); }}>
            <option value="">Default variant</option>
            <option value="all">All variants</option>
            <option value="normal">Normal</option>
            <option value="golden">Golden</option>
            <option value="rainbow">Rainbow</option>
            <option value="shiny">Shiny</option>
            <option value="golden-shiny">Golden shiny</option>
            <option value="rainbow-shiny">Rainbow shiny</option>
          </select>
          <select aria-label="Sort pets" className="min-w-0 rounded-xl border border-border bg-surface px-2 py-2" value={sort}
            onChange={e => { setSort(e.target.value as RankSort); setOffset(0); }}>
            <option value="rap-desc">Highest RAP</option>
            <option value="rap-asc">Lowest RAP</option>
            <option value="exists-asc">Fewest exist</option>
            <option value="exists-desc">Most exist</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>
      </div>
      {error && <p role="alert" className="my-3 text-sm">{page ? "Showing the last loaded prices. Refresh failed." : "Prices couldn’t load."} <button className="text-accent underline" onClick={() => refresh(n => n+1)}>Retry</button></p>}
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full min-w-[290px] text-left text-xs tabular-nums sm:text-sm" aria-label="Pet prices" aria-busy={!page && !error}>
          <thead className="bg-surface-2 text-xs font-semibold text-muted">
            <tr>
              <th className="py-3 pl-3 sm:pl-5">Pet</th>
              <th className="pr-2 text-right sm:pr-5">Value</th>
              <th className="pr-2 text-right sm:pr-5">RAP</th>
              <th className="hidden pr-5 text-right sm:table-cell">Exists</th>
              <th className="w-11 text-center sm:w-24"><Star size={15} className="mx-auto sm:hidden"/><span className="sr-only sm:not-sr-only">Watchlist</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {!page && !error && Array.from({length:5}, (_, i) => <tr key={i}><td colSpan={5} className="p-4"><div className="h-9 animate-pulse rounded-lg bg-surface-2"/></td></tr>)}
            {page?.items.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-muted">No pets match these filters.</td></tr>}
            {page?.items.map(({item, variants}, index) => {
              const v = variants[0];
              const id = v.variant.id;
              const rap = variantValue(v, MARKET_SOURCE, "rap");
              const exists = variantValue(v, MARKET_SOURCE, "exists");
              const estimate = prices?.rows[id];
              const value = priceOf(estimate);
              const href = detailHref(item.slug) + "&variant=" + id;
              return (
                <tr key={id} className="transition-colors hover:bg-surface-2/60">
                  <td className="px-2 sm:px-5">
                    <Link className="flex items-center gap-1.5 py-2 hover:text-accent sm:gap-4" href={href} prefetch={false}>
                      <span className="hidden w-5 text-center font-medium text-muted md:block">{offset + index + 1}</span>
                      <ItemArt compact image={v.image} itemName={item.display_name} category="Pets" variant={v.variant.variant_key}/>
                      <span className="min-w-0 break-words font-semibold">{item.display_name}
                        <span className="block text-[11px] font-normal text-muted sm:text-xs">{variantLabel(v.variant)}<span className="sm:hidden"> · {compactValue(exists)} exist</span></span>
                      </span>
                    </Link>
                  </td>
                  <td className="pr-2 text-right font-bold sm:pr-5" title={exactValue(value)}>
                    <span className="hidden pr-2 lg:inline"><ValueChange row={estimate}/></span>
                    {prices ? estimate?.status ?? compactValue(value) : "…"}
                  </td>
                  <td className="whitespace-nowrap pr-2 text-right font-bold text-accent sm:pr-5" title={exactValue(rap)}>
                    <span className="hidden sm:inline"><Diamond/></span>{compactValue(rap)}
                  </td>
                  <td className="hidden pr-5 text-right text-muted sm:table-cell">{exactValue(exists)}</td>
                  <td className="text-center"><WatchButton watch={watch} id={id} rap={rap} name={item.display_name}/></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted sm:text-sm">
        <span role="status">{watch.message || (page?.total ? (offset + 1) + "–" + (offset + page.items.length) + " of " + page.total.toLocaleString("en-US") : "")}</span>
        <div className="flex gap-2">
          <button className="market-tab disabled:opacity-40" aria-label="Previous pets" disabled={!page || !offset} onClick={() => setOffset(offset-limit)}><ChevronLeft size={17}/></button>
          <button className="market-tab disabled:opacity-40" aria-label="Next pets" disabled={page?.nextCursor == null} onClick={() => setOffset(offset+limit)}><ChevronRight size={17}/></button>
        </div>
      </div>
    </section>
  );
}
