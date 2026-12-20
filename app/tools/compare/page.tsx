import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { CompareItems } from '@/components/tools/CompareItems';
import { ToolShell } from '@/components/tools/ToolShell';

const TITLE = 'Compare Pet Simulator 99 Items - PS99 Values';
const DESCRIPTION = 'Compare two to four Pet Simulator 99 items side by side on value, change, demand and rarity.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/tools/compare/' },
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website' },
};

export default function Page() {
  return (
    <ToolShell title="CompareItems" description="Compare two to four Pet Simulator 99 items side by side on value, change, demand and rarity.">
      <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
        <CompareItems />
      </Suspense>
    </ToolShell>
  );
}
