"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useSite } from "@/components/SiteStaff";
import { Button } from "@/components/ui/Button";
type Draw = {
  id: string;
  title: string;
  body: string;
  ends: string;
  automatic: boolean;
  drawn: string | null;
  active: boolean;
  entered: boolean;
  won: boolean;
  selected: boolean;
  entries: number;
};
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
  useEffect(() => {
    let live = true,
      seq = 0;
    async function load() {
      if (document.hidden) return;
      const token = ++seq;
      try {
        const result = await call("giveaway_list");
        if (!Array.isArray(result)) throw Error();
        if (live && token === seq) set(result);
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
  return (
    <div className="mb-4 space-y-4">
      <p role="status">{message}</p>
      {!rows && !message && "Loading giveaways…"}
      {rows && !rows.some((r) => r.active) && (
        <h2 className="font-bold">No active giveaways</h2>
      )}
      {rows?.map((r) => (
        <article className="space-y-2 border-b border-border pb-4" key={r.id}>
          <h2 className="text-xl font-bold">{r.title}</h2>
          <p className="whitespace-pre-wrap break-words">{r.body}</p>
          <p className="text-sm text-muted">
            {r.drawn ? "Closed" : "Ends"} {new Date(r.ends).toLocaleString()}{" "}
            {r.automatic && " · " + r.entries + " entries"}
          </p>
          {r.automatic &&
            (r.drawn ? (
              <strong>
                {r.won
                  ? "You won! Contact staff through the official Discord to claim your prize."
                  : r.selected
                    ? "Winner selected" +
                      (r.entered ? " · Your entry was not selected." : "")
                    : "Closed without eligible entries."}
              </strong>
            ) : Date.parse(r.ends) <= Date.now() ? (
              <p>Drawing shortly…</p>
            ) : (
              <>
                <p className="text-sm">
                  One entry per Discord account. Staff and restricted traders
                  are excluded. Return here after the draw for your result.
                </p>
                {!signed ? (
                  <Link className="font-bold text-accent" href="/account/">
                    Sign in with Discord to enter →
                  </Link>
                ) : eligible || r.entered ? (
                  <Button disabled={busy} onClick={() => enter(r)}>
                    {r.entered ? "Withdraw entry" : "Enter giveaway"}
                  </Button>
                ) : (
                  <p>This account is ineligible.</p>
                )}
              </>
            ))}
        </article>
      ))}
      <button
        className="text-sm text-accent"
        onClick={() => {
          say("");
          refresh((v) => v + 1);
        }}
      >
        Refresh giveaways
      </button>
    </div>
  );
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
          <p className="text-sm text-muted">
            Expires {new Date(a.expires).toLocaleString()}
          </p>
        </Link>
      ))}
      <Link className="block text-accent" href="/trading/">
        Browse trades →
      </Link>
    </section>
  );
}
