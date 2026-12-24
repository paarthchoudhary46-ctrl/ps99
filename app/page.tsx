import Image from "next/image";
import styles from "./home.module.css";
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
  { name: "Gargantuans", href: "/values/category/gargantuan/", art: "giant" },
  { name: "Titanics", href: "/values/category/titanic/", art: "titanic" },
  { name: "Huges", href: "/values/category/huge/", art: "huge" },
  { name: "Pets", href: "/values/?category=Pets", art: "cat" },
  { name: "Eggs", href: "/values/category/eggs/", art: "egg" },
  { name: "Misc", href: "/values/?category=Misc", art: "chest" },
] as const;
export default function HomePage() {
  return (
    <Container className="pb-12 pt-5">
      <section className={styles.hero}>
        <div className={styles.art}>
          <Image src="/brand/winter-pets.webp" alt="" priority unoptimized width={1024} height={1024}/>
        </div>
        <div className={styles.copy}>
          <h1 className="font-display font-bold tracking-tight">
            Pet Simulator 99 <span>Values</span>
          </h1>
          <p className="mb-5 mt-3 text-sm text-muted sm:text-base">
            Find a pet’s value, check RAP and compare trades.
          </p>
          <HeroSearch suggestions={[]} />
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-bold">
            <Link className="inline-flex items-center gap-1.5 text-accent hover:underline" href="/values/">
              All values <ArrowRight size={17} />
            </Link>
            <Link className="inline-flex items-center gap-2 hover:text-accent" href="/calculator/">
              <Calculator size={17} /> Trade calculator
            </Link>
          </div>
        </div>
      </section>
      <nav className={styles.groups} aria-label="Browse by category">
        {categories.map(({name,href,art})=>(
          <Link key={name} href={href}><GameArt name={art}/>{name}</Link>
        ))}
      </nav>
      <div className="mt-8">
        <HomeMarket />
        <Pulse compact />
      </div>
      <FeaturedTools home />
      <UpdateSpotlight />
      <BrowseLinks />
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
