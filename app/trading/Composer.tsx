import { useEffect, useState, useRef } from "react";
import { ArrowLeftRight, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  ItemArt,
  VariantPicker,
  inputClass,
  compactValue,
} from "@/components/catalogue/Shared";
import {
  loadCatalogue,
  type CataloguePage,
  type ItemView,
  variantValue,
} from "@/lib/supabase/catalogue-view";
import { parseAd, encodeOffer, type OfferSide } from "@/lib/trade-link";
import { parseBudget } from "@/lib/gem-budget";
import { Offer } from "./Offer";

function Picker({
  add,
  close,
  used,
}: {
  add: (item: ItemView, id: number) => void;
  close: () => void;
  used: number[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [term, search] = useState(""),
    [category, filter] = useState("");
  const [pages, setPages] = useState<number[]>([]);
  const [page, set] = useState<CataloguePage>();
  const [error, fail] = useState(false);
  const [variants, choose] = useState<Record<number, number>>({});
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    let live = true;
    set(undefined);
    fail(false);
    const timer = setTimeout(
      () =>
        loadCatalogue({
          search: term.trim() || undefined,
          category: category || undefined,
          limit: 12,
          after: pages.at(-1),
        })
          .then((p) => {
            if (live) set(p);
          })
          .catch(() => {
            if (live) fail(true);
          }),
      240,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [term, category, pages]);
  return (
    <dialog
      className="trade-dialog"
      aria-label="Choose an item"
      ref={dialog}
      onCancel={close}
    >
      <div className="sticky top-0 z-10 space-y-3 bg-surface p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Choose an item</h2>
          <button aria-label="Close picker" onClick={close}>
            <X />
          </button>
        </div>
        <div className="flex gap-2">
          <input
            type="search"
            className={inputClass + " min-w-0"}
            placeholder="Search pets and items…"
            aria-label="Find item"
            maxLength={80}
            value={term}
            onChange={(e) => {
              setPages([]);
              search(e.target.value);
            }}
          />
          <select
            aria-label="Category"
            className={inputClass + " max-w-[40%]"}
            value={category}
            onChange={(e) => {
              setPages([]);
              filter(e.target.value);
            }}
          >
            <option value="">All items</option>
            {[
              "Pets",
              "Eggs",
              "Enchants",
              "Booths",
              "Hoverboards",
              "Potions",
              "Charms",
            ].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="p-4 pt-0">
        {error ? (
          <Button onClick={() => setPages([...pages])}>Retry search</Button>
        ) : !page ? (
          <p role="status">Loading items…</p>
        ) : !page.items.length ? (
          <p>No items found.</p>
        ) : null}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {page?.items.map((item) => {
            const key = item.item.id,
              v =
                item.variants.find((x) => x.variant.id === variants[key]) ??
                item.variants[0];
            const name = item.item.display_name,
              rap = variantValue(v, "ps99rap", "rap");
            const blocked = !v || used.includes(v.variant.id);
            return (
              <div
                key={key}
                className="flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-background p-2"
              >
                <button
                  disabled={blocked}
                  className="flex grow flex-col items-center text-sm font-bold"
                  onClick={() => add(item, v.variant.id)}
                >
                  <ItemArt
                    image={v?.image}
                    category={item.item.game_category}
                    itemName={name}
                    variant={v?.variant.variant_key}
                  />
                  {name}
                  <span className="text-xs text-accent">
                    {rap && rap !== "0"
                      ? compactValue(rap) + " RAP"
                      : "Unpriced"}
                  </span>
                </button>
                <VariantPicker
                  item={item}
                  selected={v}
                  onChange={(id) => choose({ ...variants, [key]: id })}
                />
                <Button
                  size="sm"
                  disabled={blocked}
                  onClick={() => add(item, v.variant.id)}
                >
                  {blocked ? "Unavailable" : "+ Add"}
                </Button>
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex gap-3">
          {!!pages.length && (
            <Button
              onClick={() => {
                dialog.current?.scrollTo(0, 0);
                setPages(pages.slice(0, -1));
              }}
            >
              Previous
            </Button>
          )}
          {page?.nextCursor && (
            <Button
              onClick={() => {
                dialog.current?.scrollTo(0, 0);
                setPages([...pages, page.nextCursor!]);
              }}
            >
              Next
            </Button>
          )}
        </div>
      </div>
    </dialog>
  );
}
export type Draft = { offer: string; alias: string; description: string };
export function Composer({
  initial,
  catalogue,
  signed,
  onSubmit,
  busy,
}: {
  initial: Draft;
  catalogue: ItemView[];
  signed: boolean;
  onSubmit: (draft: Draft, publish: boolean) => void;
  busy: boolean;
}) {
  const [items, setItems] = useState(catalogue);
  const [sides, update] = useState<OfferSide[]>(() =>
    (
      parseAd(initial.offer) ?? [
        { gems: "", items: [] },
        { gems: "", items: [] },
      ]
    ).map((s) => ({ ...s, gems: s.gems === "0" ? "" : s.gems })),
  );
  const [alias, name] = useState(initial.alias),
    [description, describe] = useState(initial.description);
  const [picker, pick] = useState<number | null>(null);
  const [err, warn] = useState("");
  function change(n: number, side: OfferSide) {
    warn("");
    update(sides.map((s, i) => (i === n ? side : s)));
  }
  function submit(publish: boolean) {
    const [a, b] = sides.map((s) => ({
      ...s,
      gems: parseBudget(s.gems) ?? "!",
    }));
    const offer = encodeOffer(a, b);
    if (!parseAd(offer)) {
      warn(
        "Add an item or gems to Offering. Check quantities and gem amounts. Gems alone can only request items or open offers.",
      );
      return;
    }
    if (
      publish &&
      (!/^[A-Za-z0-9_]{2,24}$/.test(alias) ||
        /^(admin|staff|moderator|support|discord|ps99values)$/i.test(alias))
    ) {
      warn(
        "Choose a public nickname with 2–24 letters, digits or underscores.",
      );
      return;
    }
    if (/[@<>/:]|[a-z0-9][.][a-z]/i.test(description)) {
      warn("Leave out links, mentions, slashes, angle brackets and colons.");
      return;
    }
    warn("");
    onSubmit({ offer, alias, description }, publish);
  }
  return (
    <div className="space-y-4 rounded-2xl border border-border bg-surface p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          Up to 8 items per side. Leave Requesting empty for offers.
        </p>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => update([sides[1], sides[0]])}
        >
          <ArrowLeftRight size={15} />
          Swap
        </Button>
      </div>
      <Offer items={items} sides={sides} editor={{ update: change, pick }} />
      <div className="grid gap-3 md:grid-cols-[1fr_2fr]">
        <label className="text-sm font-bold">
          Public nickname
          <input
            className={inputClass + " mt-2"}
            placeholder="Your trader name"
            maxLength={24}
            value={alias}
            onChange={(e) => name(e.target.value)}
          />
        </label>
        <label className="text-sm font-bold">
          Description <span className="font-normal text-muted">· optional</span>
          <input
            className={inputClass + " mt-2"}
            placeholder="e.g. Looking for low-tier Titanics or gems"
            maxLength={160}
            value={description}
            onChange={(e) => describe(e.target.value)}
          />
        </label>
      </div>
      <p className="text-xs text-muted">
        Ads last 24 hours. Your Discord profile is visible to signed-in Discord
        traders. Keep personal details out of your ad.
      </p>
      {err && (
        <p role="alert" className="text-sm text-warning">
          {err}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => submit(false)}
        >
          Preview
        </Button>
        <Button
          className="bg-violet-600 hover:bg-violet-700"
          disabled={busy}
          onClick={() => submit(true)}
        >
          {signed ? "Post trade ad" : "Sign in to post"}
        </Button>
      </div>
      {picker !== null && (
        <Picker
          used={sides.flatMap((s) => s.items.map((i) => i.id))}
          close={() => pick(null)}
          add={(item, id) => {
            setItems([...items, item]);
            const side = sides[picker];
            change(picker, { ...side, items: [...side.items, { id, qty: 1 }] });
            pick(null);
          }}
        />
      )}
    </div>
  );
}
