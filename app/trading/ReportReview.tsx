"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { getSupabaseClient } from "@/lib/supabase/client";

const filters = ["open", "resolved", "dismissed"] as const;
type Outcome = (typeof filters)[number];
type Report = {
  id: string; revision: number; created: string; changed: string | null;
  trader: string; reason: string; inbox: boolean; item: string;
  ad: string | null; active: boolean; canAct: boolean;
};
type Queue = { open: number; rows: Report[] };
const reasons: Record<string, string> = {
  abuse: "Harassment", scam: "Suspected scam", spam: "Spam", impersonation: "Impersonation",
};

export function ReportReview() {
  const [allowed, allow] = useState(false);
  const [expanded, expand] = useState(false);
  const [filter, select] = useState<Outcome>("open");
  const [pages, page] = useState<string[]>([]);
  const [queue, show] = useState<Queue>();
  const [version, refresh] = useState(0);
  const [busy, lock] = useState(false);
  const [message, say] = useState("");
  const before = pages.at(-1) ?? null;

  useEffect(() => {
    let live = true;
    async function check() {
      const res = await getSupabaseClient()?.rpc("can_review_trades");
      if (live) allow(res?.data === true && !res.error);
    }
    check().catch(() => { if (live) allow(false); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    let live = true;
    if (!expanded || !allowed) return;
    async function load() {
      const res = await getSupabaseClient()?.rpc("trade_report_queue", {
        p_filter: filter, p_before: before,
      });
      if (!live) return;
      if (res?.error?.code === "42501") { allow(false); return; }
      if (res?.error || !Array.isArray(res?.data?.rows)) throw Error();
      show(res?.data);
    }
    load().catch(() => { if (live) say("Could not load reports. Try refreshing."); });
    return () => { live = false; };
  }, [filter, before, expanded, allowed, version]);

  function reload(next: string[], notice = "") {
    show(undefined);
    say(notice);
    page(next);
    refresh(v => v + 1);
  }
  async function decide(row: Report, outcome: Outcome) {
    if (busy) return;
    lock(true);
    try {
      const res = await getSupabaseClient()?.rpc("review_trade_report", {
        p_case: row.id, p_revision: row.revision, p_outcome: outcome,
      });
      if (res?.error?.code === "42501") { allow(false); return; }
      if (!res || res.error) throw Error();
      reload([], res.data ? "Report #" + row.id + " " + (outcome === "open" ? "reopened" : outcome) + "."
        : "This report changed or is unavailable. The queue has been refreshed.");
    } catch {
      reload([], "Could not confirm the change. Check the refreshed queue.");
    } finally { lock(false); }
  }

  if (!allowed) return null;
  return <section className="rounded-2xl border border-border bg-surface p-4">
    <button className="flex w-full items-center justify-between text-left font-bold" disabled={busy}
      aria-expanded={expanded} onClick={() => { reload([]); expand(!expanded); }}>
      Report review <span className="text-sm text-accent">{expanded ? "Collapse" : "View queue"}</span>
    </button>
    {expanded && <div className="mt-4 space-y-4">
      <p className="text-sm text-muted">Decisions update the queue only. They don’t remove ads or penalize traders.</p>
      <div className="flex flex-wrap gap-2">
        {filters.map(f => <Button key={f} size="sm" disabled={busy} aria-pressed={filter === f}
          variant={filter === f ? "primary" : "secondary"} className="capitalize"
          onClick={() => { select(f); reload([]); }}>
          {f}{f === "open" && queue ? " (" + queue.open + ")" : ""}
        </Button>)}
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => reload([])}>Refresh</Button>
      </div>
      <p role="status" className="text-sm">{message || (!queue ? "Loading reports…" : "")}</p>
      {queue && !queue.rows.length && <p>No {filter} reports on this page.</p>}
      {queue?.rows.slice(0,10).map(row => <article key={row.id} className="space-y-2 rounded-xl border border-border p-3">
        <h3 className="font-bold">#{row.id} · {reasons[row.reason] || "Other"} · {row.trader}</h3>
        <p className="text-sm">{row.inbox ? "Counteroffer" : "Ad"} #{row.item} · Reported {new Date(row.created).toLocaleString()}</p>
        {row.changed && <p className="text-xs text-muted">Last reviewed {new Date(row.changed).toLocaleString()}</p>}
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {row.active && row.ad ? <a className="font-bold text-accent underline" href={"/trading/?ad=" + row.ad}
            target="_blank" rel="noopener noreferrer">View public ad #{row.ad}</a> : <span>Ad unavailable</span>}
          {!row.canAct ? <span>Another moderator must review this report.</span> : filter === "open" ? <>
            <Button size="sm" disabled={busy} onClick={() => decide(row, "resolved")}>Resolve</Button>
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => decide(row, "dismissed")}>Dismiss</Button>
          </> : <Button size="sm" variant="secondary" disabled={busy} onClick={() => decide(row, "open")}>Reopen</Button>}
        </div>
      </article>)}
      <div className="flex gap-2">
        {!!pages.length && <Button size="sm" disabled={busy} onClick={() => reload(pages.slice(0,-1))}>Previous</Button>}
        {queue && queue.rows.length > 10 && <Button size="sm" disabled={busy} onClick={() => reload([...pages,queue.rows[9].id])}>Next</Button>}
      </div>
    </div>}
  </section>;
}
