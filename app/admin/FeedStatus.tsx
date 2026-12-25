"use client";

import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";

type Feed = {
  total: number;
  matched: number;
  pending: number;
  updated: string;
  enabled: boolean;
  key?: string;
};

export function FeedStatus({ owner }: { owner: boolean }) {
  const [feed, setFeed] = useState<Feed>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function load(action = "status") {
    if (action !== "status" && !window.confirm(
      action === "disable" ? "Stop accepting automatic value updates?" :
      "Create a new feed key? Any existing key will stop working immediately."
    )) return;
    setBusy(true);
    try {
      const r = await getSupabaseClient()?.rpc("dev_feed_status", { action });
      if (!r?.data || r.error) throw Error();
      setFeed(r.data);
      setError(false);
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  useEffect(() => { void load(); }, []);
  return <article className="space-y-3">
    <h3 className="font-bold">Value feed · Development</h3>
    {error && <p role="alert">Could not confirm feed status. Refresh to check.</p>}
    {feed && <>
      <p>{feed.matched.toLocaleString()} of {feed.total.toLocaleString()} variants matched · {feed.total-feed.matched} awaiting a match</p>
      <p>Last snapshot {new Date(feed.updated).toLocaleString()} · {feed.pending} pending batches</p>
      <p>{feed.enabled ? "Feed key active" : "Automatic delivery is not connected"}</p>
      {owner && <details>
        <summary className="cursor-pointer font-semibold">Connect the daily updater</summary>
        <p>Use full mode, POST and batches of up to 500 items. Set api_url to</p>
        <code className="break-all">{process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/dev-values-sync</code>
        <p>Store the key as COSMIC_API_KEY on the updater server. Keep it private.</p>
        <button disabled={busy} onClick={()=>load("rotate")}>{feed.enabled ? "Replace feed key" : "Create feed key"}</button>
        {feed.enabled && <button disabled={busy} onClick={()=>load("disable")}>Disable delivery</button>}
        {feed.key && <label>Copy now. This key is shown once.
          <input readOnly autoComplete="off" value={feed.key} onFocus={e=>e.target.select()} />
        </label>}
      </details>}
    </>}
    <button disabled={busy} onClick={()=>load()}>{busy ? "Checking…" : "Refresh status"}</button>
  </article>;
}
