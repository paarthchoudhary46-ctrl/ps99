import { TradeCard } from '@/components/catalogue/TradeCard';
import tiles from '@/components/catalogue/TradeCard.module.css';
import type { ReactNode } from "react";
import { priceOf, type Estimate } from "@/components/catalogue/PriceInfo";
import { ArrowRight, Plus, X, Sparkles } from "lucide-react";
import {
  compactValue,
  inputClass,
} from "@/components/catalogue/Shared";
import { Diamond, GameArt } from "@/components/ui/GameArt";
import {
  variantLabel,
  variantValue,
  type ItemView,
} from "@/lib/supabase/catalogue-view";
import { type OfferSide } from "@/lib/trade-link";
import { parseBudget } from "@/lib/gem-budget";
import { validQuantity } from "@/lib/supabase/trade-math";

export function lookup(items: ItemView[], id: number) {
  const item = items.find((i) => i.variants.some((v) => v.variant.id === id));
  const v = item?.variants.find((v) => v.variant.id === id);
  if (!item || !v) return null;
  const name = item.item.display_name;
  const prefix = ["normal", "base"].includes(v.variant.variant_key)
    ? ""
    : variantLabel(v.variant) + " ";
  return {
    v,
    name,
    label: prefix + name,
    category: item.item.game_category,
    rap: variantValue(v, "ps99rap", "rap"),
  };
}
export function describe(s: OfferSide, items: ItemView[]) {
  return (
    [
      ...s.items.map(({ id, qty }) => qty + "× " + lookup(items, id)?.label),
      ...(s.gems === "0"
        ? []
        : [compactValue(s.gems) + " gems"]),
    ].join(", ") || "Open to offers"
  );
}
type Editor = {
  update: (n: number, side: OfferSide) => void;
  pick: (n: number) => void;
};
export function Offer({
  sides,
  items,
  editor,
  request,
  prices,
  intentSelected,
}: {
  request?: ReactNode;
  prices?: Record<number, Estimate>;
  intentSelected?: boolean;
  sides: OfferSide[];
  items: ItemView[];
  editor?: Editor;
}) {
  return (
    <div className={editor ? "relative grid gap-6 md:grid-cols-2" : "relative grid gap-3 md:grid-cols-2 md:gap-5"}>
      {sides.map((s, n) => {
        const gems = parseBudget(s.gems);
        const open = n === 1 && !s.items.length && (!gems || gems === "0");
        const lines = s.items.map((line) => ({
          ...line,
          pet: lookup(items, line.id),
        }));
        const known = lines.every((l) => l.pet?.rap && l.pet.rap !== "0");
        const total =
          known && gems !== null
            ? lines.reduce(
                (sum, l) => sum + BigInt(l.pet!.rap!) * BigInt(l.qty),
                BigInt(gems || 0),
              )
            : null;
        const value = lines.reduce<bigint|null>((sum,line)=>{
          const amount=priceOf(prices?.[line.id]);
          return sum!==null && amount && /^[1-9]\d*$/.test(amount)
            ? sum+BigInt(amount)*BigInt(line.qty) : null;
        },BigInt(gems||0));
        const title = n ? "Requesting" : "Offering";
        return (
          <section
            key={n}
            aria-label={title}
            className={
              (editor ? "min-w-0 rounded-2xl border p-3 sm:p-4 " : "min-w-0 rounded-xl border px-3 py-2 text-sm ") +
              (n
                ? "border-violet-400/30 bg-violet-400/5"
                : "border-cyan-400/25 bg-sky-400/5")
            }
          >
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 font-bold">
                <Sparkles
                  size={16}
                  className={n ? "text-violet-400" : "text-accent"}
                />
                {title}
              </h3>
              <div className="flex flex-wrap items-center gap-1">
              {!editor && lines.length>0 && value!==null && (
                <span className="rounded-lg bg-amber-400/10 px-2 py-1 text-xs font-bold text-amber-700 dark:text-amber-300"
                  title={value.toLocaleString("en-US")}>
                  {compactValue(value.toString())} Value
                </span>
              )}
              {!open && (
                <span
                  className="flex items-center gap-1 rounded-lg bg-surface px-2 py-1 text-xs font-bold text-muted"
                  title={total?.toLocaleString("en-US")}
                >
                  {total === null ? (
                    "Incomplete RAP"
                  ) : (
                    <>
                      <Diamond />
                      {compactValue(total.toString())} RAP
                    </>
                  )}
                </span>
              )}
              </div>
            </div>
            <div className={tiles.grid}>
              {n===1 && !editor && request}
              {open && (editor ? !intentSelected : !request) && (
                <div className={tiles.action+" border border-violet-400/40 bg-violet-400/10"}>
                  <GameArt name="present" className="w-16"/>Open to offers
                </div>
              )}
              {lines.map(({id,qty,pet})=>(
                <TradeCard key={id} name={pet?.name??"Unavailable"} category={pet?.category}
                  variant={pet?.v} quantity={qty} estimate={prices?.[id]} loading={!prices}
                  remove={editor && (
                    <button aria-label={"Remove "+pet?.label}
                      onClick={()=>editor.update(n,{...s,items:s.items.filter(l=>l.id!==id)})}>
                      <X size={16}/>
                    </button>
                  )}>
                  {editor && (
                    <label className="flex min-w-0 items-center pl-2 text-xs font-semibold">
                      Qty
                      <input aria-label={"Quantity of "+pet?.label} type="number" min={1} max={1000000}
                        value={qty||""} onChange={e=>{
                          const q=Number(e.target.value);
                          if (!q || validQuantity(q)) editor.update(n,{
                            ...s,items:s.items.map(l=>l.id===id?{id,qty:q}:l)
                          });
                        }}/>
                    </label>
                  )}
                </TradeCard>
              ))}
              {!editor && s.gems !== "0" && (
                <div className={tiles.action+" border border-sky-400/30 bg-sky-400/10"}>
                  <GameArt name="gem" className="w-16" />
                  <span className="break-all" title={s.gems}>{compactValue(s.gems)} gems</span>
                </div>
              )}
              {editor && s.items.length < 8 && (
                <button className={tiles.action+" border-2 border-dashed border-accent/40 bg-accent/5 text-accent hover:bg-accent/10"}
                  onClick={()=>editor.pick(n)}>
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-surface shadow-sm"><Plus/></span>
                  Add item
                </button>
              )}
            </div>
            {editor && (
              <label className="mt-4 block text-xs font-semibold text-muted">
                Gems{" "}
                {gems && gems !== "0"
                  ? "· " + compactValue(gems)
                  : ""}
                <input
                  aria-label={title + " gems"}
                  value={s.gems}
                  maxLength={30}
                  className={inputClass + " mt-1"}
                  placeholder="0 or 2.5b"
                  onChange={(e) =>
                    editor.update(n, { ...s, gems: e.target.value })
                  }
                />
                {gems === null && (
                  <span className="text-warning">
                    Enter whole gems or use K, M, B or T.
                  </span>
                )}
              </label>
            )}
            {editor && n===1 && request}
          </section>
        );
      })}
      <span className="pointer-events-none absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 rounded-full border border-violet-400/40 bg-surface p-2 text-violet-400 md:block">
        <ArrowRight size={18} />
      </span>
    </div>
  );
}
