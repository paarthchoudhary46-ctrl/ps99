"use client";
import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import {
  loadCatalogueByVariantIds,
  type ItemView,
} from "@/lib/supabase/catalogue-view";
import {
  RANKED_PAGE_SIZE,
  type RankedPage,
} from "@/lib/supabase/ranked-catalogue";

const key = "ps99:watch:v1";
function read(storageKey = key): number[] {
  const data: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
  if (!Array.isArray(data)) return [];
  return [
    ...new Set<number>(data.filter((x) => Number.isSafeInteger(x) && x > 0)),
  ].slice(0, RANKED_PAGE_SIZE);
}
export function useWatchlist() {
  const [ids, setIds] = useState<number[]>([]);
  const [message, setMessage] = useState("");
  useEffect(() => {
    function sync() {
      try {
        setIds(read());
      } catch {
        setMessage("Enable browser storage to save favourites.");
      }
    }
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function toggle(id: number) {
    try {
      const current = read();
      const remove = current.includes(id);
      if (!remove && current.length >= RANKED_PAGE_SIZE) {
        setMessage("Watchlist full. Remove a saved variant first.");
        return;
      }
      const next = remove ? current.filter((x) => x !== id) : [id, ...current];
      localStorage.setItem(key, JSON.stringify(next));
      setIds(next);
      setMessage(
        remove ? "Removed from watchlist." : "Saved to your watchlist.",
      );
    } catch {
      setMessage("Unable to save. Check your browser storage settings.");
    }
  }
  return { ids, toggle, message };
}
export function WatchButton({
  watch,
  id,
  name,
  full = false,
}: {
  watch: ReturnType<typeof useWatchlist>;
  id: number;
  name: string;
  full?: boolean;
}) {
  const saved = watch.ids.includes(id);
  const label = saved ? "Remove from watchlist" : "Save to watchlist";
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={label + " · " + name}
      title={label}
      className={
        "inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface p-2 text-sm font-semibold hover:border-accent " +
        (saved ? "text-amber-500" : "text-muted")
      }
      onClick={() => watch.toggle(id)}
    >
      <Star size={18} fill={saved ? "currentColor" : "none"} />
      {full && label}
    </button>
  );
}
export async function loadWatchlist(ids: number[]): Promise<RankedPage> {
  const page = await loadCatalogueByVariantIds(ids, true);
  const rows = new Map<number, ItemView>();
  for (const item of page.items)
    for (const v of item.variants)
      rows.set(v.variant.id, { item: item.item, variants: [v] });
  const items = ids.flatMap((id) => rows.get(id) ?? []);
  return { ...page, items, total: items.length, nextCursor: null };
}

const recentKey = "ps99:recent:v1";
export function rememberVariant(id: number) {
  try {
    const ids = [id, ...read(recentKey).filter((x) => x !== id)].slice(0, 18);
    localStorage.setItem(recentKey, JSON.stringify(ids));
  } catch {
    /* Browsing also works with browser storage disabled. */
  }
}
export function useRecent() {
  const [ids, setIds] = useState<number[]>([]);
  useEffect(() => {
    function sync() {
      try {
        setIds(read(recentKey));
      } catch {
        setIds([]);
      }
    }
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function clear() {
    try {
      localStorage.removeItem(recentKey);
    } catch {
      /* Storage disabled */
    }
    setIds([]);
  }
  return { ids, clear };
}
