import tiles from '@/components/catalogue/TradeCard.module.css';
import { usePrices } from '@/components/catalogue/PriceInfo';
import { TrendingUp, TrendingDown, PlusCircle, MessagesSquare } from "lucide-react";
const intents = [
  ["Upgrade", TrendingUp, "Fewer, bigger pets"],
  ["Downgrade", TrendingDown, "More, smaller pets"],
  ["Adds", PlusCircle, "Extras on top"],
  ["Offers", MessagesSquare, "All offers welcome"],
] as const;
export function preference(text: string) {
  return intents.find(([label]) => text.startsWith("[" + label + "]"));
}
export function Preferences({
  value,
  onPick,
}: {
  value: string;
  onPick?: (v: string) => void;
}) {
  if (!onPick) {
    const entry = intents.find(([label]) => label === value);
    if (!entry) return null;
    const [label, Icon, hint] = entry;
    return <div title={hint} className={tiles.action+" border border-violet-400/50 bg-gradient-to-br from-violet-500/25 to-indigo-500/5 shadow-sm"}>
      <span className="grid h-16 w-16 place-items-center rounded-2xl border border-white/40 bg-gradient-to-br from-violet-400 to-indigo-700 text-white shadow-md ring-4 ring-violet-400/15">
        <Icon size={36} strokeWidth={2.6} aria-hidden/>
      </span>
      {label}
      <small>{hint}</small>
    </div>;
  }
  return (
    <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-border pt-3 xl:grid-cols-4" role="group" aria-label="Request type">
      {intents.map(([label,Icon,hint])=>(
        <button key={label} type="button" title={hint} aria-pressed={value===label}
          className="flex min-w-0 flex-col items-center gap-1 rounded-xl border border-border bg-surface p-2 text-xs font-bold hover:border-accent aria-pressed:border-violet-400 aria-pressed:bg-violet-500/20"
          onClick={()=>onPick(value===label?"":label)}>
          <Icon size={19} className="text-violet-400" aria-hidden/>{label}
        </button>
      ))}
    </div>
  );
}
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
import {
  parseOffer,
  parseAd,
  encodeOffer,
  type OfferSide,
} from "@/lib/trade-link";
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
  reply = false,
  onSubmit,
  busy,
}: {
  initial: Draft;
  catalogue: ItemView[];
  reply?: boolean;
  onSubmit: (draft: Draft, publish: boolean) => void;
  busy: boolean;
}) {
  const [items, setItems] = useState(catalogue);
  const [sides, update] = useState<OfferSide[]>(() =>
    (
      (reply ? parseAd(initial.offer)?.reverse() : parseAd(initial.offer)) ?? [
        { gems: "", items: [] },
        { gems: "", items: [] },
      ]
    ).map((s) => ({ ...s, gems: s.gems === "0" ? "" : s.gems })),
  );
  const prices=usePrices(sides.flatMap(side=>side.items.map(item=>item.id)));
  const [intent, chooseIntent] = useState(
    (preference(initial.description)?.[0] as string) || "",
  );
  const [description, describe] = useState(
    initial.description.replace(/^\[(Upgrade|Downgrade|Adds|Offers)\] ?/, ""),
  );
  const alias = initial.alias;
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
        reply
          ? "Offer an item or gems and include at least one item across both sides."
          : "Add an item or gems to Offering. Check quantities and gem amounts. Gems alone can only request items or open offers.",
      );
      return;
    }
    if (reply && !parseOffer(offer)) {
      warn(
        "Fill both sides of your counteroffer and include at least one item.",
      );
      return;
    }
    if (/[@<>/:]|[a-z0-9][.][a-z]/i.test(description)) {
      warn("Leave out links, mentions, slashes, angle brackets and colons.");
      return;
    }
    warn("");
    onSubmit(
      {
        offer,
        alias,
        description: (intent ? "[" + intent + "] " : "") + description.trim(),
      },
      publish,
    );
  }
  return (
    <div className="space-y-4 rounded-2xl border border-border bg-surface p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          {reply
            ? "Your offer is on the left. Check both sides before sending."
            : "Add up to 8 items per side. Leave Requesting empty for offers."}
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
      <Offer items={items} sides={sides} prices={prices?.rows} editor={{ update: change, pick }}
        request={!reply && <Preferences value={intent} onPick={chooseIntent}/>}
        intentSelected={!reply && !!intent}/>
      {!reply && (
        <>
          <label className="block text-sm font-bold">
            Description{" "}
            <span className="font-normal text-muted">· optional</span>
            <input
              className={inputClass + " mt-2"}
              placeholder="e.g. Looking for low-tier Titanics or gems"
              maxLength={140}
              value={description}
              onChange={(e) => describe(e.target.value)}
            />
          </label>
        </>
      )}
      <p className="text-xs text-muted">
        {reply
          ? "Only you and the ad owner can see this counteroffer. One reply per ad."
          : "Posting as " +
            alias +
            " for 24 hours. Signed-in traders can open your Discord profile. Keep personal details out of your ad."}
      </p>
      {err && (
        <p role="alert" className="text-sm text-warning">
          {err}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          className="bg-violet-600 hover:bg-violet-700"
          disabled={busy}
          onClick={() => submit(true)}
        >
          {reply ? "Send counteroffer" : "Post trade ad"}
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
