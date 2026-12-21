"use client";
import { useState } from "react";
import Link from "next/link";
import {
  detailHref,
  variantValue,
  exactValue,
  type ItemView,
} from "@/lib/supabase/catalogue-view";
import {
  loadRankedCatalogue,
  MARKET_SOURCE,
  VARIANTS,
} from "@/lib/supabase/ranked-catalogue";
import { ItemArt, compactValue } from "./Shared";
import { Diamond } from "@/components/ui/GameArt";
export function Related({ item, id }: { item: ItemView; id: number }) {
  const [state, setState] = useState(""),
    [rows, setRows] = useState<ItemView[]>([]);
  const selected = item.variants.find((v) => v.variant.id === id);
  const unit = variantValue(selected, MARKET_SOURCE, "rap");
  const variant = selected?.variant.variant_key ?? "";
  const scope = {
    category: item.item.game_category,
    kind: item.item.kind || "",
    variant: VARIANTS.some((v) => v === variant) ? variant : "",
  };
  async function find() {
    setState("Searching…");
    try {
      const page = await loadRankedCatalogue({
        ...scope,
        limit: 24,
        sort: "rap-desc",
      });
      const candidates = page.items.filter(
        (i) =>
          i.item.id !== item.item.id &&
          variantValue(i.variants[0], MARKET_SOURCE, "rap") !== null,
      );
      function diff(i: ItemView) {
        const delta =
          BigInt(variantValue(i.variants[0], MARKET_SOURCE, "rap")!) -
          BigInt(unit ?? "0");
        return delta < 0n ? -delta : delta;
      }
      if (unit)
        candidates.sort((a, b) =>
          diff(a) < diff(b) ? -1 : diff(a) > diff(b) ? 1 : 0,
        );
      setRows(candidates.slice(0, 4));
      setState(
        candidates.length ? "" : "No priced alternatives in this group.",
      );
    } catch {
      setState("Could not load alternatives. Try again.");
    }
  }
  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex flex-wrap gap-2">
        <Link
          className="market-tab market-tab-active"
          href={"/tools/compare/?variant=" + id}
        >
          Compare this variant
        </Link>
        <Link className="market-tab" href={"/tools/inventory/?variant=" + id}>
          View in inventory
        </Link>
        <button
          className="market-tab"
          disabled={state === "Searching…"}
          onClick={find}
        >
          Find related items
        </button>
      </div>
      {state && <p role="status">{state}</p>}
      {!!rows.length && (
        <>
          <p className="my-3 text-xs text-muted">
            {unit ? "Closest by RAP among" : "Other listings among"} the top 24
            in this group.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {rows.map((i) => {
              const v = i.variants[0],
                price = variantValue(v, MARKET_SOURCE, "rap");
              return (
                <div
                  key={i.item.id}
                  className="flex flex-wrap items-center gap-2 rounded-xl bg-surface-2 p-3 text-sm"
                >
                  <ItemArt
                    compact
                    image={v.image}
                    category={i.item.game_category}
                    itemName={i.item.display_name}
                    variant={v.variant.variant_key}
                  />
                  <Link
                    className="flex-[1_1_110px] font-semibold"
                    href={detailHref(i.item.slug) + "&variant=" + v.variant.id}
                  >
                    {i.item.display_name}
                    <span
                      className="block text-accent"
                      title={exactValue(price)}
                    >
                      <Diamond />
                      {compactValue(price)}
                    </span>
                  </Link>
                  <Link
                    className="market-tab"
                    href={"/tools/compare/?variant=" + id + "," + v.variant.id}
                  >
                    Compare
                  </Link>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
