"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Plus,
  Search,
  RefreshCw,
  ArrowLeft,
  MessageCircle,
  ArrowLeftRight,
  SlidersHorizontal,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/Button";
import { GameArt } from "@/components/ui/GameArt";
import { inputClass } from "@/components/catalogue/Shared";
import { DiscordLink } from "@/components/SiteContent";
import { parseAd, parseOffer } from "@/lib/trade-link";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  loadCatalogueByVariantIds,
  type ItemView,
} from "@/lib/supabase/catalogue-view";
import { timeAgo } from "@/lib/format";
import { usePrices } from "@/components/catalogue/PriceInfo";
import { Composer, preference, Preferences, type Draft } from "./Composer";
import { Offer, lookup } from "./Offer";


import { Avatar, TraderSettings, TraderActions, type TraderCard } from "./TraderSocial";

type Listing = Draft & {
  trader?: TraderCard;
  ad_id?: number;
  reply_status?: string;
  listing_id: number;
  expires_at: string;
  sent_at?: string;
  mine: boolean;
  discord_id: string | null;
};
const card = "rounded-2xl border border-border bg-surface p-4 sm:p-5";
const purple = "bg-violet-600 hover:bg-violet-700";
const blank: Draft = { offer: "", alias: "", description: "" };
const key = "ps99-trade-return";
export function TradeBoard() {
  const params = useSearchParams(),
    router = useRouter();
  const code = params.get("offer"),
    create = params.has("create") || code !== null,
    inbox = !create && params.has("inbox"),
    single = create || inbox ? null : params.get("ad");
  const browse = !create && !inbox && !single;
  const [reply, setReply] = useState<number | null>(null);
  const account = useRef("");
  const [viewer, setViewer] = useState("");
  const [unread, setUnread] = useState<Map<number, string>>(new Map());
  const [revision, sync] = useState(0);
  const [alias, setAlias] = useState("");
  const [term, search] = useState(""),
    [side, select] = useState("all"),
    [mine, filter] = useState(false);
  const [cursor, page] = useState<number[]>([]),
    before = cursor.at(-1) ?? null;
  const [signed, sign] = useState(false),
    [busy, lock] = useState(false);
  const [blockVersion, changedBlocks] = useState(0);
  const [version, refresh] = useState(0);
  const [rows, setRows] = useState<Listing[]>([]),
    [items, setItems] = useState<ItemView[]>([]);
  const [status, setStatus] = useState("Loading ads…"),
    [note, notify] = useState("");
  const prices = usePrices(items.flatMap(i=>i.variants.map(v=>v.variant.id)));
  const [delay,setDelay] = useState<number|null>(null);
  useEffect(()=>{
    let live=true;
    async function readDelay(){
      if(document.hidden) return;
      const r=await getSupabaseClient()?.rpc("trade_slowmode");
      if(live && Number.isInteger(r?.data)) setDelay(r?.data);
    }
    void readDelay();
    const timer=setInterval(readDelay,60000);
    document.addEventListener("visibilitychange",readDelay);
    return ()=>{live=false;clearInterval(timer);document.removeEventListener("visibilitychange",readDelay);};
  },[version]);
  const [now, tick] = useState(() => Date.now());
  useEffect(() => {
    const c = getSupabaseClient();
    if (!c) return;
    const { data } = c.auth.onAuthStateChange((_, session) => {
      const discord = !!session?.user.identities?.some(
        (i) => i.provider === "discord",
      );
      const id = discord ? session!.user.id : "";
      if (account.current !== id) {
        account.current = id;
        setViewer(id);
        setUnread(new Map());
        setRows([]);
        setReply(null);
        page([]);
        notify("");
      }
      sign(discord);
      setAlias(discord ? "Trader_" + session!.user.id.slice(0, 8) : "");
      if (!discord && _ === "SIGNED_OUT") {
        setReply(null);
        setRows([]);
      }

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
      try {
        sessionStorage.removeItem(key);
      } catch {}
      return;
    }
    try {
      const v = sessionStorage.getItem(key);
      sessionStorage.removeItem(key);
      if (!v || location.search || location.hash.includes("error")) return;
      const { target, time } = JSON.parse(v);
      if (
        Date.now() - time < 900000 &&
        /^\/trading\/\?(create=1(&offer=[0-9.,~]+)?|ad=[0-9]+|inbox=1)$/.test(
          target,
        )
      )
        router.replace(target);
    } catch {}
  }, [router]);
  useEffect(() => {
    let live = true;
    setReply(null);
    setStatus("Loading ads…");
    async function load() {
      let list: Listing[] = [];
      if ((create || inbox) && !signed) {
        if (live) {
          setRows([]);
          setStatus("");
        }
        return;
      }
      if (inbox) {
        const c = getSupabaseClient();
        if (!c) throw Error();
        const { data, error } = await c.rpc("trade_inbox_with_time", {
          p_before: before,
        });
        if (error || !Array.isArray(data)) throw Error();
        list = data.map((x: Listing) => ({
          ...x,
          alias: x.mine ? "Sent counteroffer" : "Received counteroffer",
          description: "",
        }));
      } else if (code !== null) {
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
      if (signed && !create && list.length) {
        try {
          const result = await getSupabaseClient()?.rpc("trader_cards", {
            p_ids: list.slice(0, 8).map((row) => row.listing_id),
            p_inbox: inbox,
          });
          if (result?.data && !result.error) {
            const cards = result.data as Record<number, TraderCard>;
            list = list.map((row) => ({ ...row, trader: cards[row.listing_id] }));
          }
        } catch {
          // The existing ad and inbox still work if profiles are unavailable.
        }
      }
      const ids = list.slice(0, 8).flatMap((l) => {
        const parsed = parseAd(l.offer);
        if (!parsed) throw Error();
        return parsed.flatMap((s) => s.items.map((i) => i.id));
      });
      const catalogue = ids.length
        ? (await loadCatalogueByVariantIds([...new Set(ids)], true)).items
        : [];
      if (!inbox && ids.some((id) => !lookup(catalogue, id))) throw Error();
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
  }, [
    term,
    side,
    before,
    mine,
    signed,
    viewer,
    version,
    code,
    create,
    single,
    browse,
    inbox,
  ]);
  async function login(target = "") {
    const c = getSupabaseClient();
    if (!c) return notify("Account connection unavailable.");
    try {
      if (target)
        sessionStorage.setItem(
          key,
          JSON.stringify({ target, time: Date.now() }),
        );
      else sessionStorage.removeItem(key);
      const { error } = await c.auth.signInWithOAuth({
        provider: "discord",
        options: { redirectTo: location.origin + "/trading/" },
      });
      if (error) throw error;
    } catch {
      notify("Discord sign-in unavailable.");
    }
  }
  async function submit(d: Draft) {
    notify("");
    if (!signed) return login("/trading/" + location.search);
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
          error?.message.match(/^Slowmode [0-9]+$/)
            ? "Slowmode · You can post again in " + Number(error.message.split(" ")[1]) + "s."
            : error?.message.includes("limit")
            ? "Check for a duplicate ad or a posting limit."
            : "Could not post. Check your Discord login, note and items.",
        );
        return;
      }
      page([]);
      search("");
      select("all");
      filter(false);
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
  const initial = { ...blank, alias, offer: code ?? "" };
  async function respond(id: number, action: string, d?: Draft) {
    const c = getSupabaseClient();
    if (!signed || busy || !c) return;
    lock(true);
    notify("");
    try {
      const { data, error } = d
        ? await c.rpc("reply_to_trade", { p_ad: id, p_proposal: d.offer })
        : await c.rpc("respond_trade_reply", { p_reply: id, p_action: action });
      if (error || !data) {
        notify(
          error?.code === "23505"
            ? "You already replied to this ad. Check Counteroffers."
            : error?.message.includes("limit")
              ? "Counteroffer limit reached."
              : "Could not update this offer. Refresh to check if it is still open.",
        );
        return;
      }
      if (d) {
        reset();
        router.push("/trading/?inbox=1");
        notify("Counteroffer sent privately. Check here for replies.");
      } else {
        refresh((x) => x + 1);
        notify(
          action === "interested"
            ? "Interest recorded. Contact the trader on Discord to arrange the trade."
            : "Counteroffer " + action + ".",
        );
      }
    } catch {
      notify("Refresh Counteroffers to check the status.");
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    const client = getSupabaseClient();
    if (!viewer || !client) return;
    let live = true, pending = false;
    async function check() {
      if (!client || pending || document.hidden) return;
      pending = true;
      try {
        const { data, error } = await client.rpc("unread_trade_replies");
        if (!live || account.current !== viewer || error || !Array.isArray(data)) return;
        const next = new Map<number, string>();
        for (const row of data) next.set(row.reply_id, row.reply_state);
        setUnread(next);
      } catch {
        // Keep the last successful count until the next check.
      } finally {
        pending = false;
      }
    }
    void check();
    const interval = setInterval(check, 60000);
    document.addEventListener("visibilitychange", check);
    return () => {
      live = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", check);
    };
  }, [viewer, revision, inbox, version]);

  async function markRead(row: Listing) {
    const client = getSupabaseClient();
    if (!client || !viewer || busy || account.current !== viewer) return;
    lock(true);
    try {
      const { data, error } = await client.rpc("read_trade_reply", {
        p_reply: row.listing_id,
        p_state: row.reply_status,
      });
      if (account.current !== viewer) return;
      if (error) throw error;
      if (!data) refresh((v) => v + 1);
      else setUnread((prev) => {
        const next = new Map(prev);
        if (next.get(row.listing_id) === row.reply_status) next.delete(row.listing_id);
        return next;
      });
      sync((v) => v + 1);
    } catch {
      if (account.current === viewer) notify("Could not mark as read. Please retry.");
    } finally {
      lock(false);
    }
  }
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
              : inbox
                ? "Counteroffers"
                : single
                  ? "Trade ad"
                  : "Trade ads"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {create
              ? "Choose what you have and what you want."
              : inbox
                ? "Private offers on active ads. Refresh to see responses. Trades happen in game."
                : "Post an ad, make a counteroffer or connect on Discord."}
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
          {signed && !inbox && (
            <Link
              onClick={reset}
              href="/trading/?inbox=1"
              className={buttonVariants({ variant: "secondary" })}
            >
              Counteroffers{unread.size > 0 && (
                <span className="rounded-full bg-violet-600 px-2 text-xs font-bold text-white">{unread.size} unread</span>
              )}
            </Link>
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

      {viewer && !create && (
        <TraderSettings key={viewer + ":" + blockVersion} reload={() => refresh((v) => v + 1)} />
      )}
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
      {inbox && signed && (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={reset}>Refresh counteroffers</Button>
          <span role="status" className="text-sm font-bold text-accent">
            {unread.size > 0 ? unread.size + " unread across all pages" : ""}
          </span>
        </div>
      )}
      {(create || inbox) && !signed ? (
        <section className={card + " space-y-4 text-center"}>
          <GameArt name="booth" className="mx-auto w-24" />
          <h2 className="text-xl font-bold">Continue with Discord</h2>
          <p className="mx-auto max-w-md text-sm text-muted">
            Your first sign-in creates your trader account. Signed-in traders
            can open your Discord profile from your ads. No posts are sent to
            Discord.
          </p>
          <Button
            onClick={() =>
              login(
                inbox
                  ? "/trading/?inbox=1"
                  : "/trading/?create=1" +
                      (code && parseAd(code) ? "&offer=" + code : ""),
              )
            }
          >
            Sign in with Discord
          </Button>
        </section>
      ) : status ? (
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
          onSubmit={submit}
          busy={busy}
        />
      ) : !visible.length ? (
        <section className={card + " py-10 text-center"}>
          <GameArt name="booth" className="mx-auto mb-3 w-24" />
          <h2 className="text-xl font-bold">
            {inbox
              ? "No counteroffers on active ads"
              : single
                ? "Ad expired or closed"
                : term
                  ? "No matching ads"
                  : mine
                    ? "No active ads of yours"
                    : "No active trade ads yet"}
          </h2>
          <p className="my-3 text-sm text-muted">
            {inbox
              ? "Send an offer from a trade ad or post your own to receive one."
              : term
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
          // The public board returns the exact 24-hour expiry. Inbox replies have their own send time.
          const sent = inbox ? l.sent_at : l.expires_at ? new Date(Date.parse(l.expires_at)-86400000).toISOString() : undefined;
          const ad = l;
          const url = "/trading/?ad=" + (l.ad_id ?? l.listing_id);
          const intent = preference(l.description)?.[0] || "";
          const detail = l.description.replace(
            /^\[(Upgrade|Downgrade|Adds|Offers)\] ?/,
            "",
          );
          return (
            <article
              key={l.listing_id}
              className="space-y-2.5 rounded-2xl border border-border bg-surface p-3 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar url={l.trader?.avatar} label={l.trader?.name || ad.alias} />
                  <div className="min-w-0 break-all">
                    <h2 className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
                      {l.trader?.name ? <><bdi>{l.trader.name}</bdi> · {ad.alias}</> : ad.alias || "Your offer"}
                      {inbox && l.reply_status && unread.get(l.listing_id) === l.reply_status && (
                        <span className="ml-2 rounded-full bg-violet-600 px-2 py-1 text-xs text-white">Unread</span>
                      )}
                      {l.mine && !inbox ? " · You" : ""}
                    </h2>
                    {l.trader?.profile && <Link className="mr-2 text-xs font-bold text-accent" href={"/trader/?id="+l.trader.profile}>Trader profile →</Link>}
                    {l.trader && (
                      <span className="mr-2 text-xs text-muted">
                        {l.trader.positive + l.trader.negative
                          ? "Trader feedback · " + l.trader.positive + " positive · " + l.trader.negative + " negative"
                          : "No feedback yet"}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-xs text-muted">
                      <Link href={url}>
                        {sent && <time dateTime={sent}>{timeAgo(sent)}</time>}
                        {inbox && " · " + l.reply_status}
                      </Link>
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!!l.listing_id &&
                    (!l.mine || inbox) &&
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
                        Contact on Discord
                      </a>
                    ) : (
                      <Button size="sm" onClick={() => login(url)}>
                        Sign in to contact
                      </Button>
                    ))}
                  {parseOffer(l.offer) && (
                    <Link
                      className={buttonVariants({
                        size: "sm",
                        variant: "secondary",
                      })}
                      href={"/calculator/?offer=" + (l.mine ? l.offer : l.offer.split("~").reverse().join("~"))}
                    >
                      <ArrowLeftRight size={15} />
                      Compare trade
                    </Link>
                  )}
                </div>
              </div>
              {inbox && (
                <p className="text-sm font-bold">
                  {l.mine
                    ? "You are offering the left side."
                    : "The sender offers the left side and wants the right side from you."}
                </p>
              )}
              <Offer items={items} sides={sides} prices={prices?.rows}
                request={intent ? <Preferences value={intent}/> : null} />
              {detail && (
                <div className="rounded-xl border border-border p-3">
                  <h3 className="mb-1 text-xs font-bold text-muted">
                    Description
                  </h3>
                  <p className="break-words text-sm">{detail}</p>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {inbox ? (
                  <>
                    <Link
                      className={buttonVariants({
                        variant: "secondary",
                        size: "sm",
                      })}
                      onClick={reset}
                      href={url}
                    >
                      View original ad
                    </Link>
                    {l.reply_status && unread.get(l.listing_id) === l.reply_status && (
                      <Button variant="secondary" disabled={busy} onClick={() => markRead(l)}>
                        Mark as read
                      </Button>
                    )}
                    {l.mine &&
                      ["pending", "interested"].includes(l.reply_status!) && (
                        <Button
                          disabled={busy}
                          onClick={() => respond(l.listing_id, "withdrawn")}
                        >
                          Withdraw
                        </Button>
                      )}
                    {!l.mine && l.reply_status === "pending" && (
                      <>
                        <Button
                          disabled={busy}
                          onClick={() => respond(l.listing_id, "interested")}
                        >
                          Interested
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={busy}
                          onClick={() => respond(l.listing_id, "declined")}
                        >
                          Decline
                        </Button>
                      </>
                    )}
                  </>
                ) : l.mine ? (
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
                  <Button
                    disabled={busy}
                    onClick={() =>
                      signed
                        ? setReply(reply === l.listing_id ? null : l.listing_id)
                        : login(url)
                    }
                  >
                    {reply === l.listing_id
                      ? "Cancel reply"
                      : signed
                        ? "Make counteroffer"
                        : "Sign in to make an offer"}
                  </Button>
                )}
              </div>
              {signed && !inbox && !l.mine && reply === l.listing_id && (
                <Composer
                  key={l.listing_id}
                  reply
                  initial={{
                    ...blank,
                    alias,
                    offer: l.offer,
                  }}
                  catalogue={items}
                  busy={busy}
                  onSubmit={(d) => respond(l.listing_id, "", d)}
                />
              )}
              {signed && !create && (inbox || !l.mine) && (
                <TraderActions
                  key={viewer + ":" + inbox + ":" + l.listing_id}
                  id={l.listing_id}
                  inbox={inbox}
                  eligible={inbox && l.reply_status === "interested"}
                  card={l.trader}
                  done={(message, blocked) => {
                    if (account.current !== viewer) return;
                    if (blocked) {
                      changedBlocks((v) => v + 1);
                      page([]);
                    }
                    notify(message);
                    refresh((v) => v + 1);
                  }}
                />
              )}
            </article>
          );
        })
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
      {(browse || (inbox && signed)) && !status && (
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
          <DiscordLink
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-accent"
          >
            Join Discord ↗</DiscordLink>
        </p>
        <p>Up to 3 active ads per trader · 10 posts per 24 hours
          {delay!==null && delay>0 && <> · Slowmode {delay} min</>}</p>
      </aside>
    </div>
  );
}
