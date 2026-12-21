import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { ValuesExplorer } from '@/components/values/ValuesExplorer';
import { SITE_NAME } from '@/lib/site';

const TITLE = `Demo catalogue | ${SITE_NAME}`;
const DESCRIPTION =
  'Search and filter Pet Simulator 99 values for Huges, Titanics, Gargantuans, exclusives, eggs and more. Switch between Normal, Golden, Rainbow and Shiny variants.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  robots: { index: false, follow: true },
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website' },
  twitter: { card: 'summary', title: TITLE, description: DESCRIPTION },
};

function ValuesFallback() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading values">
      <div className="flex gap-2 overflow-hidden">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-24 shrink-0 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-36 w-full rounded-2xl sm:h-32" />
      <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-52 w-full rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export default function ValuesPage() {
  return (
    <Container className="py-8 sm:py-10">
      <PageHeader
        title="Demo catalogue — sample data only"
        description="These example prices and charts are fictional placeholders for testing the interface. They are not market observations."
        actions={
          <ButtonLink href="/values/" variant="secondary">
            Public catalogue
          </ButtonLink>
        }
      />
      <div className="mt-6">
        <Suspense fallback={<ValuesFallback />}>
          <ValuesExplorer />
        </Suspense>
      </div>
    </Container>
  );
}
