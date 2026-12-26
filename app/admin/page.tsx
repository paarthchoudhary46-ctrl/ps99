"use client";
import { Giveaways } from "./Giveaways";
import { ContentEditor } from "./ContentEditor";
import { FeedStatus } from "./FeedStatus";
import {MarketMonitor} from "./MarketMonitor";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useSite } from "@/components/SiteStaff";
import { getSupabaseClient } from "@/lib/supabase/client";
import { Avatar } from "../trading/TraderSocial";
import styles from "./panel.module.css";

type Row = {
  catalogue_art?:string; tradeable?:boolean;
  suggestion: string | null;
  rap: string | null;
  flag: string | null;
  confidence: string;
  interest: string;
  modeltrend: string;
  sampled: string;
  released: boolean;
  id: string;
  name: string;
  username: string;
  display: string;
  avatar: string;
  discord: string;
  role: string;
  online: boolean;
  joined: string;
  login: string;
  seen: string;
  ads: number;
  reports: number;
  positive: number;
  negative: number;
  banned: boolean;
  subject: string;
  outcome: string;
  reason: string;
  stage: string;
  revision: number;
  inbox: boolean;
  item: string;
  ad: string;
  trader: string;
  claimed: boolean;
  assigned: boolean;
  created: string;
  posts: { body: string; kind: string; video: string; created: string }[];
  files: string[];
  kind: string;
  ends: string;
  appeal: string;
  decision: string;
  lifted: string;
  case_ref: string;
  alias: string;
  description: string;
  offer: string;
  staff: string;
  actor: string;
  detail: string;
  action: string;
  variant: string;
  rarity: string;
  category: string;
  amount: string;
  entry: string;
  published: boolean;
  trend: string;
  demand: string;
  title: string;
  body: string;
  active: boolean;
  automatic: boolean;
  drawn: string | null;
  winner_discord: string | null;
  entries: number;
  notice: string;
  alerts: boolean;
  paused: boolean;
  slowmode_minutes: number;
  connected: boolean;
};
type Data = Record<string, unknown>;
const titles: Record<string, string> = {
  overview: "Overview",
  users: "Users",
  staff: "Staff",
  tickets: "Reports",
  ads: "Trade ads",
  penalties: "Penalties & appeals",
  catalogue: "Values & items",
  history: "Value history",
  events: "Giveaways",
  content: "Site editor",
  logs: "Activity log",
  settings: "Settings",
  mine: "My tickets",
  my_penalties: "My notices",
};
const date = (s: string) =>
  s === "infinity" ? "Permanent" : s ? new Date(s).toLocaleString() : "—";
const cats = [
  "Pets",
  "Eggs",
  "Enchants",
  "Booths",
  "Hoverboards",
  "Boxes",
  "Charms",
  "Fruits",
  "Lootboxes",
  "MiscItems",
  "Potions",
  "Seeds",
  "Ultimates",
  "XPPotions",
];
const reason: Record<string, string> = {
  scam: "Suspected scam",
  abuse: "Harassment",
  spam: "Spam",
  impersonation: "Impersonation",
};
function Artwork({path}:{path?:string}){
  const [file,setFile]=useState<File>();
  const [preview,setPreview]=useState("");
  useEffect(()=>{
    if(!file){setPreview("");return;}
    const url=URL.createObjectURL(file);
    setPreview(url);
    return ()=>URL.revokeObjectURL(url);
  },[file]);
  const src=preview||(path && process.env.NEXT_PUBLIC_SUPABASE_URL+"/storage/v1/object/public/catalogue-art/"+path);
  return <div>
    <label>Public image for all variants · PNG, JPEG or WebP up to 2 MB
      <input name="file" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setFile(e.target.files?.[0])}/>
    </label>
    {src && (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="Item preview" width={96} height={96} className="object-contain"/>
    )}
    {path && !file && <label><input type="checkbox" name="remove_art" value="true"/> Remove custom image</label>}
  </div>;
}
function Menu({
  name,
  items,
  value,
}: {
  name: string;
  items: string[];
  value?: string;
}) {
  return (
    <select name={name} aria-label={name} defaultValue={value}>
      {items.map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  );
}
function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details>
      <summary>{title}</summary>
      {children}
    </details>
  );
}
function Proof({ path }: { path: string }) {
  const [url, set] = useState("");
  const [failed, fail] = useState(false);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return url ? (
    <a href={url} target="_blank" rel="noopener noreferrer">
      View screenshot {path.split("/")[1]}
    </a>
  ) : (
    <button
      onClick={async () => {
        const r = await getSupabaseClient()
          ?.storage.from("ticket-proof")
          .download(path);
        if (
          r?.data &&
          ["image/png", "image/jpeg", "image/webp"].includes(r.data.type)
        ) {
          try {
            const img = await createImageBitmap(r.data);
            img.close();
            set(URL.createObjectURL(r.data));
            return;
          } catch {}
        }
        fail(true);
      }}
    >
      {failed ? "Retry screenshot" : "Load screenshot " + path.split("/")[1]}
    </button>
  );
}
export default function Panel() {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <Access />
    </Suspense>
  );
}
function Access() {
  const personal = useSearchParams().has("personal");
  const initialTab = useSearchParams().get("tab");
  const { state, user, error } = useSite();
  if (error)
    return <p className="p-8">Could not verify access. Please reload.</p>;
  if (!state) return <p className="p-8">Checking access…</p>;
  if (!state.signed)
    return (
      <div className="p-8">
        <Link className="font-bold text-accent" href="/trading/">
          Sign in with Discord on the trading page →
        </Link>
      </div>
    );
  return (
    <Desk
      key={user + state.role + personal + (initialTab ?? "")}
      role={state.role}
      personal={personal}
    />
  );
}
function Desk({ role, personal }: { role: string; personal: boolean }) {
  const admin = role === "owner" || role === "admin",
    staff = role !== "user";
  const params=useSearchParams();
  const [tab, select] = useState(() =>
    !staff || personal ? "mine" : admin && params.get("tab")==="events" ? "events" : role==="owner" && params.get("tab")==="content" ? "content" : "overview",
  );
  const [q, search] = useState(""),
    [page, go] = useState(0),
    [filter, filterBy] = useState("open"),
    [version, refresh] = useState(0);
  const [data, set] = useState<unknown>(null),
    [busy, lock] = useState(false),
    [message, say] = useState("");
  const nav = [
    ...(staff
      ? [
          "overview",
          ...(admin ? ["users", "staff"] : []),
          "tickets",
          "ads",
          "penalties",
        ]
      : []),
    ...(admin ? ["catalogue", "events", "logs", "settings"] : []),
    ...(role==="owner"?["content"]:[]),
    "mine",
    "my_penalties",
  ];
  function move(name: string, value = "") {
    set(null);
    select(name);
    go(0);
    search(value);
    filterBy("open");
    refresh((x) => x + 1);
    say("");
  }
  useEffect(() => {
    if(tab==="content" || tab==="events") return;
    let live = true;
    set(null);
    const timer = setTimeout(
      async () => {
        try {
          const result = await getSupabaseClient()?.rpc("staff_console", {
            op: tab,
            p: { q, page, filter, id: tab === "history" ? q : undefined },
          });
          if (!live) return;
          if (!result || result.error) throw Error();
          set(result.data);
        } catch {
          if (live) {
            say(
              "Unable to load this section. Refresh or check your permissions.",
            );
            set([]);
          }
        }
      },
      q ? 250 : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [tab, q, page, filter, version]);
  async function send(op: string, p: Data, label: string, file?: File) {
    if (busy) return;
    if (
      [
        "role",
        "transfer",
        "punish",
        "remove",
        "lift",
        "deny",
        "decision",
        "configure",
        "value",
        "lock",
        "add",
        "edit",
        "event",
        "end",
      ].includes(op) &&
      !window.confirm(
        label +
          "?" +
          (op === "punish" && p.action !== "warning"
            ? " This closes active ads and withdraws pending offers."
            : ""),
      )
    )
      return;
    lock(true);
    say("");
    let saved = false;
    try {
      const c = getSupabaseClient();
      if (!c) throw Error();
      if (
        file?.size &&
        (file.size > 2097152 ||
          !["image/png", "image/jpeg", "image/webp"].includes(file.type))
      ) {
        say("Use a JPEG, PNG or WebP image up to 2 MB.");
        return;
      }
      if (file?.size && (op==="add" || op==="edit")) {
        const art=crypto.randomUUID()+"."+file.type.split("/")[1];
        const upload=await c.storage.from("catalogue-art").upload(art,file,{upsert:false});
        if(upload.error){say("Image upload failed. No item changes saved.");return;}
        p.art=art;
      }
      const r =
        op === "lock"
          ? await c.rpc("set_value_lock", p)
          : await c.rpc("staff_console", { op, p });
      if (r.error || !r.data) throw Error();
      saved = true;
      if (op==="evidence" && file?.size) {
        const upload = await c.storage
          .from("ticket-proof")
          .upload(String(p.id) + "/" + p.slot, file, { upsert: false });
        if (upload.error) throw Error();
      }
      if (op === "transfer") {
        window.location.reload();
        return;
      }
      say(
        "Saved. " +
          (op === "evidence" ? "Your evidence is in the ticket." : ""),
      );
    } catch {
      say(
        saved
          ? "Text saved. The image upload failed. Please try again."
          : "Could not save. Check permissions, required fields and the latest record.",
      );
    } finally {
      lock(false);
      if (saved) {
        set(null);
        refresh((x) => x + 1);
      }
    }
  }
  function form(op: string, p: Data, label: string, children?: ReactNode) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const f = fd.get("file");
          fd.delete("file");
          const args: Data = { ...p, ...Object.fromEntries(fd) };
          if (args.ends) args.ends = new Date(String(args.ends)).toISOString();
          void send(
            op,
            args,
            label + (args.action ? " · " + args.action : ""),
            f instanceof File ? f : undefined,
          );
        }}
      >
        {children}
        <button className={styles.primary}>{label}</button>
      </form>
    );
  }
  const why = (
    <textarea
      name="text"
      placeholder="Reason shown to the trader"
      minLength={3}
      maxLength={500}
      required
    />
  );
  function punish(p: Data) {
    return (
      <Box title="Warn or restrict trading">
        {form(
          "punish",
          p,
          "Apply action",
          <>
            <Menu
              name="action"
              items={[
                "warning",
                "24 hours",
                "7 days",
                "30 days",
                ...(admin ? ["permanent"] : []),
              ]}
            />
            {why}
          </>,
        )}
      </Box>
    );
  }
  function editor(r?: Row) {
    return (
      <Box title={r ? "Edit item and publication" : "Add pet or item"}>
        {form(
          r ? "edit" : "add",
          { id: r?.id, published: false, tradeable:false },
          r ? "Save item" : "Add item",
          <>
            {!r && (
              <>
                <input
                  name="name"
                  placeholder="Item name"
                  required
                  maxLength={90}
                />
                <Menu name="category" items={cats} />
                <label>Starting value · normal or base only
                  <input name="amount" inputMode="numeric" pattern="0|[1-9][0-9]{0,19}" placeholder="Optional · locks this price in gems"/>
                </label>
                <label>Demand with starting value<Menu name="demand" items={["Unknown","Low","Medium","High"]}/></label>
                <label>Trend with starting value<Menu name="trend" items={["Unknown","Rising","Stable","Falling"]}/></label>
              </>
            )}
            <Artwork key={r?.id??"new"} path={r?.catalogue_art}/>
            {(!r || r.category==="Pets") && <label>Type for pets<Menu name="pet_kind" items={["Pet","Huge","Titanic","Gargantuan","Uncategorized"]} value={r?.kind}/></label>}
            <label><input type="checkbox" name="tradeable" value="true" defaultChecked={r?.tradeable??true}/> Tradeable</label>
            <input
              name="rarity"
              placeholder="Rarity"
              defaultValue={r?.rarity || ""}
              maxLength={60}
            />
            <textarea
              name="text"
              placeholder="Description"
              defaultValue={r?.description || ""}
              maxLength={1000}
            />
            <label>
              <input
                name="published"
                type="checkbox"
                value="true"
                defaultChecked={r?.published}
              />{" "}
              Publish item and its variants
            </label>
          </>,
        )}
      </Box>
    );
  }
  const rows: Row[] = Array.isArray(data) ? data : [],
    options = data as Row;
  return (
    <div className={styles.panel}>
      <aside>
        <h2>PS99 Values</h2>
        <small>{role.toUpperCase()}</small>
        <nav>
          {nav.map((n) => (
            <button
              disabled={busy}
              key={n}
              aria-pressed={tab === n}
              onClick={() => move(n)}
            >
              {titles[n]}
            </button>
          ))}
        </nav>
      </aside>
      <section>
        <header>
          <h1>{titles[tab]}</h1>
          <button
            disabled={busy}
            onClick={() => {
              if (tab==="content" || tab==="events") {
                if (window.confirm("Reload this section and discard unsaved changes?")) window.location.assign("/admin/?tab="+tab);
                return;
              }
              say("");
              refresh((v) => v + 1);
            }}
          >
            Refresh
          </button>
        </header>
        {tab==="events" && admin ? <Giveaways key={version} owner={role==="owner"}/> :
         tab==="content" && role==="owner" ? <ContentEditor key={version}/> :
        <fieldset disabled={busy}>
          <div className={styles.line}>
            {[
              "users",
              "staff",
              "catalogue",
              "ads",
              "tickets",
              "mine",
              "penalties",
            ].includes(tab) && (
              <input
                type="search"
                aria-label="Search"
                placeholder={
                  tab === "catalogue"
                    ? "Pet, item or variant"
                    : tab === "ads"
                      ? "Ad number or alias"
                      : tab === "penalties"
                        ? "Account ID"
                        : tab === "tickets" || tab === "mine"
                          ? "Ticket number"
                          : "Discord username or ID"
                }
                value={q}
                onChange={(e) => {
                  search(e.target.value);
                  go(0);
                }}
              />
            )}
            {tab === "catalogue" && (
              <button
                aria-pressed={filter === "review"}
                onClick={() => {
                  filterBy(filter === "review" ? "open" : "review");
                  go(0);
                }}
              >
                {filter === "review"
                  ? "Show all variants"
                  : "Review flagged prices"}
              </button>
            )}
            {tab === "tickets" &&
              ["open", "resolved", "dismissed"].map((f) => (
                <button
                  key={f}
                  aria-pressed={filter === f}
                  onClick={() => {
                    filterBy(f);
                    go(0);
                  }}
                >
                  {f}
                </button>
              ))}
            {tab === "history" && (
              <button onClick={() => move("catalogue")}>← Values</button>
            )}
          </div>
          <div role="status">{busy ? "Saving…" : message}</div>
          {tab === "catalogue" && editor()}
          {!data ? (
            <p>Loading…</p>
          ) : tab === "overview" ? (
            <>
              <div className={styles.metrics}>
                {Object.entries(data).map(([key, n]) => (
                  <article key={key}>
                    <small>{key}</small>
                    <strong>{String(n)}</strong>
                  </article>
                ))}
              </div>
              <p>
                Active now counts signed-in accounts seen in a visible tab
                within five minutes. New accounts use India time.
              </p>
              {admin && <article><h2>Quick actions</h2>
                <div className={styles.line}>
                  <button onClick={()=>move("events")}>Manage giveaways</button>
                  {role==="owner" && <button onClick={()=>move("content")}>Edit Discord, videos & sounds</button>}
                  <button onClick={()=>move("settings")}>Announcements & trading</button>
                </div>
              </article>}
              {role==="owner" && <details>
                <summary>Owner guide & handover checklist</summary>
                <ol className="my-3 list-decimal space-y-2 pl-5 text-sm">
                  <li>In Site editor, check your Discord invite and featured video. Publish, then open the public pages to verify them.</li>
                  <li>In Giveaways, add a prize picture and rules. Check the countdown in the preview before publishing.</li>
                  <li>Open the prize alert after a draw. Verify the winner’s Discord ID, send the prize in game, then mark it delivered. Never ask for a password or login code.</li>
                  <li>For a handover, have the new owner sign in with Discord first. Find them in Users and verify their ID directly with them. Transfer ownership only when ready. You will become an admin.</li>
                  <li>The website role is separate from access to the domain, hosting, database, Discord application and source repository. Arrange those transfers separately and review remaining staff access.</li>
                </ol>
                <button onClick={()=>move("users")}>Open users</button>
              </details>}
              {admin && <MarketMonitor/>}
              {admin && <FeedStatus owner={role === "owner"} />}
              <button onClick={() => move("tickets")}>Review reports →</button>
            </>
          ) : tab === "settings" && !Array.isArray(data) ? (
            <article>
              {form(
                "configure",
                { paused: false, alerts: false },
                "Save settings",
                <>
                  <label>
                    Trading slowmode (minutes)
                    <input name="slowmode_minutes" type="number" min={0} max={1440}
                      step={1} required defaultValue={options.slowmode_minutes} />
                  </label>
                  <p>Time between new ads per trader. Set 0 to turn off. Counteroffers are unaffected.</p>
                  <label>
                    Site announcement
                    <input
                      name="text"
                      maxLength={180}
                      defaultValue={options.notice}
                    />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      name="paused"
                      value="true"
                      defaultChecked={options.paused}
                    />{" "}
                    Pause new ads and trading responses
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      name="alerts"
                      value="true"
                      disabled={!options.connected}
                      defaultChecked={options.alerts}
                    />{" "}
                    Discord staff alerts
                  </label>
                  {!options.connected && (
                    <p>Private webhook required in Supabase Vault.</p>
                  )}
                </>,
              )}
            </article>
          ) : !rows.length ? (
            <p>No matching records.</p>
          ) : (
            rows.slice(0, 20).map((r, i) => (
              <article key={tab + ":" + r.id + ":" + i}>
                {(tab === "users" || tab === "staff") && (
                  <>
                    <div className={styles.line}>
                      <Avatar url={r.avatar} label={r.username || "?"} />
                      <h2>{r.username || r.display || "Unlinked account"}</h2>
                      <small>
                        {r.role} · {r.online ? "Active" : "Offline"}{" "}
                        {r.banned ? "· Restricted" : ""}
                      </small>
                    </div>
                    <p>
                      Discord {r.discord || "—"} · {r.display}
                    </p>
                    <p>
                      Joined {date(r.joined)} · Last sign-in {date(r.login)} ·
                      Last active {date(r.seen)}
                    </p>
                    <p>
                      {r.ads} retained ads · {r.reports} reports · {r.positive}{" "}
                      positive / {r.negative} negative ratings
                    </p>
                    <button onClick={() => move("penalties", r.id)}>
                      View penalties
                    </button>
                    {r.role !== "owner" &&
                      (role === "owner" || r.role !== "admin") && (
                        <>
                          {r.role === "user" && punish({ subject: r.id })}
                          <Box title="Manage role">
                            {form(
                              "role",
                              { subject: r.id },
                              "Change role",
                              <Menu
                                name="action"
                                items={[
                                  "user",
                                  "moderator",
                                  ...(role === "owner" ? ["admin"] : []),
                                ]}
                                value={r.role}
                              />,
                            )}
                          </Box>
                          {role === "owner" && r.discord && (
                            <Box title="Transfer ownership">
                              {form(
                                "transfer",
                                { subject: r.id },
                                "Transfer ownership",
                                <>
                                  <p>
                                    You will become an admin and lose owner
                                    permissions.
                                  </p>
                                  <input
                                    name="confirm"
                                    placeholder="Type the new owner’s Discord ID"
                                    required
                                    pattern="[0-9]{15,21}"
                                  />
                                </>,
                              )}
                            </Box>
                          )}
                        </>
                      )}
                  </>
                )}
                {(tab === "tickets" || tab === "mine") && (
                  <>
                    <h2>
                      #{r.id} · {reason[r.reason] || r.reason} · {r.stage}
                    </h2>
                    <p>
                      {date(r.created)} · {r.inbox ? "Counteroffer" : "Ad"} #
                      {r.item} {r.trader}{" "}
                      {r.claimed
                        ? "· Assigned to you"
                        : r.assigned
                          ? "· Assigned"
                          : ""}
                    </p>
                    {r.ad && (
                      <Link href={"/trading/?ad=" + r.ad} target="_blank">
                        View original ad ↗
                      </Link>
                    )}
                    {r.posts?.map((post, j) => (
                      <blockquote key={j}>
                        <small>
                          {post.kind === "note"
                            ? "Internal note"
                            : post.kind === "request"
                              ? "Staff request"
                              : "Reporter evidence"}{" "}
                          · {date(post.created)}
                        </small>
                        <div>{post.body}</div>
                        {post.video && (
                          <a
                            href={post.video}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Video evidence ↗
                          </a>
                        )}
                      </blockquote>
                    ))}
                    {r.files?.map((path) => <Proof key={path} path={path} />)}
                    {tab === "mine" &&
                      r.outcome === "open" &&
                      form(
                        "evidence",
                        { id: r.id, slot: (r.files?.length || 0) + 1 },
                        "Send evidence",
                        <>
                          <textarea
                            name="text"
                            placeholder="Describe what happened. Remove passwords and personal information."
                            required
                            maxLength={1500}
                          />
                          <input
                            name="video"
                            type="url"
                            placeholder="Optional YouTube or Medal video URL"
                            maxLength={300}
                          />
                          {(r.files?.length || 0) < 3 && (
                            <label>
                              Private screenshot · 2 MB maximum
                              <input
                                type="file"
                                name="file"
                                accept="image/png,image/jpeg,image/webp"
                              />
                            </label>
                          )}
                        </>,
                      )}
                    {tab === "tickets" &&
                      (r.outcome === "open" ? (
                        <>
                          {!r.claimed &&
                            (!r.assigned || admin) &&
                            form(
                              "claim",
                              { id: r.id },
                              r.assigned ? "Reassign to me" : "Claim ticket",
                            )}
                          {(!r.assigned || r.claimed || admin) && (
                            <>
                              <Box title="Request evidence or add staff note">
                                {form(
                                  "request",
                                  { id: r.id },
                                  "Request evidence",
                                  <textarea
                                    name="text"
                                    placeholder="Visible to the reporter"
                                    maxLength={1500}
                                    required
                                  />,
                                )}
                                {form(
                                  "note",
                                  { id: r.id },
                                  "Save internal note",
                                  <textarea
                                    name="text"
                                    placeholder="Staff only"
                                    required
                                    maxLength={1500}
                                  />,
                                )}
                              </Box>
                              {punish({ ticket: r.id })}
                              {!r.inbox && (
                                <Box title="Remove reported ad">
                                  {form(
                                    "remove",
                                    { id: r.item },
                                    "Remove ad",
                                    why,
                                  )}
                                </Box>
                              )}
                              <div className={styles.line}>
                                {form(
                                  "decision",
                                  {
                                    id: r.id,
                                    revision: r.revision,
                                    action: "resolved",
                                  },
                                  "Resolve",
                                )}
                                {form(
                                  "decision",
                                  {
                                    id: r.id,
                                    revision: r.revision,
                                    action: "dismissed",
                                  },
                                  "Dismiss",
                                )}
                              </div>
                            </>
                          )}
                        </>
                      ) : (
                        form(
                          "decision",
                          { id: r.id, revision: r.revision, action: "open" },
                          "Reopen",
                        )
                      ))}
                  </>
                )}
                {(tab === "penalties" || tab === "my_penalties") && (
                  <>
                    <h2>
                      {r.trader} · {r.kind} {r.lifted ? "· Lifted" : ""}
                    </h2>
                    <p>
                      {date(r.created)} {r.ends && " · Ends " + date(r.ends)}{" "}
                      {r.case_ref && " · Ticket #" + r.case_ref}
                    </p>
                    <div>{r.reason}</div>
                    {r.appeal && <blockquote>Appeal · {r.appeal}</blockquote>}
                    {r.decision && <p>Staff decision · {r.decision}</p>}
                    {tab === "my_penalties" &&
                      !r.appeal &&
                      !r.lifted &&
                      form(
                        "appeal",
                        { id: r.id },
                        "Submit appeal",
                        <textarea
                          name="text"
                          required
                          maxLength={1000}
                          placeholder="Why should this decision be reconsidered?"
                        />,
                      )}
                    {tab === "penalties" &&
                      !r.lifted &&
                      (admin || r.kind !== "permanent") && (
                        <Box title="Review penalty">
                          {form("lift", { id: r.id }, "Lift penalty", why)}
                          {r.appeal &&
                            !r.decision &&
                            form("deny", { id: r.id }, "Deny appeal", why)}
                        </Box>
                      )}
                  </>
                )}
                {tab === "ads" && (
                  <>
                    <h2>
                      Ad #{r.id} · {r.alias}
                    </h2>
                    <p>{r.description}</p>
                    <Link href={"/trading/?ad=" + r.id} target="_blank">
                      Inspect ad ↗
                    </Link>
                    {form("remove", { id: r.id }, "Remove ad", why)}
                  </>
                )}
                {tab === "catalogue" && (
                  <>
                    <h2>
                      {r.name} · {r.variant}
                    </h2>
                    <p>
                      {r.category} · {r.published ? "Published" : "Hidden"} ·{" "}
                      {r.amount
                        ? BigInt(r.amount).toLocaleString() + " gems"
                        : "No staff override"}
                    </p>
                    <p>
                      RAP {r.rap ? BigInt(r.rap).toLocaleString() : "—"} ·{" "}
                      {r.suggestion
                        ? "Suggested " +
                          BigInt(r.suggestion).toLocaleString() +
                          " gems · " +
                          r.confidence
                        : "Held · " + (r.flag || "No fresh price")}
                    </p>
                    {r.sampled && (
                      <p>
                        Trend {r.modeltrend} · Interest{" "}
                        {r.interest} · {date(r.sampled)}
                      </p>
                    )}
                    {r.entry && (
                      <div className={styles.line}>
                        <b>
                          {r.released
                            ? "Automatic pricing"
                            : "Staff value locked"}
                        </b>
                        {form(
                          "lock",
                          {
                            variant_id_input: r.id,
                            entry_input: r.entry,
                            locked: r.released,
                          },
                          r.released
                            ? "Restore staff lock"
                            : "Release to automatic pricing",
                        )}
                      </div>
                    )}
                    <Box title="Review and lock a staff value">
                      {form(
                        "value",
                        { id: r.id, entry: r.entry },
                        "Publish and lock",
                        <>
                          <input
                            name="amount"
                            required
                            inputMode="numeric"
                            pattern="0|[1-9][0-9]{0,19}"
                            placeholder="Whole gems"
                            defaultValue={r.amount || r.suggestion || ""}
                          />
                          <label>
                            Demand
                            <Menu
                              name="demand"
                              items={["Unknown", "Low", "Medium", "High"]}
                              value={r.demand}
                            />
                          </label>
                          <label>
                            Trend
                            <Menu
                              name="trend"
                              items={["Unknown", "Rising", "Stable", "Falling"]}
                              value={r.trend}
                            />
                          </label>
                        </>,
                      )}
                    </Box>
                    {editor(r)}
                    <button onClick={() => move("history", r.id)}>
                      Value history
                    </button>
                  </>
                )}
                {tab === "history" && (
                  <>
                    <h2>{BigInt(r.amount).toLocaleString()} gems</h2>
                    <p>
                      {date(r.created)} · {r.demand} demand · {r.trend}
                    </p>
                  </>
                )}
                {tab === "logs" && (
                  <>
                    <h2>
                      {r.action} · {r.staff || r.actor}
                    </h2>
                    <p>
                      {date(r.created)} · {r.subject}
                    </p>
                    <p>{r.detail}</p>
                  </>
                )}
              </article>
            ))
          )}
          <div className={styles.line}>
            {page > 0 && <button onClick={() => go(page - 1)}>Previous</button>}
            {rows.length > 20 && (
              <button onClick={() => go(page + 1)}>Next</button>
            )}
          </div>
        </fieldset>}
      </section>
    </div>
  );
}
