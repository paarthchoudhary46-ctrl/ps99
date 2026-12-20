import { CalendarClock } from 'lucide-react';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Container } from '@/components/ui/Container';
import { formatDate } from '@/lib/format';
import { HeroSearch } from './HeroSearch';

interface HeroProps {
  lastUpdated: string | null;
  isSampleData: boolean;
  suggestions: string[];
}

export function Hero({ lastUpdated, isSampleData, suggestions }: HeroProps) {
  return (
    <section className="relative isolate overflow-hidden border-b border-border" aria-labelledby="home-hero-title">
      <style>{`
        @keyframes home-drift {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(4%, 5%, 0) scale(1.1); }
        }
        .home-glow { animation: home-drift 16s ease-in-out infinite; }
        .home-glow-b { animation-duration: 22s; animation-direction: reverse; }
        @media (prefers-reduced-motion: reduce) {
          .home-glow { animation: none; }
        }
      `}</style>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="home-glow absolute -left-24 -top-32 h-[26rem] w-[26rem] rounded-full bg-primary/25 blur-3xl" />
        <div className="home-glow home-glow-b absolute -right-20 top-10 h-[22rem] w-[22rem] rounded-full bg-accent/15 blur-3xl" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-background to-transparent" />
      </div>

      <Container className="flex flex-col items-start gap-7 py-16 sm:py-24 lg:py-28">
        {lastUpdated ? (
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/70 px-3 py-1.5 text-xs text-muted backdrop-blur">
            <CalendarClock className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>
              {isSampleData ? 'Demo values, last edited' : 'Last updated'}{' '}
              <time dateTime={lastUpdated} className="text-foreground">{formatDate(lastUpdated)}</time>
            </span>
          </span>
        ) : null}

        <h1 id="home-hero-title" className="max-w-3xl font-display text-4xl font-bold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
          Pet Simulator 99 values,
          <span className="block text-muted">checked before every trade.</span>
        </h1>

        <p className="max-w-xl text-base leading-relaxed text-muted sm:text-lg">
          Look up what a pet is worth, compare two trade offers, and grab working codes. A free fan-made guide with no sign-up.
        </p>

        <HeroSearch suggestions={suggestions} />

        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/values/" size="lg">Browse values</ButtonLink>
          <ButtonLink href="/calculator/" size="lg" variant="secondary">Trade calculator</ButtonLink>
        </div>
      </Container>
    </section>
  );
}
