"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabase/client";
type Site = {
  signed: boolean;
  role: string;
  paused: boolean;
  banned: boolean;
  notice: string;
  events: { title: string; body: string; ends: string }[];
};
export function useSite() {
  const [state, set] = useState<Site>();
  const [user, change] = useState("");
  const [error, fail] = useState(false);
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      fail(true);
      return;
    }
    let seq = 0,
      live = true,
      current = "";
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      if (!live || document.hidden) return;
      const token = ++seq;
      try {
        const r = await client.rpc("site_status");
        if (!live || token !== seq) return;
        if (r.error || !r.data) throw Error();
        set(r.data);
        fail(false);
      } catch {
        if (live && token === seq) {
          fail(true);
          set(undefined);
        }
      }
    };
    const sub = client.auth.onAuthStateChange((event, session) => {
      const id = session?.user.id || "";
      if (
        id !== current ||
        event === "INITIAL_SESSION" ||
        event === "SIGNED_OUT"
      ) {
        seq++;
        current = id;
        change(id);
        set(undefined);
        clearTimeout(timer);
        timer = setTimeout(load, 0);
      }
    });
    const interval = setInterval(load, 120000);
    document.addEventListener("visibilitychange", load);
    return () => {
      live = false;
      clearTimeout(timer);
      clearInterval(interval);
      sub.data.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", load);
    };
  }, []);
  return { state, user, error };
}
function PrizeAlerts(){
  const [count,set]=useState(0);
  useEffect(()=>{
    let active=true;
    async function read(){
      if(document.hidden)return;
      const r=await getSupabaseClient()?.rpc("prize_alerts");
      if(active && !r?.error) set(Number(r?.data)||0);
    }
    void read();
    const timer=setInterval(read,60000);
    document.addEventListener("visibilitychange",read);
    window.addEventListener("prizes-changed",read);
    return ()=>{active=false;clearInterval(timer);document.removeEventListener("visibilitychange",read);window.removeEventListener("prizes-changed",read)};
  },[]);
  return count ? <Link href="/admin/?tab=events" className="rounded-full bg-amber-400/15 px-3 py-1 font-bold text-warning" aria-live="polite">{count} {count===1?"prize":"prizes"} awaiting delivery →</Link>:null;
}
export function SiteBar() {
  const { state: s } = useSite();
  if (!s || (!s.signed && !s.notice && !s.paused)) return null;
  return (
    <div className="border-b border-border bg-surface text-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-end gap-4 px-5 py-2">
        {s.notice && <span className="mr-auto break-words">{s.notice}</span>}
        {s.paused && <strong>Trading paused</strong>}
        {s.banned && <strong>Trading restricted · See your notices</strong>}
        {s.signed && (
          <Link href="/admin/?personal=1" className="font-semibold">
            My tickets & notices
          </Link>
        )}
        {s.role==="owner" && <PrizeAlerts/>}
        {s.role !== "user" && (
          <Link
            href="/admin/"
            className="rounded-full bg-violet-600 px-4 py-1.5 font-bold text-white"
          >
            Admin panel
          </Link>
        )}
      </div>
    </div>
  );
}
export function Events() {
  const { state, error } = useSite();
  return (
    <div className="space-y-4">
      {error ? (
        "Giveaways unavailable."
      ) : !state ? (
        "Loading giveaways…"
      ) : !state.events.length ? (
        <h2 className="font-bold">No active giveaways</h2>
      ) : (
        state.events.map((e, i) => (
          <article key={i}>
            <h2 className="text-xl font-bold">{e.title}</h2>
            <p className="whitespace-pre-wrap break-words">{e.body}</p>
            <p className="text-sm text-muted">
              Ends {new Date(e.ends).toLocaleString()}
            </p>
          </article>
        ))
      )}
    </div>
  );
}
export function Estimates() {
  const [q, query] = useState("");
  const [page, go] = useState(0);
  const [rows, set] = useState<Record<string, string>[]>([]);
  useEffect(() => {
    let live = true;
    const timer = setTimeout(async () => {
      const r = await getSupabaseClient()?.rpc("community_board", {
        p_query: q,
        p_page: page,
      });
      if (live) set(r?.data || []);
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [page, q]);
  if (!rows.length && !q && !page) return null;
  return (
    <details className="my-4 rounded-2xl border border-border bg-surface p-4">
      <summary className="cursor-pointer font-bold">
        Community values · Staff estimates
      </summary>
      <input
        className="my-3 rounded-lg border border-border bg-background p-2"
        placeholder="Find a community value"
        value={q}
        onChange={(e) => {
          query(e.target.value);
          go(0);
        }}
      />
      {rows.slice(0, 20).map((r, i) => (
        <div className="border-t border-border py-3" key={i}>
          <b>
            {r.name} · {r.variant}
          </b>{" "}
          · {BigInt(r.amount).toLocaleString()} gems{" "}
          {r.previous && " · Previously " + BigInt(r.previous).toLocaleString()}
          <p className="text-sm text-muted">
            Demand {r.demand} · {r.trend} ·{" "}
            {new Date(r.updated).toLocaleDateString()}
          </p>
        </div>
      ))}
      {!rows.length && "No matches"}
      {page > 0 && (
        <button className="p-2" onClick={() => go(page - 1)}>
          Previous
        </button>
      )}
      {rows.length > 20 && (
        <button className="p-2" onClick={() => go(page + 1)}>
          Next
        </button>
      )}
    </details>
  );
}
