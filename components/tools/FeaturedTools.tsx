import Link from "next/link";
import { GameArt } from "@/components/ui/GameArt";

export const featured = [
  ["Price tiers", "/values/tiers/", "titanic", "S to D by RAP"],
  ["PSX lookup", "/values/psx/", "cat", "Find legacy pets"],
  ["Collectibles", "/values/collectibles/", "egg", "Explore item groups"],
  ["Booth checker", "/tools/booth/", "booth", "Check an asking price"],
  ["Market movers", "/tools/market/", "chest", "RAP gains and drops"],
  ["Inventory worth", "/tools/inventory/", "bag", "Track profit and loss"],
  ["Watchlist", "/values/?saved=1", "huge", "Changes since saving"],
  ["Compare items", "/tools/compare/", "board", "Compare and share"],
] as const;

export function FeaturedTools({ home = false }: { home?: boolean }) {
  return (
    <section aria-label="Featured tools" className={home ? "my-6" : "mb-5"}>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xl font-bold">
          {home ? "Tools & trackers" : "Prices & collections"}
        </h2>
        {home && (
          <Link
            className="font-semibold text-accent hover:underline"
            href="/tools/"
          >
            All tools →
          </Link>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {featured.map(([title, href, art, hint]) => (
          <Link
            key={href}
            href={href}
            prefetch={false}
            className="group flex flex-col items-start gap-2 rounded-2xl border border-border bg-surface p-3 transition-colors hover:border-accent hover:bg-surface-2 sm:flex-row sm:items-center sm:gap-3 sm:p-3"
          >
            <GameArt
              name={art}
              className="h-9 w-9 shrink-0 object-contain motion-safe:transition-transform motion-safe:group-hover:scale-110 sm:h-10 sm:w-10"
            />
            <span>
              <span className="block text-sm font-bold group-hover:text-accent sm:text-base">
                {title}
              </span>
              <span className="block text-xs text-muted">{hint}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
