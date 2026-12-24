import { isWholeGemAmount, validQuantity } from "./supabase/trade-math";
export type OfferSide = { gems: string; items: { id: number; qty: number }[] };
export function parseOffer(code: string): [OfferSide, OfferSide] | null {
  if (code.length > 600 || code.split("~").length !== 2) return null;
  const ids = new Set<number>();
  const sides: OfferSide[] = [];
  for (const part of code.split("~")) {
    const [gems, ...parts] = part.split(",");
    if (!isWholeGemAmount(gems) || part === "0" || parts.length > 8)
      return null;
    const items = [];
    for (const p of parts) {
      if (!/^[1-9]\d{0,14}\.[1-9]\d{0,6}$/.test(p)) return null;
      const [id, qty] = p.split(".").map(Number);
      if (ids.has(id) || !validQuantity(qty)) return null;
      ids.add(id);
      items.push({ id, qty });
    }
    sides.push({ gems, items });
  }
  return ids.size ? [sides[0], sides[1]] : null;
}
export function encodeOffer(a: OfferSide, b: OfferSide) {
  return [a, b]
    .map((s) =>
      [s.gems || "0", ...s.items.map((x) => x.id + "." + x.qty)].join(","),
    )
    .join("~");
}
