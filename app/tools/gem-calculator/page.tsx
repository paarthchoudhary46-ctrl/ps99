import type { Metadata } from 'next';
import { GemCalculator } from '@/components/tools/GemCalculator';
import { ToolShell } from '@/components/tools/ToolShell';

const TITLE = 'Pet Simulator 99 Gem Calculator - PS99 Values';
const DESCRIPTION = 'Calculate gem shorthand like 1.5b + 300m - 20m. Supports k, m, b and t with full number results.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/tools/gem-calculator/' },
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website' },
};

export default function Page() {
  return (
    <ToolShell title="GemCalculator" description="Calculate gem shorthand like 1.5b + 300m - 20m. Supports k, m, b and t with full number results.">
      <GemCalculator />
    </ToolShell>
  );
}
