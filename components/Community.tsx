"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useSite } from "@/components/SiteStaff";
import { Button } from "@/components/ui/Button";
import { PrizeCard, type Prize } from "./PrizeCard";
import { DiscordLink } from "./SiteContent";
type Draw = Prize & {id:string; won:boolean; delivered:boolean; entered:boolean; selected:boolean; awarded:number};
async function call(name: string, args: Record<string, unknown> = {}) {
  const r = await getSupabaseClient()?.rpc(name, args);
  if (!r || r.error) throw Error();
  return r.data;
}
export function DrawList() {
  const { state, user, error } = useSite();
  return error ? (
    <p>Giveaways unavailable.</p>
  ) : !state ? (
    <p>Loading giveaways…</p>
  ) : (
    <Draws
      key={user + state.role}
      eligible={state.signed && state.role === "user" && !state.banned}
      signed={state.signed}
    />
  );
}
function Draws({ eligible, signed }: { eligible: boolean; signed: boolean }) {
  const [rows, set] = useState<Draw[]>(),
    [busy, lock] = useState(false),
    [message, say] = useState(""),
    [version, refresh] = useState(0);
  const [now,tick]=useState(Date.now);
  useEffect(()=>{
    const next=rows?.filter(r=>r.active && !r.drawn && Date.parse(r.ends)>now).map(r=>Date.parse(r.ends)).sort((a,b)=>a-b)[0];
    if(!next) return;
    const t=setTimeout(()=>{tick(Date.now());refresh(v=>v+1)},Math.min(2147483647,Math.max(0,next-Date.now()+50)));
    return ()=>clearTimeout(t);
  },[rows,now]);
  useEffect(() => {
    let live = true,
      seq = 0;
    async function load() {
      if (document.hidden) return;
      const token = ++seq;
      try {
        const result = await call("giveaway_list");
        if (!Array.isArray(result)) throw Error();
        if (live && token === seq) { set(result); tick(Date.now()); }
      } catch {
        if (live) say("Could not refresh giveaways. Please retry.");
      }
    }
    void load();
    const timer = setInterval(load, 60000);
    document.addEventListener("visibilitychange", load);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [version]);
  async function enter(row: Draw) {
    lock(true);
    try {
      if (
        !(await call("enter_draw", { p_event: row.id, p_join: !row.entered }))
      )
        throw Error();
      say(row.entered ? "Entry withdrawn." : "Entered " + row.title + ".");
    } catch {
      say("Entry unavailable. Check your sign-in and closing time.");
    } finally {
      lock(false);
      refresh((v) => v + 1);
    }
  }
  return <div>
    <div className="mb-4 flex items-center justify-between gap-3 text-sm text-muted">
      <p>One entry per Discord account. Staff and restricted accounts cannot enter.</p>
      <button className="font-semibold text-accent" onClick={()=>{say("");refresh(v=>v+1)}}>Refresh</button>
    </div>
    <p role="status" className="mb-3 text-sm text-accent">{message}</p>
    {!rows && !message && "Loading giveaways…"}
    {rows && !rows.some(r=>r.active) && <div className="mb-6 rounded-2xl border border-dashed border-border bg-surface p-6 text-center">
      <h2 className="text-lg font-bold">No live giveaways</h2>
      <DiscordLink className="text-sm text-accent" target="_blank" rel="noopener noreferrer">Join Discord for the next announcement →</DiscordLink>
    </div>}
    {[true,false].map(active=>{
      const group=rows?.filter(r=>r.active===active);
      if(!group?.length) return null;
      return <section key={String(active)} className="mb-6">
        <h2 className="mb-3 text-lg font-semibold">{active?"Open giveaways":"Recent results"}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {group.map(r=><PrizeCard key={r.id} prize={r}>
            {r.automatic && (r.drawn ?
              <div className="text-sm font-semibold">{r.won ?
                r.delivered ? "You won · Prize delivered" : <DiscordLink className="text-success" target="_blank" rel="noopener noreferrer">You won! Contact the host on Discord →</DiscordLink>
                : r.selected ? (r.entered?"Your entry was not selected.":r.awarded+" "+(r.awarded===1?"winner":"winners")+" selected") : "No eligible entries"}</div>
              : Date.parse(r.ends)<=now ? <p>Drawing shortly…</p>
              : !signed ? <Link className="block rounded-xl bg-primary p-3 text-center text-sm font-bold text-white" href="/account/">Sign in with Discord to enter</Link>
              : eligible || r.entered ? <Button className="w-full" disabled={busy} variant={r.entered?"secondary":"primary"} onClick={()=>enter(r)}>{r.entered?"Withdraw entry":"Enter giveaway"}</Button>
              : <p className="text-sm">This account is ineligible.</p>)}
          </PrizeCard>)}
        </div>
      </section>
    })}
  </div>;
}
export function ProfileSwitch() {
  const [token, set] = useState<string | null>(),
    [busy, lock] = useState(false),
    [error, fail] = useState(false);
  useEffect(() => {
    let live = true;
    call("my_trader_page")
      .then((r) => {
        if (live) set(r);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, []);
  async function save() {
    lock(true);
    try {
      set(await call("my_trader_page", { enabled: !token }));
      fail(false);
    } catch {
      fail(true);
    } finally {
      lock(false);
    }
  }
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
      <h2 className="font-bold">Public trader profile</h2>
      <p className="text-sm text-muted">
        Shows a generated name, feedback totals and active public ads.
        Inventory, wishlist and Discord identity stay off this page.
        Unpublishing invalidates the link.
      </p>
      {token !== undefined && (
        <Button variant="secondary" disabled={busy} onClick={save}>
          {token ? "Unpublish profile" : "Publish profile"}
        </Button>
      )}
      {token && (
        <Link
          className="ml-3 font-semibold text-accent"
          href={"/trader/?id=" + token}
        >
          View profile →
        </Link>
      )}
      {error && <p role="alert">Could not update profile. Reload and retry.</p>}
    </section>
  );
}
type PublicTrader = {
  alias: string;
  positive: number;
  negative: number;
  ads: { id: string; description: string; expires: string }[];
};
export function Trader({ id }: { id: string }) {
  const [data, set] = useState<PublicTrader | null>();
  useEffect(() => {
    let live = true;
    call("trader_page", { profile: id })
      .then((r) => {
        if (live) set(r);
      })
      .catch(() => {
        if (live) set(null);
      });
    return () => {
      live = false;
    };
  }, [id]);
  if (data === undefined) return <p>Loading trader…</p>;
  if (!data) return <p>Trader profile unavailable.</p>;
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold">{data.alias}</h1>
      <p>
        Trader feedback · {data.positive} positive · {data.negative} negative
      </p>
      <p className="text-sm text-muted">
        Feedback reflects interactions. Completed trades are unverified.
      </p>
      <h2 className="text-xl font-bold">Active trade ads</h2>
      {!data.ads.length && <p>No active ads.</p>}
      {data.ads.map((a) => (
        <Link
          key={a.id}
          className="block rounded-2xl border border-border bg-surface p-4"
          href={"/trading/?ad=" + a.id}
        >
          <strong>Ad #{a.id} →</strong> {a.description}
        </Link>
      ))}
      <Link className="block text-accent" href="/trading/">
        Browse trades →
      </Link>
    </section>
  );
}
