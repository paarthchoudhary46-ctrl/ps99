"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Plus,
  Search,
  RefreshCw,
  ArrowLeft,
  MessageCircle,
  Copy,
  ArrowLeftRight,
  Clock,
  SlidersHorizontal,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/Button";
import { GameArt } from "@/components/ui/GameArt";
import { inputClass } from "@/components/catalogue/Shared";
import { DISCORD_INVITE } from "@/lib/site";
import { parseAd, parseOffer } from "@/lib/trade-link";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  loadCatalogueByVariantIds,
  type ItemView,
} from "@/lib/supabase/catalogue-view";
import { Composer, type Draft } from "./Composer";
import { Offer, lookup, describe } from "./Offer";

type Listing = Draft & {
  listing_id: number;
  expires_at: string;
  mine: boolean;
  discord_id: string | null;
};
const card = "rounded-2xl border border-border bg-surface p-4 sm:p-5";
const purple = "bg-violet-600 hover:bg-violet-700";
const blank: Draft = { offer: "", alias: "", description: "" };
const key = "ps99-draft-v1";
function elapsed(expiry: string, now: number) {
  const minutes = Math.floor((now - Date.parse(expiry) + 86400000) / 60000);
  return minutes < 1
    ? "Just now"
    : minutes < 60
      ? minutes + "m ago"
      : Math.floor(minutes / 60) + "h ago";
}
export function TradeBoard() {
  const params = useSearchParams(),
    router = useRouter();
  const code = params.get("offer"),
    create = params.has("create"),
    single = params.get("ad");
  const browse = !create && code === null && single === null;
  const [term, search] = useState(""),
    [side, select] = useState("all"),
    [mine, filter] = useState(false);
  const [cursor, page] = useState<number[]>([]),
    before = cursor.at(-1) ?? null;
  const [signed, sign] = useState(false),
    [busy, lock] = useState(false);
  const [version, refresh] = useState(0);
  const [rows, setRows] = useState<Listing[]>([]),
    [items, setItems] = useState<ItemView[]>([]);
  const [status, setStatus] = useState("Loading ads…"),
    [note, notify] = useState(""),
    [manual, showText] = useState("");
  const [draft, setDraft] = useState<Draft>(blank);
  const [now, tick] = useState(() => Date.now());
  useEffect(() => {
    const c = getSupabaseClient();
    if (!c) return;
    const { data } = c.auth.onAuthStateChange((_, session) => {
      const discord = !!session?.user.identities?.some(
        (i) => i.provider === "discord",
      );
      sign(discord);
      if (!discord) filter(false);
    });
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => {
      clearInterval(timer);
      data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (/(?:^|[?#&])error(?:_code)?=/.test(location.search + location.hash)) {
      history.replaceState(history.state, "", location.pathname);
      notify("Discord sign-in was cancelled or could not finish.");
    }
    try {
      const raw = sessionStorage.getItem(key);
      if (raw) {
        const saved = JSON.parse(raw);
        if (
          saved &&
          parseAd(saved.offer) &&
          typeof saved.alias === "string" &&
          typeof saved.description === "string"
        ) {
          setDraft(saved);
          if (
            saved.resume &&
            Date.now() - saved.time < 900000 &&
            location.search === ""
          ) {
            sessionStorage.setItem(
              key,
              JSON.stringify({ ...saved, resume: false }),
            );
            router.replace("/trading/?create=1&offer=" + saved.offer);
          }
        }
      }
    } catch {}
  }, [router]);
  useEffect(() => {
    let live = true;
    showText("");
    setStatus("Loading ads…");
    async function load() {
      let list: Listing[] = [];
      if (code !== null) {
        if (!parseAd(code)) throw Error();
        list = [
          {
            ...blank,
            offer: code,
            listing_id: 0,
            expires_at: "",
            mine: false,
            discord_id: null,
          },
        ];
      } else if (!create) {
        const c = getSupabaseClient();
        if (!c || (single !== null && !/^[1-9]\d{0,14}$/.test(single)))
          throw Error();
        const { data, error } = await c.rpc("browse_trade_ads", {
          p_term: single ? "" : term.trim(),
          p_side: single ? "all" : side,
          p_mine: !single && mine,
          p_before: single ? null : before,
          p_id: single ? Number(single) : null,
        });
        if (error || !Array.isArray(data)) throw Error();
        list = data;
      }
      const ids = list.slice(0, 8).flatMap((l) => {
        const parsed = parseAd(l.offer);
        if (!parsed) throw Error();
        return parsed.flatMap((s) => s.items.map((i) => i.id));
      });
      const catalogue = ids.length
        ? (await loadCatalogueByVariantIds([...new Set(ids)], true)).items
        : [];
      if (ids.some((id) => !lookup(catalogue, id))) throw Error();
      if (live) {
        setRows(list);
        setItems(catalogue);
        tick(Date.now());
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
                : "Could not load ads. Please retry.",
            );
        }),
      term && browse ? 300 : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [term, side, before, mine, signed, version, code, create, single, browse]);
  function save(d: Draft, resume = false) {
    setDraft(d);
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({ ...d, resume, time: Date.now() }),
      );
      return true;
    } catch {
      return false;
    }
  }
  async function login(d?: Draft) {
    const c = getSupabaseClient();
    if (!c) return notify("Account connection unavailable.");
    if (d && !save(d, true))
      return notify(
        "Enable browser storage to keep this offer during sign-in.",
      );
    try {
      if (!d) sessionStorage.removeItem(key);
      const { error } = await c.auth.signInWithOAuth({
        provider: "discord",
        options: { redirectTo: location.origin + "/trading/" },
      });
      if (error) throw error;
    } catch {
      notify("Discord sign-in unavailable.");
    }
  }
  async function submit(d: Draft, publish: boolean) {
    notify("");
    if (!publish) {
      save(d);
      router.push("/trading/?offer=" + d.offer);
      return;
    }
    if (!signed) return login(d);
    const c = getSupabaseClient();
    if (!c || busy) return;
    lock(true);
    try {
      const { data, error } = await c.rpc("post_trade_ad", {
        p_offer: d.offer,
        p_alias: d.alias,
        p_description: d.description,
      });
      if (error || !data) {
        notify(
          error?.message.includes("limit")
            ? "Check for a duplicate ad or a posting limit. Wait a minute between posts."
            : "Could not post. Check your Discord login, nickname and items.",
        );
        return;
      }
      try {
        sessionStorage.removeItem(key);
      } catch {}
      setDraft(blank);
      page([]);
      search("");
      select("all");
      filter(true);
      router.push("/trading/?ad=" + data);
      notify("Trade ad published for 24 hours.");
    } catch {
      notify(
        "Could not confirm publication. Check My ads before trying again.",
      );
    } finally {
      lock(false);
    }
  }
  async function closeAd(id: number, completed: boolean) {
    const c = getSupabaseClient();
    if (!c || busy) return;
    if (
      !window.confirm(
        completed
          ? "Mark this ad completed and remove it from search?"
          : "Cancel this trade ad?",
      )
    )
      return;
    lock(true);
    try {
      const { data, error } = await c.rpc("close_trade", {
        p_id: id,
        p_completed: completed,
      });
      if (error || !data) throw Error();
      page([]);
      refresh((x) => x + 1);
      notify(completed ? "Ad marked completed." : "Ad cancelled.");
      if (single) router.replace("/trading/");
    } catch {
      notify("Unable to close this ad. Please refresh.");
    } finally {
      lock(false);
    }
  }
  const initial =
    code && draft.offer === code ? draft : { ...blank, offer: code ?? "" };
  const visible = rows
    .slice(0, 8)
    .filter((r) => !r.expires_at || Date.parse(r.expires_at) > now);
  function reset() {
    page([]);
    search("");
    filter(false);
    select("all");
    notify("");
    refresh((x) => x + 1);
  }
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
            {create
              ? "Create trade ad"
              : code !== null
                ? "Trade preview"
                : single
                  ? "Trade ad"
                  : "Trade ads"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {create
              ? "Choose what you have and what you want."
              : "Find your next trade and connect on Discord."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!browse && (
            <Link
              className={buttonVariants({ variant: "secondary" })}
              onClick={reset}
              href="/trading/"
            >
              <ArrowLeft size={16} />
              Browse trades
            </Link>
          )}
          {browse && !signed && (
            <Button variant="secondary" onClick={() => login()}>
              Sign in with Discord
            </Button>
          )}
          {!create && (
            <Link
              href="/trading/?create=1"
              onClick={() => notify("")}
              className={buttonVariants() + " " + purple}
            >
              <Plus size={18} />
              Create trade ad
            </Link>
          )}
        </div>
      </header>
      {browse && (
        <section className={card + " space-y-3"}>
          <div className="flex items-center justify-between">
            <label
              htmlFor="trade-search"
              className="flex items-center gap-2 font-semibold"
            >
              <Search size={17} />
              Search items
            </label>
            <button
              className="flex items-center gap-2 text-sm text-muted hover:text-accent"
              onClick={() => {
                page([]);
                refresh((x) => x + 1);
              }}
            >
              <RefreshCw size={14} />
              Refresh
            </button>
          </div>
          <input
            type="search"
            id="trade-search"
            className={inputClass}
            placeholder="Search by pet, item, or gems…"
            value={term}
            maxLength={80}
            onChange={(e) => {
              search(e.target.value);
              page([]);
            }}
          />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="hidden items-center gap-2 text-muted sm:flex">
              <SlidersHorizontal size={15} />
              Search in
            </span>
            <div className="flex rounded-xl bg-background p-1">
              {["all", "offering", "requesting"].map((s) => (
                <button
                  key={s}
                  aria-pressed={s === side}
                  onClick={() => {
                    select(s);
                    page([]);
                  }}
                  className={
                    "rounded-lg px-3 py-2 text-xs font-bold capitalize sm:text-sm " +
                    (side === s
                      ? "bg-violet-600 text-white"
                      : "text-muted hover:text-foreground")
                  }
                >
                  {s}
                </button>
              ))}
            </div>
            {signed && (
              <button
                aria-pressed={mine}
                className={
                  "ml-auto rounded-xl border border-border px-4 py-2 font-bold " +
                  (mine ? "bg-violet-600 text-white" : "bg-surface-2")
                }
                onClick={() => {
                  filter(!mine);
                  page([]);
                }}
              >
                My ads
              </button>
            )}
          </div>
        </section>
      )}
      {status ? (
        <div role="status" className={card}>
          {status}{" "}
          {status.startsWith("Could") && (
            <Button onClick={() => refresh((v) => v + 1)}>Retry</Button>
          )}
        </div>
      ) : create ? (
        <Composer
          key={code || "new"}
          initial={initial}
          catalogue={items}
          signed={signed}
          onSubmit={submit}
          busy={busy}
        />
      ) : !visible.length ? (
        <section className={card + " py-10 text-center"}>
          <GameArt name="booth" className="mx-auto mb-3 w-24" />
          <h2 className="text-xl font-bold">
            {single
              ? "Ad expired or closed"
              : term
                ? "No matching ads"
                : mine
                  ? "No active ads of yours"
                  : "No active trade ads yet"}
          </h2>
          <p className="my-3 text-sm text-muted">
            {term
              ? "Try a shorter name or search both sides."
              : "Offer a pet, item or gems. You can leave requests open."}
          </p>
          {term || mine || cursor.length ? (
            <button onClick={reset} className="font-bold text-accent">
              Clear filters
            </button>
          ) : (
            <Link className="font-bold text-accent" href="/trading/?create=1">
              Create an ad →
            </Link>
          )}
        </section>
      ) : (
        visible.map((l) => {
          const sides = parseAd(l.offer)!;
          const ad = l.listing_id ? l : initial;
          const url = l.listing_id
            ? "/trading/?ad=" + l.listing_id
            : "/trading/?offer=" + l.offer;
          return (
            <article
              key={l.listing_id}
              className={card + " space-y-4 border-violet-400/30"}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-500/20 text-lg font-black">
                    {ad.alias[0]?.toUpperCase() || "?"}
                  </span>
                  <div className="min-w-0 break-all">
                    <h2 className="font-bold">
                      {ad.alias || "Your offer"}
                      {l.mine ? " · You" : ""}
                    </h2>
                    <span className="flex items-center gap-1 text-xs text-muted">
                      <Clock size={12} />
                      {l.expires_at ? (
                        <Link
                          title={
                            "Expires " + new Date(l.expires_at).toLocaleString()
                          }
                          href={url}
                        >
                          {elapsed(l.expires_at, now)} · #{l.listing_id}
                        </Link>
                      ) : (
                        "Preview only"
                      )}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!!l.listing_id &&
                    !l.mine &&
                    (signed &&
                    l.discord_id &&
                    /^\d{15,21}$/.test(l.discord_id) ? (
                      <a
                        className={
                          buttonVariants({ size: "sm" }) + " " + purple
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        href={"https://discord.com/users/" + l.discord_id}
                      >
                        <MessageCircle size={15} />
                        Discord
                      </a>
                    ) : (
                      <Button size="sm" onClick={() => login()}>
                        Sign in to contact
                      </Button>
                    ))}
                  {parseOffer(l.offer) && (
                    <Link
                      className={buttonVariants({
                        size: "sm",
                        variant: "secondary",
                      })}
                      href={"/calculator/?offer=" + l.offer}
                    >
                      <ArrowLeftRight size={15} />
                      Compare RAP
                    </Link>
                  )}
                </div>
              </div>
              <Offer items={items} sides={sides} />
              {ad.description && (
                <div className="rounded-xl border border-border p-3">
                  <h3 className="mb-1 text-xs font-bold text-muted">
                    Description
                  </h3>
                  <p className="break-words text-sm">{ad.description}</p>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    const msg =
                      "Offering: " +
                      describe(sides[0], items) +
                      "\nLooking for: " +
                      describe(sides[1], items) +
                      "\n" +
                      location.origin +
                      url;
                    try {
                      await navigator.clipboard.writeText(msg);
                      notify("Copied. Paste your offer in #trading.");
                    } catch {
                      showText(msg);
                    }
                  }}
                >
                  <Copy size={14} />
                  Copy for Discord
                </Button>
                {l.mine ? (
                  <>
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => closeAd(l.listing_id, true)}
                    >
                      Mark completed
                    </Button>
                    <Button
                      size="sm"
                      disabled={busy}
                      variant="secondary"
                      onClick={() => closeAd(l.listing_id, false)}
                    >
                      Cancel ad
                    </Button>
                  </>
                ) : (
                  !l.listing_id && (
                    <Link
                      className={buttonVariants({ size: "sm" }) + " " + purple}
                      href={"/trading/?create=1&offer=" + l.offer}
                    >
                      Edit &amp; publish
                    </Link>
                  )
                )}
              </div>
              {!l.listing_id && (
                <p className="text-xs text-muted">
                  Preview links share items and gems only. Review your ad before
                  publishing.
                </p>
              )}
            </article>
          );
        })
      )}
      {manual && (
        <textarea
          className={inputClass + " h-32"}
          readOnly
          aria-label="Copy offer manually"
          onFocus={(e) => e.target.select()}
          value={manual}
        />
      )}
      {note && (
        <p
          className="sticky bottom-4 z-10 rounded-xl border border-border bg-surface-2 p-3 text-sm font-semibold shadow-lg"
          role="status"
        >
          {note}{" "}
          <button className="float-right" onClick={() => notify("")}>
            Dismiss
          </button>
        </p>
      )}
      {browse && !status && (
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
      <aside className="space-y-1 text-xs leading-relaxed text-muted">
        <p>
          Ad names and offers are unverified. Check quantities in game. Never
          share login codes.{" "}
          <a
            href={DISCORD_INVITE}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-accent"
          >
            Join Discord ↗
          </a>
        </p>
        <p>3 active ads · 10 posts per 24 hours · 1 minute between posts.</p>
      </aside>
    </div>
  );
}
