import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { LiveTradeCalculator } from '@/components/calculator/LiveTradeCalculator';

const TITLE = 'Trade Calculator - PS99 Values';
const DESCRIPTION =
  'Compare both sides of a Pet Simulator 99 trade. Compare published RAP or community values by source, using exact integer calculations.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/calculator/' },
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website' },
};

function CalculatorSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading trade calculator">
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
      <Skeleton className="h-48 rounded-2xl" />
    </div>
  );
}

export default function CalculatorPage() {
  return (
    <Container className="py-8 sm:py-12">
      <PageHeader
        title="Trade calculator"
        description="Compare offers using approved RAP or community values. Add items, variants and gems without mixing data sources."
      />
      <div className="mt-8">
        <Suspense fallback={<CalculatorSkeleton />}>
          <LiveTradeCalculator />
        </Suspense>
      </div>
    </Container>
  );
}
