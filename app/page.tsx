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
            <Image src="https://ps99.biggamesapi.io/image/14968353990" alt="" priority unoptimized width={388} height={420} className={styles.tiger} />
            <Image src="https://ps99.biggamesapi.io/image/14968223807" alt="" priority unoptimized width={420} height={370} className={styles.dragon} />
            <Image src="https://ps99.biggamesapi.io/image/14968191202" alt="" priority unoptimized width={383} height={420} className={styles.cat} />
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
