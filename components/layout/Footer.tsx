import { CommunityIcon } from "./CommunityIcon";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/layout/Logo";
import { GameArt } from "@/components/ui/GameArt";
import { DiscordLink } from "@/components/SiteContent";
import { SITE_NAME } from "@/lib/site";

const columns = [
  ["Pets & items", "cat", [
    ["All values", "/values/"], ["Huge pets", "/values/category/huge/"],
    ["Titanic pets", "/values/category/titanic/"], ["Gargantuan pets", "/values/category/gargantuan/"],
    ["Collectibles", "/values/collectibles/"], ["PSX lookup", "/values/psx/"],
  ]],
  ["Price lists", "gem", [
    ["Price tiers", "/values/tiers/"], ["Market movers", "/tools/market/"],
    ["Golden pets", "/values/category/golden/"], ["Rainbow pets", "/values/category/rainbow/"],
    ["Shiny pets", "/values/category/shiny/"], ["Price alerts", "/tools/alerts/"],
  ]],
  ["Trade tools", "booth", [
    ["Trade board", "/trading/"],
    ["Calculator", "/calculator/"], ["Compare items", "/tools/compare/"],
    ["Booth checker", "/tools/booth/"], ["Inventory worth", "/tools/inventory/"],
    ["Watchlist", "/values/?saved=1"], ["All tools", "/tools/"],
  ]],
  ["Community", "present", [
    ["Discord", "/discord/"], ["Giveaways", "/giveaways/"], ["YouTube videos", "/youtube/"],
    ["Game updates", "/updates/"],
  ]],
] as const;

export function Footer() {
  return (
    <footer className="mt-14 border-t border-border bg-gradient-to-b from-surface to-accent/5">
      <div className="mx-auto max-w-content px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-7 lg:grid-cols-[1fr_3fr]">
          <div>
            <Link href="/" aria-label="Home" className="inline-flex"><Logo /></Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">Check pet prices, compare offers and track your collection in diamonds.</p>
            <DiscordLink  target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/10 px-3 py-2 text-sm font-bold text-accent hover:underline">
              Trade on Discord <ArrowUpRight size={16} className="inline" aria-hidden /></DiscordLink>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4">
            {columns.map(([title, art, links]) => (
              <nav key={title} aria-label={title}>
                <h2 className="flex items-center gap-2 text-sm font-bold sm:text-base">
                  <GameArt name={art} className="h-7 w-7 object-contain" />{title}
                </h2>
                <ul className="mt-2">
                  {links.map(([label, href]) => (
                    <li key={href}><Link href={href} prefetch={false} className="inline-flex items-center gap-2 py-1.5 text-sm text-muted hover:text-accent hover:underline">{title === 'Community' && <CommunityIcon href={href} size={16} />}{label}</Link></li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="mt-6 border-t border-border pt-4 text-xs leading-relaxed text-muted">
          <p>© {new Date().getFullYear()} {SITE_NAME} · <Link href="/privacy/" className="underline hover:text-accent">Privacy policy</Link></p>
          <p>Market data from <a className="hover:underline" href="https://ps99rap.com/">PS99RAP</a>. Pet Simulator 99 artwork and hatch data from <a className="hover:underline" href="https://www.biggames.io/">BIG Games</a>. All trademarks and images belong to their respective owners.</p>
        </div>
      </div>
    </footer>
  );
}
