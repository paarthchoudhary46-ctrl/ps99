"use client";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {ProfileSwitch} from "@/components/Community";
import Link from "next/link";
import { GameArt } from "@/components/ui/GameArt";
import { Button } from "@/components/ui/Button";
import {
  DataNotice,
  ItemArt,
  VariantPicker,
  inputClass,
} from "@/components/catalogue/Shared";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  readAccount,
  saveDisplayName,
  saveEntry,
  removeEntry,
  type PrivateAccount,
  type CollectionKind,
} from "@/lib/supabase/account-data";
import {
  loadCatalogue,
  loadCatalogueByVariantIds,
  variantLabel,
  variantValue,
  type CataloguePage,
} from "@/lib/supabase/catalogue-view";
import {
  MAX_QUANTITY,
  validQuantity,
  totalInventory,
  formatGems,
} from "@/lib/supabase/trade-math";

const panel = "rounded-2xl border border-border bg-surface p-5";
const field = "block text-sm text-muted";
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className={field}>
      {label}
      <span className="mt-1 block">{children}</span>
    </label>
  );
}
export function AccountPanel() {
  const [id, setId] = useState<string | null | undefined>(undefined);
  const [problem, error] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const c = getSupabaseClient();
    if (!c) {
      error("Account connection unavailable.");
      setId(null);
      return;
    }
    if (/(?:^|[?#&])error(?:_code)?=/.test(location.search + location.hash)) {
      error(
        "Discord sign-in was cancelled or could not finish. Please try again.",
      );
      history.replaceState(history.state, "", location.pathname);
    }
    const { data } = c.auth.onAuthStateChange((_, session) =>
      setId(session?.user.id ?? null),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  async function connect() {
    const client = getSupabaseClient();
    if (!client || busy) return;
    setBusy(true);
    error("");
    try {
      if (id) {
        const result = await client.auth.signOut({ scope: "local" });
        if (result.error) throw result.error;
        setId(null);
        sessionStorage.removeItem("ps99-offer");
      } else {
        const result = await client.auth.signInWithOAuth({
          provider: "discord",
          options: { redirectTo: location.origin + "/account/" },
        });
        if (result.error) throw result.error;
      }
    } catch {
      error(
        id
          ? "Could not sign out. Try again."
          : "Discord sign-in is unavailable. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (id === undefined) return <p role="status">Checking your session…</p>;
  return (
    <div className="space-y-5">
      {problem && (
        <p role="alert" className="text-warning">
          {problem}
        </p>
      )}
      {id ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="mr-auto text-3xl font-black">My account</h1>
            <Link href="/trading/" className="font-bold text-accent">
              Trade board →
            </Link>
            <Button onClick={connect} disabled={busy} variant="secondary">
              Sign out
            </Button>
          </div>
          <ProfileSwitch key={"profile"+id}/>
          <PrivateDashboard key={id} userId={id} />
        </>
      ) : (
        <section className="mx-auto max-w-lg rounded-3xl border border-border bg-surface bg-gradient-to-b from-sky-400/10 to-transparent px-5 py-9 text-center shadow-sm">
          <GameArt name="bag" className="mx-auto mb-4 w-24" />
          <h1 className="text-3xl font-black tracking-tight">
            Your PS99 collection
          </h1>
          <p className="mx-auto my-4 max-w-sm text-muted">
            Keep a private inventory and wishlist across devices. Share offers
            on the trade board when you’re ready.
          </p>
          <Button
            size="lg"
            onClick={connect}
            disabled={busy}
            className="w-full bg-[#5865f2] hover:bg-[#4955d7]"
          >
            Sign in with Discord
          </Button>
          <p className="mt-3 text-xs leading-5 text-muted">
            Discord shares your basic profile and email for sign-in. Posting a
            listing makes your Discord profile available to other Discord
            traders. <Link className="underline" href="/privacy/">Privacy policy</Link>
          </p>
          <Link
            href="/trading/"
            className="mt-6 inline-block font-semibold text-accent"
          >
            Browse trades as a guest →
          </Link>
        </section>
      )}
    </div>
  );
}
function PrivateDashboard({ userId }: { userId: string }) {
  const [account, setAccount] = useState<PrivateAccount | null>(null);
  const [catalogue, setCatalogue] = useState<CataloguePage | null>(null);
  const [tab, setTab] = useState<"inventory" | "wishlist">("inventory");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [reload, setReload] = useState(0);
  const [error, setError] = useState(""),
    [priceError, setPriceError] = useState(""),
    [message, setMessage] = useState("");
  const [term, setTerm] = useState(""),
    [results, setResults] = useState<CataloguePage | null>(null),
    [searchBusy, setSearchBusy] = useState(false),
    [searchError, setSearchError] = useState("");
  const [selected, setSelected] = useState<Record<number, number>>({}),
    [drafts, setDrafts] = useState<Record<number, string>>({});
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    setPriceError("");
    setCatalogue(null);
    setAccount(null);
    (async () => {
      try {
        const a = await readAccount(userId);
        if (!alive) return;
        setAccount(a);
        setName(a.displayName ?? "");
        setDrafts({});
        // Load only selected list: each private collection has a maximum of 500 variants.
        try {
          const c = await loadCatalogueByVariantIds(
            a[tab].map((r) => r.variant_id),
            true,
          );
          if (alive) setCatalogue(c);
        } catch {
          if (alive)
            setPriceError(
              "Published item details could not be loaded. Your quantities are still available.",
            );
        }
      } catch {
        if (alive)
          setError("Could not load your private lists. Please try again.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [userId, tab, reload]);
  const list = account?.[tab] ?? [],
    table: CollectionKind =
      tab === "inventory" ? "user_inventory" : "user_wishlist";
  const variants = new Map(
    (catalogue?.items ?? []).flatMap((item) =>
      item.variants.map((v) => [v.variant.id, { item, v }] as const),
    ),
  );
  function price(id: number) {
    const v = variantValue(variants.get(id)?.v, "ps99rap", "rap");
    return v === "0" ? null : v;
  }
  const amount = account
    ? totalInventory(
        list.map((r) => ({ quantity: r.quantity, unit: price(r.variant_id) })),
      )
    : null;
  async function mutate(action: () => Promise<void>, success: string) {
    if (busy || loading) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      if (mounted.current) {
        setMessage(success);
        setReload((r) => r + 1);
      }
    } catch {
      if (mounted.current)
        setError(
          "Could not save the change. Refresh your collection and try again.",
        );
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  async function search(e: FormEvent) {
    e.preventDefault();
    if (searchBusy) return;
    setSearchBusy(true);
    setSearchError("");
    setResults(null);
    try {
      const p = await loadCatalogue({
        ...(term.trim() ? { search: term.trim() } : {}),
        limit: 12,
      });
      if (mounted.current) {
        setResults(p);
        setSelected({});
      }
    } catch {
      if (mounted.current)
        setSearchError("Could not search the published catalogue.");
    } finally {
      if (mounted.current) setSearchBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        Your lists are private, self-reported and not synced to Roblox. An
        estimate does not verify ownership or include items you have not
        entered.
      </p>
      {error && (
        <DataNotice title="Account data unavailable" text={error} error />
      )}
      {message && (
        <p role="status" className="text-sm text-muted">
          {message}
        </p>
      )}
      <form
        className={panel + " flex flex-wrap items-end gap-3"}
        onSubmit={(e) => {
          e.preventDefault();
          if (account)
            void mutate(
              () =>
                saveDisplayName(
                  userId,
                  name.trim(),
                  account.displayName !== null,
                ),
              "Display name saved.",
            );
        }}
      >
        <div className="min-w-[180px] flex-1">
          <Field label="Private display name">
            <input
              className={inputClass}
              value={name}
              maxLength={32}
              required
              onChange={(e) => setName(e.target.value)}
              disabled={loading || busy}
            />
          </Field>
        </div>
        <Button type="submit" disabled={!account || loading || busy}>
          Save name
        </Button>
      </form>
      <div className="flex flex-wrap gap-2">
        <Button
          variant={tab === "inventory" ? "primary" : "secondary"}
          disabled={loading || busy}
          onClick={() => setTab("inventory")}
        >
          Inventory
        </Button>
        <Button
          variant={tab === "wishlist" ? "primary" : "secondary"}
          disabled={loading || busy}
          onClick={() => setTab("wishlist")}
        >
          Wishlist
        </Button>
        <Button
          variant="ghost"
          disabled={loading || busy}
          onClick={() => setReload((r) => r + 1)}
        >
          Refresh
        </Button>
      </div>
      <section className={panel}>
        <h2 className="text-xl font-bold">
          {tab === "inventory" ? "Your inventory" : "Your wishlist"}
        </h2>
        {loading ? (
          <p role="status" className="mt-3 text-sm text-muted">
            Loading collection…
          </p>
        ) : (
          account && (
            <>
              {priceError && (
                <p role="alert" className="mt-2 text-sm text-warning">
                  {priceError}
                </p>
              )}
              {tab === "inventory" && amount && (
                <div className="my-4 space-y-3 rounded-xl border border-border p-4">
                  <p className="text-sm text-muted">Inventory RAP (gems)</p>
                  <p className="break-all font-display text-3xl font-bold">
                    {priceError ? "Unavailable" : formatGems(amount.value)}
                  </p>
                  {amount.missing > 0 && (
                    <p className="text-sm text-warning">
                      {amount.missing} variant(s) have no selected published
                      value. Known subtotal: {formatGems(amount.known)} gems.
                    </p>
                  )}
                </div>
              )}
              <p className="my-3 text-sm text-muted">
                {list.length}/500 distinct variants
              </p>
              {!list.length ? (
                <p className="text-sm text-muted">
                  Your {tab} is empty. Search published items below to add them.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {list.map((r) => {
                    const found = variants.get(r.variant_id),
                      value = price(r.variant_id);
                    const qty = Number(drafts[r.variant_id] ?? r.quantity);
                    return (
                      <li
                        key={r.variant_id}
                        className="flex flex-wrap items-end gap-3 py-3"
                      >
                        {found && (
                          <ItemArt
                            compact
                            image={found.v.image}
                            category={found.item.item.game_category}
                            itemName={found.item.item.display_name}
                            variant={found.v.variant.variant_key}
                          />
                        )}
                        <div className="min-w-[130px] flex-1">
                          <p className="font-medium">
                            {found?.item.item.display_name ??
                              "Unavailable variant #" + r.variant_id}
                          </p>
                          <p className="text-xs text-muted">
                            {found
                              ? variantLabel(found.v.variant)
                              : "Not currently visible"}
                            {tab === "inventory"
                              ? " · " +
                                (value === null
                                  ? "Value unavailable"
                                  : formatGems(BigInt(value)) + " gems each")
                              : ""}
                          </p>
                        </div>
                        <Field label="Quantity">
                          <input
                            className={inputClass + " w-24"}
                            type="number"
                            min={1}
                            max={MAX_QUANTITY}
                            value={drafts[r.variant_id] ?? r.quantity}
                            disabled={busy}
                            onChange={(e) =>
                              setDrafts((d) => ({
                                ...d,
                                [r.variant_id]: e.target.value,
                              }))
                            }
                          />
                        </Field>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={
                            busy || !validQuantity(qty) || qty === r.quantity
                          }
                          onClick={() =>
                            void mutate(
                              () =>
                                saveEntry(
                                  userId,
                                  table,
                                  r.variant_id,
                                  qty,
                                  true,
                                ),
                              "Quantity saved.",
                            )
                          }
                        >
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() =>
                            void mutate(
                              () => removeEntry(userId, table, r.variant_id),
                              "Item removed.",
                            )
                          }
                        >
                          Remove
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )
        )}
      </section>
      <section className={panel}>
        <h2 className="mb-3 text-lg font-bold">Add to {tab}</h2>
        <form onSubmit={search} className="flex gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Search published items</span>
            <input
              className={inputClass}
              placeholder="Search published items…"
              value={term}
              maxLength={80}
              onChange={(e) => setTerm(e.target.value)}
            />
          </label>
          <Button type="submit" loading={searchBusy}>
            Search
          </Button>
        </form>
        {searchError && (
          <p role="alert" className="mt-3 text-sm text-warning">
            {searchError}
          </p>
        )}
        {results && !results.items.length && (
          <p className="mt-3 text-sm text-muted">
            No matching published items.
          </p>
        )}
        {results && (
          <ul className="mt-3 divide-y divide-border">
            {results.items.map((item) => {
              const v =
                item.variants.find(
                  (x) => x.variant.id === selected[item.item.id],
                ) ?? item.variants[0];
              const entry = list.find((r) => r.variant_id === v?.variant.id);
              return (
                <li
                  key={item.item.id}
                  className="flex flex-wrap items-center gap-3 py-3"
                >
                  {v && (
                    <ItemArt
                      compact
                      image={v.image}
                      category={item.item.game_category}
                      itemName={item.item.display_name}
                      variant={v.variant.variant_key}
                    />
                  )}
                  <div className="min-w-[140px] flex-1">
                    <p className="font-medium">{item.item.display_name}</p>
                    <VariantPicker
                      item={item}
                      selected={v}
                      onChange={(id) =>
                        setSelected((s) => ({ ...s, [item.item.id]: id }))
                      }
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={
                      !account ||
                      !v ||
                      busy ||
                      loading ||
                      Boolean(entry && entry.quantity >= MAX_QUANTITY) ||
                      (!entry && list.length >= 500)
                    }
                    onClick={() =>
                      v &&
                      void mutate(
                        () =>
                          saveEntry(
                            userId,
                            table,
                            v.variant.id,
                            (entry?.quantity ?? 0) + 1,
                            Boolean(entry),
                          ),
                        "Item added.",
                      )
                    }
                  >
                    Add one
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        {results?.nextCursor !== null && results && (
          <p className="mt-3 text-xs text-muted">
            Narrow your search for more matching items.
          </p>
        )}
      </section>
    </div>
  );
}
