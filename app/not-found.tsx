import type { Metadata } from 'next';
import Link from 'next/link';
import { PaletteTrigger } from '@/components/layout/CommandPalette';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Container } from '@/components/ui/Container';
import { NAV_LINKS } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false, follow: true },
};

const MORE_HREFS = ['/giveaways', '/discord', '/updates', '/tools'];
const MORE_LINKS = NAV_LINKS.filter((link) => MORE_HREFS.includes(link.href));

/** The logo gem with its left crown facet knocked loose. */
function BrokenGem() {
  return (
    <svg viewBox="0 0 64 64" fill="none" className="h-24 w-24 sm:h-28 sm:w-28" aria-hidden="true">
      <defs>
        <linearGradient id="nf-gem" x1="10" y1="12" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7C5CFF" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <path d="M33 14h11l10 12-22 27-22-27h18z" fill="url(#nf-gem)" />
      <path
        d="M28 26h26M28 26l4 27 4-27M44 14l-8 12"
        stroke="#0B0D14"
        strokeOpacity=".4"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M20 14h13l-5 12H10z" transform="translate(-5 -7) rotate(-8 20 20)" fill="url(#nf-gem)" fillOpacity=".55" />
    </svg>
  );
}

export default function NotFound() {
  return (
    <section className="relative isolate overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 -z-10 h-72 w-[40rem] max-w-full -translate-x-1/2 rounded-full bg-primary/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 bottom-0 -z-10 h-60 w-60 rounded-full bg-accent/10 blur-3xl"
      />
      <Container className="flex flex-col items-center py-20 text-center sm:py-28">
        <BrokenGem />
        <h1 className="mt-8 font-display text-3xl font-bold tracking-tight sm:text-5xl">We couldn’t find that page</h1>
        <p className="mt-4 max-w-md text-base text-muted">
          Error 404. The link may be out of date, or the page may have moved. Search for a pet or item, or head back to
          the values.
        </p>

        <div className="mt-8 w-full max-w-md">
          <PaletteTrigger />
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <ButtonLink href="/values" size="lg">
            Browse values
          </ButtonLink>
          <ButtonLink href="/calculator" variant="secondary" size="lg">
            Open calculator
          </ButtonLink>
        </div>

        <nav aria-label="More pages" className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm">
          <span className="text-muted">Also popular:</span>
          {MORE_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded text-foreground underline-offset-4 transition-colors duration-150 hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </Container>
    </section>
  );
}
