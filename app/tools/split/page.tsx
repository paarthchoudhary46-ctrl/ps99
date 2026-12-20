import type { Metadata } from 'next';
import { TradeSplit } from '@/components/tools/TradeSplit';
import { ToolShell } from '@/components/tools/ToolShell';

const TITLE = 'Pet Simulator 99 Trade Split Helper - PS99 Values';
const DESCRIPTION = 'Split a gem total between two to ten players, evenly or by percentage, with the rounding remainder shown.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/tools/split/' },
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website' },
};

export default function Page() {
  return (
    <ToolShell title="TradeSplit" description="Split a gem total between two to ten players, evenly or by percentage, with the rounding remainder shown.">
      <TradeSplit />
    </ToolShell>
  );
}
