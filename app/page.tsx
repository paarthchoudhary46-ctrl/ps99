import { VideosPreview } from "@/components/home/VideosPreview";
import { getVideos } from "@/lib/data";
import { FeaturedTools } from "@/components/tools/FeaturedTools";
import { Pulse } from "@/components/catalogue/Pulse";
import { BrowseLinks } from "@/components/catalogue/BrowseLinks";
import { UpdateSpotlight } from "@/components/content/UpdateSpotlight";
import type { Metadata } from "next";
import { GameArt } from "@/components/ui/GameArt";
import Link from "next/link";
import { ArrowRight, Calculator } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { HeroSearch } from "@/components/home/HeroSearch";
import { HomeMarket } from "@/components/catalogue/HomeMarket";
import { SITE_NAME } from "@/lib/site";
export const metadata: Metadata = {
  title: { absolute: SITE_NAME + " — Pet Simulator 99 values" },
  description:
    "Check Pet Simulator 99 item prices, existence counts and compare trades.",
  alternates: { canonical: "/" },
};
const categories = [
  { name: "Huge pets", href: "/values/category/huge/", art: "huge" },
  { name: "Titanics", href: "/values/category/titanic/", art: "titanic" },
  { name: "Gargantuans", href: "/values/category/gargantuan/", art: "giant" },
  { name: "Eggs", href: "/values/category/eggs/", art: "egg" },
  { name: "Enchants", href: "/values/category/enchants/", art: "enchant" },
  { name: "Booths", href: "/values/category/booths/", art: "booth" },
  { name: "Hoverboards", href: "/values/category/hoverboards/", art: "board" },
  { name: "All items", href: "/values/", art: "gem" },
] as const;
export default function HomePage() {
  return (
    <Container className="pb-12 pt-5">
      <section className="meadow">
        <div className="relative z-10 lg:w-3/5">
          <h1 className="text-3xl font-black tracking-tight sm:text-5xl">
            Pet Simulator 99 <span className="text-accent">values</span>
          </h1>
          <p className="mt-3 text-base text-muted sm:text-lg">
            Check prices, see how many exist and compare trades.
          </p>
          <div className="mt-6 max-w-xl">
            <HeroSearch suggestions={[]} />
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-semibold text-background transition hover:brightness-110"
              href="/values/"
            >
              Browse values <ArrowRight size={18} />
            </Link>
            <Link
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-5 py-3 font-semibold hover:border-accent"
              href="/calculator/"
            >
              <Calculator size={18} />
              Trade calculator
            </Link>
          </div>
        </div>
        <div className="pet-scene" aria-hidden="true">
          <GameArt name="cat" priority />
          <GameArt name="huge" priority />
          <GameArt name="egg" priority />
          <span>✦</span>
          <span>✦</span>
        </div>
      </section>
      <FeaturedTools home />
      <section className="mt-7">
        <h2 className="mb-3 text-xl font-bold">Browse by category</h2>
        <div className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-4 sm:gap-3 lg:grid-cols-8">
          {categories.map(({ name, href, art }) => (
            <Link key={name} href={href} className="category-tile">
              <GameArt name={art} />
              {name}
            </Link>
          ))}
        </div>
      </section>
      <BrowseLinks />
      <UpdateSpotlight />{" "}
      <div className="mt-9">
        <HomeMarket />
        <Pulse compact />
      </div>
      <div className="mt-9">
        <VideosPreview videos={getVideos().filter(v => ["EiAPLCchL-A", "DbTyTob8qDg", "RztyAGnq3uE"].includes(v.id))} />
      </div>
      <section className="mt-9">
        <h2 className="mb-4 text-xl font-bold">More tools</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {([
            { name: "Calculator", href: "/calculator/", art: "gem" },
            { name: "Giveaways", href: "/giveaways/", art: "present" },
            { name: "Egg Hatch Planner", href: "/tools/hatch/", art: "egg" },
            { name: "All tools", href: "/tools/", art: "bag" },
          ] as const).map(({ name, href, art }) => (
            <Link
              href={href}
              key={name}
              className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4 hover:border-accent"
            >
              <GameArt name={art} className="h-10 w-10 object-contain" />
              <span className="font-semibold">{name}</span>
              <ArrowRight size={17} className="ml-auto text-muted" />
            </Link>
          ))}
        </div>
      </section>
    </Container>
  );
}
