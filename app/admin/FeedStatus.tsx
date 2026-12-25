"use client";

import { useEffect, useState } from "react";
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
  enabled: boolean;
  key?: string;
};

export function FeedStatus({ owner }: { owner: boolean }) {
  const [collector, setCollector] = useState<Collector>();
  const [study, setStudy] = useState<Study>();
  const [feed, setFeed] = useState<Feed>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function load(action = "status") {
    if (action !== "status" && !window.confirm(
      action === "pause" ? "Stop the current run and pause scheduled imports? Existing prices will stay in place." :
      action === "resume" ? "Resume daily imports at 08:30 India time?" :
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
  }
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    if (collector?.state !== "running" || busy || feed?.key || error) return;
    const timer = setTimeout(() => { void load(); }, 30000);
    return () => clearTimeout(timer);
  }, [collector, busy, feed?.key, error]);
  return <article className="space-y-3">
    <h3 className="font-bold">Value feed · Development</h3>
    {error && <p role="alert">Could not confirm feed status. Refresh to check.</p>}
    {feed && <>
      <p>{feed.matched.toLocaleString()} of {feed.total.toLocaleString()} variants matched · {feed.total-feed.matched} awaiting a match</p>
      <p>Last snapshot {new Date(feed.updated).toLocaleString()} · {feed.pending} pending batches</p>
      {collector && <section className="space-y-2 rounded-xl border border-border p-4">
        <h4 className="font-semibold">Hosted updates · {collector.scheduled ? "Daily at 08:30 IST" : "Paused"}</h4>
        <p role="status">{collector.state === "held" ? "Held for review" :
          collector.state === "running" ? "Checking catalogue" :
          collector.state === "complete" ? "Published" :
          collector.state === "paused" ? "Stopped" : "Waiting for first run"}
          {collector.started && " · " + new Date(collector.finished ?? collector.started).toLocaleString()}
        </p>
        {collector.total > 0 && <>
          <progress aria-label="Pages checked" className="w-full" max={collector.total} value={collector.pages} />
          <p>{collector.pages} / {collector.total} pages · {collector.cards.toLocaleString()} cards
            {collector.changed !== null && " · " + collector.changed.toLocaleString() + " changed"}
          </p>
        </>}
        {collector.note && <p>{collector.note}</p>}
        {collector.state === "held" && <p className="text-warning">The last complete catalogue remains in use.</p>}
        {owner && <button disabled={busy} onClick={()=>load(collector.scheduled ? "pause" : "resume")}>
          {collector.scheduled ? "Pause hosted updates" : "Resume daily updates"}
        </button>}
      </section>}
      {Date.now() - Date.parse(feed.updated) > 36 * 3600000 && (
        <p role="status" className="text-warning">Reference snapshot is over 36 hours old. Check delivery before relying on these values.</p>
      )}
      {owner && study && <section className="rounded-xl border border-border p-4 space-y-2">
        <h4 className="font-semibold">Independent estimates · Private review</h4>
        <p>{study.days} daily snapshots · Latest market sample {new Date(study.sampled).toLocaleString()}</p>
        <p>{study.priced.toLocaleString()} estimated · {study.held.toLocaleString()} withheld</p>
        {study.comparisons > 0 ? (
          <p>Across {study.comparisons.toLocaleString()} comparisons, our estimate was closer to next-day RAP than the prior RAP for {study.wins.toLocaleString()} variants and farther away for {study.losses.toLocaleString()}. The rest tied.</p>
        ) : <p>Waiting for comparable observations on consecutive days.</p>}
        <p className="text-sm text-muted">These tests do not change published prices. RAP is a benchmark, not a confirmed sale.</p>
      </section>}
      {owner && <details>
        <summary className="cursor-pointer font-semibold">Optional external updater</summary>
        <p>Use full mode, POST and batches of up to 500 items. Set api_url to</p>
        <code className="break-all">{process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/dev-values-sync</code>
        <p>Store the key as COSMIC_API_KEY on the updater server. Keep it private.</p>
        <button disabled={busy} onClick={()=>load("rotate")}>{feed.enabled ? "Replace feed key" : "Create feed key"}</button>
        {feed.enabled && <button disabled={busy} onClick={()=>load("disable")}>Disable external key</button>}
        {feed.key && <label>Copy now. This key is shown once.
          <input readOnly autoComplete="off" value={feed.key} onFocus={e=>e.target.select()} />
        </label>}
      </details>}
    </>}
    <button disabled={busy} onClick={()=>load()}>{busy ? "Checking…" : "Refresh status"}</button>
  </article>;
}
