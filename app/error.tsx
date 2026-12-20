'use client';

import { useEffect, useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import { PaletteTrigger } from '@/components/layout/CommandPalette';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Container } from '@/components/ui/Container';

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/** The logo gem with a crack running through it. */
function CrackedGem() {
  return (
    <svg viewBox="0 0 64 64" fill="none" className="h-24 w-24 sm:h-28 sm:w-28" aria-hidden="true">
      <defs>
        <linearGradient id="err-gem" x1="10" y1="12" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7C5CFF" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <path d="M20 14h24l10 12-22 27L10 26z" fill="url(#err-gem)" />
      <path d="M20 14h13l-5 12H10z" fill="#fff" fillOpacity=".28" />
      <path
        d="M10 26h44M28 26l4 27 4-27M44 14l-8 12M20 14l8 12"
        stroke="#0B0D14"
        strokeOpacity=".4"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M38 12l-6 12 7 6-8 10 3 6"
        stroke="#0B0D14"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Move focus to the heading so keyboard and screen reader users land on the message.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section className="relative isolate overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 -z-10 h-72 w-[40rem] max-w-full -translate-x-1/2 rounded-full bg-primary/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 bottom-0 -z-10 h-60 w-60 rounded-full bg-accent/10 blur-3xl"
      />
      <Container className="flex flex-col items-center py-20 text-center sm:py-28">
        <CrackedGem />
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-8 font-display text-3xl font-bold tracking-tight focus:outline-none sm:text-5xl"
        >
          Something went wrong
        </h1>
        <p role="alert" className="mt-4 max-w-md text-base text-muted">
          This page hit an unexpected error and couldn’t load. Try again, or go to the values or calculator instead.
        </p>
        {error.digest && <p className="mt-2 text-xs text-muted">Reference: {error.digest}</p>}

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button size="lg" className="gap-2" onClick={() => reset()}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Try again
          </Button>
          <ButtonLink href="/values" variant="secondary" size="lg">
            Browse values
          </ButtonLink>
          <ButtonLink href="/calculator" variant="secondary" size="lg">
            Open calculator
          </ButtonLink>
        </div>

        <div className="mt-8 w-full max-w-md">
          <PaletteTrigger />
        </div>
      </Container>
    </section>
  );
}
