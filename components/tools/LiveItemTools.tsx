"use client";
import { BoothCheck } from "@/components/catalogue/BoothCheck";
import { loadWatchlist } from "@/components/catalogue/Watchlist";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Search, Plus, Trash2, ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  ItemArt,
  VariantPicker,
  inputClass,
  compactValue,
  DataNotice,
} from "@/components/catalogue/Shared";
import {
  loadCatalogue,
  variantValue,
  variantLabel,
  exactValue,
  detailHref,
  type ItemView,
  type VariantView,
} from "@/lib/supabase/catalogue-view";
import { MARKET_SOURCE } from "@/lib/supabase/ranked-catalogue";
type Selection = { item: ItemView; variantId: number };
function variantFor(s: Selection) {
  return s.item.variants.find((v) => v.variant.id === s.variantId);
}
function price(s: Selection | undefined) {
  return s ? variantValue(variantFor(s), MARKET_SOURCE, "rap") : null;
}
export function LiveItemTools({
  mode,
}: {
  mode: "compare" | "convert" | "booth";
}) {
  const capacity = mode === "booth" ? 1 : mode === "convert" ? 2 : 4;
  const [query, setQuery] = useState(""),
    [results, setResults] = useState<ItemView[]>([]),
    [loading, setLoading] = useState(false),
    [searched, setSearched] = useState(false),
    [error, setError] = useState(false),
    [selected, setSelected] = useState<Selection[]>([]),
    [picked, setPicked] = useState<Record<number, number>>({}),
    [qty, setQty] = useState("1");
  const [share, showShare] = useState("");
  const comparison = selected.map((s) => s.variantId).join(",");
  useEffect(() => showShare(""), [comparison]);
  useEffect(() => {
    if (mode !== "compare") return;
    const ids = [
      ...new Set(
        (new URLSearchParams(location.search).get("variant") ?? "")
          .split(",")
          .map(Number)
          .filter((n) => Number.isSafeInteger(n) && n > 0),
      ),
    ].slice(0, 4);
    if (!ids.length) return;
    let active = true;
    setLoading(true);
    loadWatchlist(ids)
      .then((page) => {
        if (active) {
          setSelected(
            page.items.map((item) => ({
              item,
              variantId: item.variants[0].variant.id,
            })),
          );
          setError(page.items.length !== ids.length);
        }
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode]);
  async function search(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(false);
    setResults([]);
    try {
      const p = await loadCatalogue({ search: query.trim(), limit: 18 });
      setResults(p.items);
      setPicked({});
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      setSearched(true);
    }
  }
  function add(item: ItemView, v: VariantView) {
    if (
      selected.length >= capacity ||
      selected.some((s) => s.variantId === v.variant.id)
    )
      return;
    if (mode === "booth") window.scrollTo({ top: 0 });
    setSelected((s) => [...s, { item, variantId: v.variant.id }]);
  }
  const a = price(selected[0]),
    b = price(selected[1]),
    total =
      a !== null && /^\d{1,7}$/.test(qty) ? BigInt(a) * BigInt(qty) : null,
    conversion =
      total !== null && b !== null && BigInt(b) > 0n
        ? { number: total / BigInt(b), remaining: total % BigInt(b) }
        : null;
  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-border bg-surface p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">
            {mode === "booth"
              ? "Listing item"
              : mode === "convert"
                ? "Choose two items"
                : "Compare up to four items"}
          </h2>
          <span className="text-xs text-muted">
            {selected.length}/{capacity}
          </span>
        </div>
        {mode === "compare" && comparison && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <button
              className="market-tab"
              onClick={async () => {
                const url =
                  location.origin + "/tools/compare/?variant=" + comparison;
                try {
                  await navigator.clipboard.writeText(url);
                  showShare("Comparison link copied");
                } catch {
                  showShare(url);
                }
              }}
            >
              Copy comparison link
            </button>
            <span role="status" className="break-all text-sm text-muted">
              {share}
            </span>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {selected.map((s, i) => {
            const v = variantFor(s),
              p = price(s);
            return (
              <article
                className="rounded-xl border border-border bg-surface-2/50 p-4"
                key={s.variantId}
              >
                <div className="flex items-center gap-3">
                  <ItemArt
                    compact
                    image={v?.image}
                    itemName={s.item.item.display_name}
                    category={s.item.item.game_category}
                    variant={v?.variant.variant_key}
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      className="font-semibold hover:text-accent"
                      href={
                        detailHref(s.item.item.slug) + "&variant=" + s.variantId
                      }
                    >
                      {s.item.item.display_name}
                    </Link>
                    <p className="text-xs text-muted">
                      {v && variantLabel(v.variant)}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={"Remove " + s.item.item.display_name}
                    onClick={() =>
                      setSelected((x) => x.filter((_, j) => j !== i))
                    }
                  >
                    <Trash2 size={17} />
                  </Button>
                </div>
                <VariantPicker
                  item={s.item}
                  selected={v}
                  onChange={(id) =>
                    setSelected((x) =>
                      x.some((y, j) => j !== i && y.variantId === id)
                        ? x
                        : x.map((y, j) =>
                            j === i ? { ...y, variantId: id } : y,
                          ),
                    )
                  }
                />
                <div className="mt-3 grid grid-cols-2">
                  <div>
                    <p className="text-xs text-muted">RAP</p>
                    <p
                      className="text-xl font-bold text-accent"
                      title={exactValue(p)}
                    >
                      {compactValue(p)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Exists</p>
                    <p className="font-semibold">
                      {exactValue(variantValue(v, MARKET_SOURCE, "exists"))}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        {!selected.length && (
          <p className="rounded-xl border border-dashed border-border p-5 text-sm text-muted">
            Search and select items below.
          </p>
        )}
        {mode === "compare" && a !== null && b !== null && (
          <p className="mt-4 rounded-xl bg-surface-2 p-3 text-sm">
            Second minus first ·{" "}
            <strong>
              {BigInt(b) > BigInt(a) ? "+" : ""}
              {(BigInt(b) - BigInt(a)).toLocaleString("en-US")} gems
            </strong>
          </p>
        )}
        {mode === "booth" && selected.length > 0 && (
          <div className="mt-4">
            {a === null ? (
              <p>No RAP for this variant. Choose another variant.</p>
            ) : (
              <BoothCheck key={comparison} price={a} />
            )}
          </div>
        )}
        {mode === "convert" && selected.length === 2 && (
          <div className="mt-5 border-t border-border pt-4">
            <div className="flex items-end gap-2">
              <label className="block flex-1 text-xs text-muted">
                Quantity of {selected[0].item.item.display_name}
                <input
                  value={qty}
                  inputMode="numeric"
                  maxLength={7}
                  onChange={(e) => {
                    if (/^\d{0,7}$/.test(e.target.value))
                      setQty(e.target.value);
                  }}
                  className={inputClass + " mt-1"}
                />
              </label>
              <Button
                variant="secondary"
                onClick={() => setSelected((s) => [s[1], s[0]])}
              >
                <ArrowLeftRight size={15} />
                Swap
              </Button>
            </div>
            {conversion ? (
              <div className="mt-4 rounded-xl bg-accent/10 p-4">
                <p className="text-sm text-muted">Equivalent in RAP</p>
                <p className="mt-1 text-2xl font-bold text-accent">
                  {conversion.number.toLocaleString()} ×{" "}
                  {selected[1].item.item.display_name}
                </p>
                <p className="text-sm text-muted">
                  Remaining gems: {conversion.remaining.toLocaleString()}
                </p>
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted">
                Both items need a recorded price, and the target must be above
                zero.
              </p>
            )}
          </div>
        )}
      </section>
      <section
        hidden={mode === "booth" && selected.length > 0}
        className="rounded-2xl border border-border bg-surface p-4 sm:p-6"
      >
        <h2 className="mb-4 text-lg font-bold">Find items</h2>
        <form className="flex gap-2" onSubmit={search}>
          <input
            aria-label="Search item name"
            className={inputClass}
            placeholder="Search by name…"
            maxLength={80}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Button type="submit" disabled={loading || !query.trim()}>
            <Search size={16} />
            {loading ? "Searching" : "Search"}
          </Button>
        </form>
        {error ? (
          <DataNotice
            title="Search unavailable"
            text="Try again in a moment."
            error
          />
        ) : searched && !results.length && !loading ? (
          <p className="mt-4 text-sm text-muted">No matching items.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {results.map((item) => {
              const v =
                item.variants.find(
                  (v) => v.variant.id === picked[item.item.id],
                ) ?? item.variants[0];
              return (
                <li
                  key={item.item.id}
                  className="flex flex-wrap items-center gap-3 py-3"
                >
                  <ItemArt
                    compact
                    image={v?.image}
                    itemName={item.item.display_name}
                    category={item.item.game_category}
                    variant={v?.variant.variant_key}
                  />
                  <div className="min-w-[120px] flex-1">
                    <p className="font-semibold">{item.item.display_name}</p>
                    <VariantPicker
                      item={item}
                      selected={v}
                      onChange={(id) =>
                        setPicked((p) => ({ ...p, [item.item.id]: id }))
                      }
                    />
                  </div>
                  <p
                    className="font-semibold text-accent"
                    title={exactValue(variantValue(v, MARKET_SOURCE, "rap"))}
                  >
                    {compactValue(variantValue(v, MARKET_SOURCE, "rap"))}
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={
                      !v ||
                      selected.length >= capacity ||
                      selected.some((s) => s.variantId === v?.variant.id)
                    }
                    onClick={() => v && add(item, v)}
                  >
                    <Plus size={15} />
                    Add
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
