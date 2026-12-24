"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/Button";
import { GameArt, Diamond } from "@/components/ui/GameArt";
import { ItemArt, inputClass } from "@/components/catalogue/Shared";
import { DISCORD_INVITE } from "@/lib/site";
import { parseOffer, type OfferSide } from "@/lib/trade-link";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  loadCatalogueByVariantIds,
  variantLabel,
  type ItemView,
} from "@/lib/supabase/catalogue-view";

type Listing = {
  listing_id: number;
  offer: string;
  expires_at: string;
  mine: boolean;
  discord_id: string | null;
};
const card = "rounded-2xl border border-border bg-surface p-4 sm:p-6";
function lookup(items: ItemView[], id: number) {
  const item = items.find((i) => i.variants.some((v) => v.variant.id === id));
  const v = item?.variants.find((v) => v.variant.id === id);
  if (!item || !v) return null;
  const name = item.item.display_name;
  const prefix = ["normal", "base"].includes(v.variant.variant_key)
    ? ""
    : variantLabel(v.variant) + " ";
  return { v, name, label: prefix + name, category: item.item.game_category };
}
function describe(s: OfferSide, items: ItemView[]) {
  return [
    ...s.items.map(({ id, qty }) => qty + "× " + lookup(items, id)?.label),
    ...(s.gems === "0"
      ? []
      : [BigInt(s.gems).toLocaleString("en-US") + " gems"]),
  ].join(", ");
}
function Side({
  side,
  items,
  want,
}: {
  side: OfferSide;
  items: ItemView[];
  want: boolean;
}) {
  return (
    <div
      className={
        "min-w-0 rounded-xl p-4 " +
        (want ? "bg-violet-400/10" : "bg-sky-400/10")
      }
    >
      <h3 className="mb-3 text-xs font-bold uppercase tracking-widest text-muted">
        {want ? "Looking for" : "Offering"}
      </h3>
      {side.items.map(({ id, qty }) => {
        const x = lookup(items, id);
        return x ? (
          <div
            key={id}
            className="flex items-center gap-2 break-words font-semibold"
          >
            <ItemArt
              compact
              itemName={x.name}
              variant={x.v.variant.variant_key}
              category={x.category}
              image={x.v.image}
            />
            <span className="min-w-0">
              {qty > 1 ? qty + "× " : ""}
              {x.label}
            </span>
          </div>
        ) : null;
      })}
      {side.gems !== "0" && (
        <p className="break-all font-bold">
          <Diamond /> {BigInt(side.gems).toLocaleString("en-US")} gems
        </p>
      )}
    </div>
  );
}
export function TradeBoard() {
  const code = useSearchParams().get("offer");
  const router = useRouter();
  const [term, search] = useState("");
  const [mine, filter] = useState(false);
  const [cursor, page] = useState<number[]>([]);
  const [signed, sign] = useState(false);

  const [version, refresh] = useState(0);
  const [rows, setRows] = useState<Listing[]>([]);
  const [items, setItems] = useState<ItemView[]>([]);
  const [status, setStatus] = useState("Loading trades…");
  const [note, notify] = useState("");
  const [busy, lock] = useState(false);
  const [manual, showText] = useState("");
  const before = cursor.at(-1) ?? null;
  useEffect(() => {
    const c = getSupabaseClient();
    if (!c) return;
    const { data } = c.auth.onAuthStateChange((_, session) =>
      sign(!!session?.user.identities?.some((i) => i.provider === "discord")),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    let live = true;
    setStatus("Loading trades…");
    showText("");
    notify("");
    async function load() {
      let list: Listing[];
      if (code !== null) {
        if (!parseOffer(code)) throw Error();
        list = [
          {
            listing_id: 0,
            offer: code,
            expires_at: "",
            mine: false,
            discord_id: null,
          },
        ];
      } else {
        const c = getSupabaseClient();
        if (!c) throw Error();
        const { data, error } = await c.rpc("browse_trades", {
          p_term: term.trim(),
          p_mine: mine,
          p_before: before,
        });
        if (error || !Array.isArray(data)) throw Error();
        list = data;
      }
      const ids = list.slice(0, 8).flatMap((l) => {
        const sides = parseOffer(l.offer);
        if (!sides) throw Error();
        return sides.flatMap((s) => s.items.map((x) => x.id));
      });
      const catalogue = ids.length
        ? (await loadCatalogueByVariantIds([...new Set(ids)], true)).items
        : [];
      if (ids.some((id) => !lookup(catalogue, id))) throw Error();
      if (live) {
        setRows(list);
        setItems(catalogue);
        setStatus("");
      }
    }
    const timer = setTimeout(
      () =>
        load().catch(() => {
          if (live)
            setStatus(
              code !== null
                ? "Could not load the full offer. Check the link or try again."
                : "Could not load trades. Please retry.",
            );
        }),
      term ? 350 : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [term, mine, before, version, code, signed]);
  useEffect(() => {
    if (/(?:^|[?#&])error(?:_code)?=/.test(location.search + location.hash)) {
      history.replaceState(history.state, "", location.pathname);
      notify("Discord sign-in was cancelled or could not finish. Try again.");
    }
  }, []);
  async function login() {
    const c = getSupabaseClient();
    if (!c) return;
    try {
      if (code && parseOffer(code)) sessionStorage.setItem("ps99-offer", code);
      else sessionStorage.removeItem("ps99-offer");
    } catch {
      notify("Enable browser storage to sign in.");
      return;
    }
    const { error } = await c.auth.signInWithOAuth({
      provider: "discord",
      options: { redirectTo: location.origin + "/trading/" },
    });
    if (error) notify("Discord sign-in unavailable.");
  }
  useEffect(() => {
    if (!signed || code !== null) return;
    try {
      const saved = sessionStorage.getItem("ps99-offer");
      sessionStorage.removeItem("ps99-offer");
      if (saved && parseOffer(saved))
        router.replace("/trading/?offer=" + saved);
    } catch {
      notify("Could not restore the offer on this device.");
    }
  }, [signed, code, router]);
  async function edit(id?: number, completed = false) {
    const c = getSupabaseClient();
    if (busy || !c) return;
    lock(true);
    try {
      const result = id
        ? await c.rpc("close_trade", { p_id: id, p_completed: completed })
        : await c.rpc("post_trade", { p_offer: code });
      if (result.error || !result.data) throw Error();
      page([]);
      search("");
      filter(true);
      refresh((x) => x + 1);
      if (!id) router.push("/trading/");
    } catch {
      notify(
        id
          ? "Could not close listing. Refresh and try again."
          : "Could not publish. Check your Discord login, duplicates and posting limits.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <div className="space-y-5">
      <header
        className={
          card +
          " flex flex-wrap items-center gap-4 bg-gradient-to-r from-sky-400/10 to-violet-400/10"
        }
      >
        <GameArt name="booth" className="w-16 sm:w-24" />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-black tracking-tight">
            {code !== null ? "Trade preview" : "Trade board"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Compare offers here. Negotiate in Discord and trade in game.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            className={buttonVariants()}
            href={code !== null ? "/trading/" : "/calculator/"}
          >
            {code !== null ? "Browse trades" : "+ Create offer"}
          </Link>
          {signed ? (
            <Link
              href="/account/"
              className={buttonVariants({ variant: "secondary" })}
            >
              My account
            </Link>
          ) : (
            <Button className="bg-[#5865f2] hover:bg-[#4955d7]" onClick={login}>
              Sign in with Discord
            </Button>
          )}
          <a
            href={DISCORD_INVITE}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "secondary" })}
          >
            Join Discord ↗
          </a>
        </div>
      </header>
      {code === null && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={term}
            maxLength={80}
            className={inputClass + " flex-1 basis-56"}
            aria-label="Search offers"
            placeholder="Search both sides by item name…"
            onChange={(e) => {
              page([]);
              search(e.target.value);
            }}
          />
          {signed && (
            <Button
              variant={mine ? "primary" : "secondary"}
              onClick={() => {
                filter(!mine);
                page([]);
              }}
            >
              {mine ? "Show all" : "My listings"}
            </Button>
          )}
          <Button variant="secondary" onClick={() => refresh((x) => x + 1)}>
            Refresh
          </Button>
        </div>
      )}
      {status ? (
        <div role="status" className={card}>
          {status}{" "}
          {status.startsWith("Could") && (
            <Button onClick={() => refresh((x) => x + 1)}>Retry</Button>
          )}
        </div>
      ) : !rows.length ? (
        <section className={card + " text-center"}>
          <GameArt name="cat" className="mx-auto mb-3 w-20" />
          <h2 className="text-xl font-bold">
            {term
              ? "No matching offers"
              : mine
                ? "No open listings of yours"
                : "No open listings yet"}
          </h2>
          <p className="my-3 text-muted">
            Build a trade in the calculator and copy it to the Discord trading
            channel.
          </p>
          <Link className="font-bold text-accent" href="/calculator/">
            Build an offer →
          </Link>
        </section>
      ) : (
        rows.slice(0, 8).map((l) => {
          const [a, b] = parseOffer(l.offer)!;
          const text =
            "Offering: " +
            describe(a, items) +
            "\nLooking for: " +
            describe(b, items);
          return (
            <article className={card + " space-y-4"} key={l.listing_id}>
              {l.expires_at && (
                <p className="text-xs text-muted">
                  #{l.listing_id} · Expires{" "}
                  {new Date(l.expires_at).toLocaleString()}
                </p>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <Side side={a} items={items} want={false} />
                <Side side={b} items={items} want />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  className={buttonVariants({ variant: "secondary" })}
                  href={"/calculator/?offer=" + l.offer}
                >
                  Compare RAP
                </Link>
                <Button
                  onClick={async () => {
                    const msg =
                      text +
                      "\n" +
                      location.origin +
                      "/trading/?offer=" +
                      l.offer;
                    try {
                      await navigator.clipboard.writeText(msg);
                      notify("Copied. Paste your offer in #trading.");
                    } catch {
                      showText(msg);
                    }
                  }}
                >
                  Copy for Discord
                </Button>
                {code !== null && signed && (
                  <Button disabled={busy} onClick={() => edit()}>
                    Publish for 24h
                  </Button>
                )}
                {l.mine ? (
                  <>
                    <Button
                      disabled={busy}
                      onClick={() => edit(l.listing_id, true)}
                    >
                      Mark completed
                    </Button>
                    <Button
                      disabled={busy}
                      variant="secondary"
                      onClick={() => edit(l.listing_id)}
                    >
                      Cancel listing
                    </Button>
                  </>
                ) : (
                  l.discord_id &&
                  signed &&
                  /^\d{15,21}$/.test(l.discord_id) && (
                    <a
                      className="font-bold text-accent"
                      href={"https://discord.com/users/" + l.discord_id}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Contact trader ↗
                    </a>
                  )
                )}
              </div>
              {code !== null && (
                <p className="text-sm text-muted">
                  Anyone with this link can view the offer. The link doesn’t
                  verify ownership or publish a listing.
                </p>
              )}
            </article>
          );
        })
      )}
      {manual && (
        <textarea
          readOnly
          onFocus={(e) => e.target.select()}
          className={inputClass + " h-32"}
          aria-label="Copy offer manually"
          value={manual}
        />
      )}
      <p role="status" className="text-sm font-semibold text-accent">
        {note}
      </p>
      {!status && code === null && (
        <div className="flex gap-2">
          {!!cursor.length && (
            <Button onClick={() => page(cursor.slice(0, -1))}>Previous</Button>
          )}
          {rows.length > 8 && (
            <Button onClick={() => page([...cursor, rows[7].listing_id])}>
              Next
            </Button>
          )}
        </div>
      )}
      <aside className="space-y-2 text-sm text-muted">
        <p>
          Publishing shares your Discord profile with signed-in Discord traders.
          Up to 3 open listings, 10 per day and 1 per minute.
        </p>
        <p>
          Offers are unverified. Check the variant, quantity and gems in the
          game before accepting. Never share a login code.
        </p>
      </aside>
    </div>
  );
}
