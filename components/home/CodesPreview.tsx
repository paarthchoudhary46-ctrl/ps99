import Link from 'next/link';
import { Gift } from 'lucide-react';
import type { Code } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { CopyButton } from '@/components/ui/CopyButton';
import { Container } from '@/components/ui/Container';
import { SectionHeader } from './SectionHeader';

export function CodesPreview({ codes }: { codes: Code[] }) {
  return (
    <section aria-labelledby="home-codes" className="py-10">
      <Container>
        <SectionHeader
          id="home-codes"
          title="Active codes"
          description="Copy a code, then redeem it in the game."
          href="/codes/"
          linkLabel="See all codes"
        />
        {codes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface px-6 py-10 text-center text-sm text-muted">
            No active codes right now. <Link href="/codes/" className="text-accent hover:underline">Check the codes page</Link> for expired ones.
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {codes.map((c) => (
              <li key={c.code} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-success/15 text-success">
                    <Gift className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <Badge tone="success">Active</Badge>
                </div>
                <div className="min-w-0">
                  <p className="truncate font-mono text-base font-semibold text-foreground">{c.code}</p>
                  <p className="mt-0.5 text-sm text-muted">{c.reward}</p>
                </div>
                <CopyButton text={c.code} label="Copy code" className="mt-auto" />
              </li>
            ))}
          </ul>
        )}
      </Container>
    </section>
  );
}
