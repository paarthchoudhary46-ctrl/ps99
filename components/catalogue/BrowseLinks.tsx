import Link from "next/link";
export function BrowseLinks() {
  return (
    <nav aria-label="More value lists" className="my-5 flex flex-wrap gap-2">
      {[
        ["Price tiers", "tiers"],
        ["PSX lookup", "psx"],
        ["Collectibles", "collectibles"],
        ["Golden", "category/golden"],
        ["Rainbow", "category/rainbow"],
        ["Shiny", "category/shiny"],
        ["Golden shiny", "category/golden-shiny"],
        ["Rainbow shiny", "category/rainbow-shiny"],
      ].map(([name, slug]) => (
        <Link key={slug} className="market-tab" href={"/values/" + slug + "/"}>
          {name} →
        </Link>
      ))}
    </nav>
  );
}
