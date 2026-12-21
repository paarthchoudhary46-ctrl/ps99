"use client";
import { useEffect, useState } from "react";
import {
  loadCatalogue,
  loadCatalogueByVariantIds,
  variantValue,
  variantLabel,
  exactValue,
  type ItemView,
} from "@/lib/supabase/catalogue-view";
import { MARKET_SOURCE } from "@/lib/supabase/ranked-catalogue";
import { totalInventory, formatGems } from "@/lib/supabase/trade-math";
import {
  ItemArt,
  VariantPicker,
  inputClass,
} from "@/components/catalogue/Shared";
import { Diamond } from "@/components/ui/GameArt";
type Row = { id: number; qty: number; cost?: string };
const key = "ps99:inventory:v1";
export function Inventory() {
  const [list, setList] = useState<Row[]>([]),
    [catalog, setCatalog] = useState<ItemView[]>([]),
    [query, setQuery] = useState(""),
    [results, setResults] = useState<ItemView[]>([]),
    [pick, setPick] = useState<Record<number, number>>({}),
    [notice, note] = useState(""),
    [busy, wait] = useState(false),
    [storage, warn] = useState("");
  async function refresh(rows: Row[]) {
    if (!rows.length) return;
    wait(true);
    try {
      setCatalog(
        (
          await loadCatalogueByVariantIds(
            rows.map((r) => r.id),
            true,
          )
        ).items,
      );
      note("Prices loaded.");
    } catch {
      note("Unable to refresh. Existing prices may be outdated.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    const linked = Number(new URLSearchParams(location.search).get("variant"));
    if (Number.isSafeInteger(linked) && linked > 0) {
      loadCatalogueByVariantIds([linked], true)
        .then((page) => {
          setResults(page.items);
          if (!page.items.length) note("Linked variant unavailable.");
        })
        .catch(() => note("Unable to load linked variant."));
    }
    try {
      const rows: Row[] = JSON.parse(localStorage.getItem(key) ?? "[]");
      if (
        !Array.isArray(rows) ||
        rows.length > 100 ||
        rows.some(
          (x) =>
            (x.cost !== undefined &&
              (typeof x.cost !== "string" || !/^\d{0,20}$/.test(x.cost))) ||
            !Number.isSafeInteger(x.id) ||
            x.id < 1 ||
            !Number.isSafeInteger(x.qty) ||
            x.qty < 1 ||
            x.qty > 1000000,
        )
      )
        throw Error();
      setList(rows);
      void refresh(rows);
    } catch {
      warn("Saved inventory could not be read.");
    }
  }, []);
  function update(rows: Row[]) {
    setList(rows);
    try {
      localStorage.setItem(key, JSON.stringify(rows));
      warn("");
    } catch {
      warn("Storage unavailable. Changes will last for this session only.");
    }
  }
  function change(id: number, qty: number) {
    if (Number.isSafeInteger(qty) && qty > 0 && qty <= 1000000)
      update(list.map((x) => (x.id === id ? { ...x, qty } : x)));
  }
  const entries = list.map((row) => {
    const item = catalog.find((i) =>
      i.variants.some((v) => v.variant.id === row.id),
    );
    const view = item?.variants.find((v) => v.variant.id === row.id);
    return {
      ...row,
      item,
      view,
      unit: variantValue(view, MARKET_SOURCE, "rap"),
    };
  });
  const total = totalInventory(
    entries.map((x) => ({ unit: x.unit, quantity: x.qty })),
  );
  const priced = entries.filter((r) => r.unit !== null && r.cost);
  const invested = priced.reduce(
    (sum, r) => sum + BigInt(r.cost!) * BigInt(r.qty),
    0n,
  );
  const pnl = priced.reduce(
    (sum, r) => sum + (BigInt(r.unit!) - BigInt(r.cost!)) * BigInt(r.qty),
    0n,
  );
  function exportHoldings() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            asOf: new Date().toISOString(),
            holdings: entries.map((r) => ({
              variantId: r.id,
              name: r.item?.item.display_name,
              quantity: r.qty,
              costPerItem: r.cost || null,
              rap: r.unit,
            })),
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(blob);
    anchor.download = "ps99-inventory.json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
  }
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">
            {total.missing ? "Known subtotal" : "Inventory RAP"}
          </h2>
          <button
            className="market-tab"
            disabled={busy || !list.length}
            onClick={() => refresh(list)}
          >
            Refresh
          </button>
        </div>
        <p className="break-all text-2xl font-bold text-accent">
          <Diamond />
          {formatGems(total.known)}
        </p>
        <p className="text-sm text-muted">
          {list.length} / 100 variants · Saved on this browser.{" "}
          {total.missing > 0 &&
            total.missing + " unpriced selections excluded."}
        </p>
        {!!list.length && (
          <section className="rounded-xl border border-border bg-surface-2 p-4 text-sm">
            <div className="flex flex-wrap justify-between gap-2">
              <strong>Estimated gain / loss</strong>
              <button className="text-accent" onClick={exportHoldings}>
                Export JSON ↓
              </button>
            </div>
            {priced.length ? (
              <>
                <p className="my-2 text-xl font-bold break-all">
                  {pnl > 0n ? "+" : ""}
                  {formatGems(pnl)} gems{" "}
                  {invested > 0n
                    ? " (" + Number((pnl * 10000n) / invested) / 100 + "%)"
                    : ""}
                </p>
                <p>
                  Cost {formatGems(invested)} · Current RAP{" "}
                  {formatGems(invested + pnl)}
                </p>
              </>
            ) : (
              <p>
                Enter the average gems paid per copy to track price changes.
              </p>
            )}
            <p className="mt-1 text-xs text-muted">
              {priced.length} of {entries.length} variants have both a price and
              cost. Zero cost means free.
            </p>
          </section>
        )}
        <p role="status">{storage}</p>
        {entries.map(({ id, item, view, unit, qty, cost }) => (
          <div
            key={id}
            className="flex flex-wrap items-center gap-2 border-t border-border pt-3"
          >
            <ItemArt
              compact
              image={view?.image}
              itemName={item?.item.display_name}
              category={item?.item.game_category}
              variant={view?.variant.variant_key}
            />
            <div className="flex-[1_1_130px] text-sm">
              <strong>{item?.item.display_name ?? "Variant #" + id}</strong>
              <p>
                {view && variantLabel(view.variant)} ·{" "}
                {unit === null
                  ? "Unavailable"
                  : formatGems(BigInt(unit) * BigInt(qty))}
              </p>
            </div>
            <input
              type="number"
              aria-label={"Quantity " + id}
              min={1}
              max={1000000}
              className="w-24 rounded-xl bg-surface-2 p-2"
              value={qty}
              onFocus={(e) => e.target.select()}
              onChange={(e) => change(id, +e.target.value)}
            />
            <button
              className="market-tab"
              onClick={() => update(list.filter((x) => x.id !== id))}
            >
              Remove
            </button>
            <label className="flex w-full flex-wrap items-center gap-2 text-xs text-muted">
              Paid per copy
              <input
                className="min-w-0 flex-1 rounded-lg bg-surface-2 p-2 text-foreground"
                placeholder="Unknown"
                value={cost ?? ""}
                inputMode="numeric"
                onChange={(e) => {
                  const value = e.target.value.replaceAll(",", "");
                  if (/^\d{0,20}$/.test(value))
                    update(
                      list.map((r) =>
                        r.id === id ? { ...r, cost: value } : r,
                      ),
                    );
                }}
              />
            </label>
          </div>
        ))}
      </section>
      <section className="min-w-0 space-y-3 rounded-2xl border border-border bg-surface p-4">
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!query.trim() || busy) return;
            wait(true);
            setResults([]);
            try {
              const page = await loadCatalogue({
                search: query.trim(),
                limit: 24,
              });
              setResults(page.items);
              note(page.items.length ? "" : "No matches.");
            } catch {
              note("Unable to load items. Try again.");
            } finally {
              wait(false);
            }
          }}
        >
          <input
            aria-label="Item name"
            className={inputClass + " min-w-0"}
            maxLength={80}
            placeholder="Search by name"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="market-tab market-tab-active" disabled={busy}>
            Search
          </button>
        </form>
        <p role="status" className="text-sm text-muted">
          {busy ? "Loading…" : notice}
        </p>
        {results.map((item) => {
          const id = item.item.id,
            v =
              item.variants.find((x) => x.variant.id === pick[id]) ??
              item.variants[0],
            vid = v?.variant.id,
            existing = list.find((x) => x.id === vid);
          return (
            <div
              key={id}
              className="flex items-center gap-2 border-t border-border pt-3"
            >
              <ItemArt
                compact
                image={v?.image}
                category={item.item.game_category}
                itemName={item.item.display_name}
                variant={v?.variant.variant_key}
              />
              <div className="min-w-0 flex-1 text-sm">
                {item.item.display_name} ·{" "}
                {exactValue(variantValue(v, MARKET_SOURCE, "rap"))}
                <VariantPicker
                  item={item}
                  selected={v}
                  onChange={(n) => setPick({ ...pick, [id]: n })}
                />
              </div>
              <button
                disabled={
                  busy ||
                  !v ||
                  (existing ? existing.qty >= 1000000 : list.length >= 100)
                }
                className="market-tab market-tab-active disabled:opacity-50"
                onClick={() => {
                  if (existing) change(vid, existing.qty + 1);
                  else {
                    setCatalog([
                      item,
                      ...catalog.filter((x) => x.item.id !== id),
                    ]);
                    update([...list, { id: vid, qty: 1 }]);
                  }
                  note("Added " + item.item.display_name);
                }}
              >
                Add
              </button>
            </div>
          );
        })}
      </section>
    </div>
  );
}
