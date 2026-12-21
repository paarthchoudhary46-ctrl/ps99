import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { TradeCalculator } from '@/components/calculator/TradeCalculator';

const TITLE = 'Demo Trade Calculator - PS99 Values';
const DESCRIPTION =
  'Compare both sides of a Pet Simulator 99 trade. Add pets and items in any variant, see the value difference and whether the trade is fair.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  robots: { index: false, follow: true },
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
        title="Demo trade calculator"
        description="Test the existing calculator with fictional example prices. These are not live values and should not guide real in-game trades."
      />
      <div className="mt-8">
        <Suspense fallback={<CalculatorSkeleton />}>
          <TradeCalculator />
        </Suspense>
      </div>
    </Container>
  );
}
