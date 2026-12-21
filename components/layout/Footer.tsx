import Link from 'next/link';
import { Logo } from '@/components/layout/Logo';
import { SITE_NAME } from '@/lib/site';

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: 'Values',
    links: [
      { label: 'All values', href: '/values' },
      { label:'Price tiers',href:'/values/tiers/' },
      { label:'Watchlist',href:'/values/?saved=1' },
      { label:'My portfolio',href:'/tools/inventory/' },
      { label: 'Trade calculator', href: '/calculator' },
      { label: 'Tools', href: '/tools' },
    ],
  },
  {
    title: 'Community',
    links: [
      { label: 'Giveaways', href: '/giveaways' },
      { label: 'Discord', href: '/discord' },
      { label: 'YouTube', href: '/youtube' },
      { label: 'Updates', href: '/updates' },
    ],
  },
  {
    title: 'Explore',
    links: [{label:'PSX lookup',href:'/values/psx/'},{label:'Collectibles',href:'/values/collectibles/'},{label:'Market movers',href:'/tools/market/'},{ label: 'Eggs', href: '/values/?category=Eggs' }, { label: 'Enchants', href: '/values/?category=Enchants' }],
  },
];

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-24 border-t border-border bg-surface/40">
      <div className="mx-auto max-w-content px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-[1.4fr_2fr]">
          <div>
            <Link href="/" aria-label="Go to home page" className="inline-block rounded-lg">
              <Logo />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
              Clear, fast Pet Simulator 99 values, calculators and community tools. Made by fans, for fans.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {COLUMNS.map((col) => (
              <nav key={col.title} aria-label={col.title}>
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-foreground">{col.title}</h2>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className="text-sm text-muted transition-colors hover:text-foreground">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="mt-10 border-t border-border pt-6 text-xs leading-relaxed text-muted">
          <p>
            {SITE_NAME} is an unofficial fan site and is not affiliated with, endorsed by, or connected to Roblox
            Corporation or BIG Games. Pet Simulator 99 and all related names and images are trademarks of their respective
            owners. RAP is a recent average price, not a guaranteed trading value.
          </p>
          <p className="mt-2">Data credit: <a href="https://ps99rap.com/" target="_blank" rel="noopener noreferrer" className="hover:underline">PS99RAP</a>. Pet Simulator 99 artwork and hatch data: <a href="https://www.biggames.io/" target="_blank" rel="noopener noreferrer" className="hover:underline">BIG Games</a>.</p>
          <p className="mt-2">&copy; {year} {SITE_NAME}</p>
        </div>
      </div>
    </footer>
  );
}
