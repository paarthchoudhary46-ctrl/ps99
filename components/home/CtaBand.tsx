import { ButtonLink } from '@/components/ui/ButtonLink';
import { Container } from '@/components/ui/Container';

export function CtaBand() {
  return (
    <section aria-labelledby="home-cta" className="py-14">
      <Container>
        <div className="rounded-3xl bg-gradient-to-r from-primary via-accent to-primary p-px">
          <div className="relative overflow-hidden rounded-[23px] bg-surface px-6 py-12 text-center sm:px-12">
            <div aria-hidden="true" className="pointer-events-none absolute -top-24 left-1/2 h-48 w-96 -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />
            <h2 id="home-cta" className="relative font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
              Got a trade waiting?
            </h2>
            <p className="relative mx-auto mt-3 max-w-lg text-muted">
              Add both sides in the calculator and see right away if the offer is fair.
            </p>
            <div className="relative mt-7 flex flex-wrap justify-center gap-3">
              <ButtonLink href="/calculator/" size="lg">Open trade calculator</ButtonLink>
              <ButtonLink href="/values/" size="lg" variant="secondary">Browse values</ButtonLink>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
