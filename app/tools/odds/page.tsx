import type { Metadata } from 'next';
import { OddsCalculator } from '@/components/tools/OddsCalculator';
import { ToolShell } from '@/components/tools/ToolShell';

const TITLE = 'Pet Simulator 99 Odds Calculator - PS99 Values';
const DESCRIPTION = 'Work out the chance of at least one success from 1 in N odds, expected attempts and attempts for 50, 90 and 99 percent.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/tools/odds/' },
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website' },
};

export default function Page() {
  return (
    <ToolShell title="OddsCalculator" description="Work out the chance of at least one success from 1 in N odds, expected attempts and attempts for 50, 90 and 99 percent.">
      <OddsCalculator />
    </ToolShell>
  );
}
