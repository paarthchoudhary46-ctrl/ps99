import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { GameArt } from "@/components/ui/GameArt";
export const metadata = {
  title: "Items and collectibles",
  alternates: { canonical: "/values/collectibles/" },
};
export default function Page() {
  return (
    <Container className="py-7">
      <h1 className="text-3xl font-bold">Items & collectibles</h1>
      <p className="my-4 text-muted">
        Browse prices, supply and variants by collection.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {[
          "Eggs",
          "Enchants",
          "Booths",
          "Hoverboards",
          "Potions",
          "Charms",
          "Lootboxes",
          "MiscItems",
          "XPPotions",
          "Ultimates",
          "Seeds",
          "Fruits",
          "Boxes",
        ].map((c, i) => (
          <Link
            key={c}
            href={
              i < 6
                ? "/values/category/" + c.toLowerCase() + "/"
                : "/values/?category=" + c
            }
            className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-surface p-4 hover:border-accent"
          >
            {i < 4 ? (
              <GameArt
                name={(["egg", "enchant", "booth", "board"] as const)[i]}
                className="h-14 w-14"
              />
            ) : (
              <span className="text-xs font-bold text-muted">
                COLLECTION {String(i + 1).padStart(2, "0")}
              </span>
            )}
            <strong>
              {c === "MiscItems"
                ? "Misc. items"
                : c === "XPPotions"
                  ? "XP potions"
                  : c}{" "}
              →
            </strong>
          </Link>
        ))}
      </div>
    </Container>
  );
}
