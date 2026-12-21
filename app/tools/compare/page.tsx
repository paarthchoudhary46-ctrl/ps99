import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import {LiveItemTools} from '@/components/tools/LiveItemTools';
import { ToolShell } from '@/components/tools/ToolShell';

const TITLE = 'Compare Pet Simulator 99 Items - PS99 Values';
const DESCRIPTION = 'Compare two to four Pet Simulator 99 items side by side on RAP and existence counts.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/tools/compare/' },
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website' },
};

export default function Page() {
  return (
    <ToolShell title="Compare items" description="Compare two to four Pet Simulator 99 items side by side on RAP and existence counts.">
      <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
        <LiveItemTools mode="compare"/>
      </Suspense>
    </ToolShell>
  );
}
