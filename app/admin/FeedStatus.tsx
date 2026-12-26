"use client";

import { useEffect, useState, useCallback } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";

type Study = {
  day: string;
  days: number;
  sampled: string;
  priced: number;
  held: number;
  comparisons: number;
  wins: number;
  losses: number;
};

type Collector = {
  scheduled: boolean;
  started: string | null;
  finished: string | null;
  pages: number;
  total: number;
  cards: number;
  state: "running" | "held" | "complete" | "paused" | null;
  changed: number | null;
  note: string | null;
};

type Feed = {
  total: number;
  matched: number;
  pending: number;
  updated: string;
  received?:string;
  enabled: boolean;
  key?: string;
};

export function FeedStatus({ owner }: { owner: boolean }) {
  const [collector, setCollector] = useState<Collector>();
  const [study, setStudy] = useState<Study>();
  const [feed, setFeed] = useState<Feed>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const load=useCallback(async(action = "status")=>{
    if (action !== "status" && !window.confirm(
      action === "pause" ? "Stop the current run and pause scheduled imports? Existing prices will stay in place." :
      action === "resume" ? "Resume the daily backup at 13:00 India time?" :
      action === "disable" ? "Disable the external feed key? The hosted schedule will keep running." :
      "Create a new feed key? Any existing key will stop working immediately."
    )) return;
    setBusy(true);
    try {
      const client = getSupabaseClient();
      const control = action === "pause" || action === "resume";
      const status = await client?.rpc("dev_collect_status", { action: control ? action : "status" });
      if (!status?.data || status.error) throw Error();
      setCollector(status.data);
      const r = await client?.rpc("dev_feed_status", { action: control ? "status" : action });
      if (!r?.data || r.error) throw Error();
      setFeed(r.data);
      setError(false);
      if (owner && action === "status") {
        const result = await getSupabaseClient()?.rpc("dev_study_progress");
        setStudy(result?.data ?? undefined);
      }
    } catch { setError(true); }
    finally { setBusy(false); }
  },[owner]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (busy || feed?.key) return;
    const timer = setTimeout(() => { void load(); }, collector?.state==="running"?30000:60000);
    return () => clearTimeout(timer);
  }, [collector, busy, feed?.key, error,load]);
  useEffect(() => {
    if (!feed?.key) return;
    const clear = () => setFeed(current => current ? { ...current, key: undefined } : current);
    const timer = window.setTimeout(clear, 60000);
    window.addEventListener("pagehide", clear);
    return () => { window.clearTimeout(timer); window.removeEventListener("pagehide", clear); };
  }, [feed?.key]);
  const day=86400000;
  const due=Math.floor((Date.now()-4*3600000)/day)*day+3*3600000;
  const ist=(stamp:string)=>new Date(stamp).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})+" IST";
  return <article className="space-y-3">
    <h3 className="font-bold">Cosmic Values · V4 · 08:30 IST</h3>
    {error && <p role="alert">Could not confirm feed status. Refresh to check.</p>}
    {feed && <>
      <p className="font-semibold">{Date.parse(feed.updated)>=due?"Current catalogue":"Update overdue · using the last complete catalogue"}</p>
      <p>Last published snapshot · {ist(feed.updated)}</p>
      <p>V4 delivery · {feed.received?ist(feed.received):"No completed delivery since tracking began"}{!feed.enabled && " · Key disabled"}</p>
      <p>{feed.matched.toLocaleString()} of {feed.total.toLocaleString()} variants matched · {feed.total-feed.matched} awaiting a match</p>
      {feed.pending>0 && <p>{feed.pending} unpublished batches</p>}
      {collector && <section className="space-y-2 rounded-xl border border-border p-4">
        <h4 className="font-semibold">Backup · {collector.scheduled ? "13:00 IST if no delivery" : "Paused"}</h4>
        <p role="status">Last backup · {collector.state === "held" ? "Held for review" :
          collector.state === "running" ? "Checking catalogue" :
          collector.state === "complete" ? "Published" :
          collector.state === "paused" ? "Stopped" : "Waiting for first run"}
          {collector.started && " · " + ist(collector.finished ?? collector.started)}
        </p>
        {collector.total > 0 && <>
          <progress aria-label="Pages checked" className="w-full" max={collector.total} value={collector.pages} />
          <p>{collector.pages} / {collector.total} pages · {collector.cards.toLocaleString()} cards
            {collector.changed !== null && " · " + collector.changed.toLocaleString() + " changed"}
          </p>
        </>}
        {collector.note && <p>{collector.note}</p>}
        {collector.state === "held" && Date.parse(feed.updated)<due && <p className="text-warning">The last complete catalogue remains in use.</p>}
        {owner && <button disabled={busy} onClick={()=>load(collector.scheduled ? "pause" : "resume")}>
          {collector.scheduled ? "Pause backup" : "Resume backup"}
        </button>}
      </section>}
      {Date.now() - Date.parse(feed.updated) > 36 * 3600000 && (
        <p role="status" className="text-warning">Reference snapshot is over 36 hours old. Check delivery before relying on these values.</p>
      )}
      {owner && study && <details className="rounded-xl border border-border p-4 space-y-2">
        <summary className="font-semibold cursor-pointer">Internal estimate accuracy</summary>
        <p>{study.days} daily snapshots · Latest market sample {new Date(study.sampled).toLocaleString()}</p>
        <p>{study.priced.toLocaleString()} estimated · {study.held.toLocaleString()} withheld</p>
        {study.comparisons > 0 ? (
          <p>Across {study.comparisons.toLocaleString()} comparisons, our estimate was closer to next-day RAP than the prior RAP for {study.wins.toLocaleString()} variants and farther away for {study.losses.toLocaleString()}. The rest tied.</p>
        ) : <p>Waiting for comparable observations on consecutive days.</p>}
        <p className="text-sm text-muted">These tests do not change published prices. RAP is a benchmark, not a confirmed sale.</p>
      </details>}
      {owner && <details>
        <summary className="cursor-pointer font-semibold">V4 connection settings</summary>
        <p>Use full mode, POST and batches of up to 500 items. Set api_url to</p>
        <code className="break-all">{process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/dev-values-sync</code>
        <p>Store the key as COSMIC_API_KEY on the updater server. Keep it private.</p>
        <button disabled={busy} onClick={()=>load("rotate")}>{feed.enabled ? "Replace feed key" : "Create feed key"}</button>
        {feed.enabled && <button disabled={busy} onClick={()=>load("disable")}>Disable external key</button>}
        {feed.key && <label>Copy within 60 seconds. This key is shown once.
          <input type="password" readOnly autoComplete="off" value={feed.key} onFocus={e=>e.target.select()} />
          <button type="button" onClick={async e=>{
            const button=e.currentTarget;
            try { await navigator.clipboard.writeText(feed.key!); button.textContent="Copied"; }
            catch { button.textContent="Select the field and copy manually"; }
          }}>Copy key</button>
        </label>}
      </details>}
    </>}
    <button disabled={busy} onClick={()=>load()}>{busy ? "Checking…" : "Refresh status"}</button>
  </article>;
}
