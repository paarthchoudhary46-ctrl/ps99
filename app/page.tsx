import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Calculator, ArrowLeftRight, Star } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { HeroSearch } from "@/components/home/HeroSearch";
import { HomeMarket } from "@/components/catalogue/HomeMarket";
import { Pulse } from "@/components/catalogue/Pulse";
import { FeaturedTools } from "@/components/tools/FeaturedTools";
import { BrowseLinks } from "@/components/catalogue/BrowseLinks";
import { SITE_NAME } from "@/lib/site";
import styles from "./home.module.css";

export const metadata: Metadata = {
  title: { absolute: SITE_NAME + " — Pet Simulator 99 values" },
  description: "Search Pet Simulator 99 values, RAP and existence counts. Save pets and compare trades.",
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <Container className="pb-10 pt-4 sm:pt-6">
      <section className={styles.hero}>
        <div className={styles.scene} aria-hidden="true">
          <div className={styles.stage}>
            {["coinA","coinB","coinC","gemA","gemB","gemC"].map(name => (
              <Image key={name} className={styles[name]} alt="" unoptimized width={90} height={90}
                src={name.startsWith("gem") ? "/game/gem.webp" : "https://ps99.biggamesapi.io/image/17825174910"} />
            ))}
            {/* Original BIG Games stills from PS99 updates 3, 2 and 5, respectively. */}
            <Image src="/brand/kitsune.webp" alt="" priority unoptimized width={512} height={512} className={styles.kitsune} />
            <Image src="/brand/penguin.webp" alt="" priority unoptimized width={512} height={512} className={styles.penguin} />
            <Image src="/brand/unicorn-kitty.webp" alt="" priority unoptimized width={1024} height={1024} className={styles.unicorn} />
            {/* Daytime artwork from BIG Games. CSS only requests these in light mode. */}
            <span className={styles.axolotl} />
            <span className={styles.hippomelon} />
            <span className={styles.shiba} />
          </div>
        </div>
        <div className={styles.copy}>
          <h1>Pet Simulator 99 <span>Values</span></h1>
          <p>Check pet values, track RAP and compare trades.</p>
          <HeroSearch suggestions={[]} />
          <div className={styles.links}>
            <Link href="/calculator/"><Calculator size={17}/>Trade calculator</Link>
            <Link href="/trading/"><ArrowLeftRight size={17}/>Trading</Link>
            <Link href="/values/?saved=1"><Star size={17}/>Watchlist</Link>
          </div>
        </div>
      </section>
      <HomeMarket />
      <Pulse compact />
      <FeaturedTools home />
      <BrowseLinks />
    </Container>
  );
}
