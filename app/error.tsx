'use client';

import { useEffect, useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import { PaletteTrigger } from '@/components/layout/CommandPalette';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { GameArt } from "@/components/ui/GameArt";
import { Container } from '@/components/ui/Container';

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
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
        <GameArt name="booth" className="w-24 drop-shadow-lg sm:w-28" />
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
