import type { Metadata } from 'next';
import { ToolCard } from '@/components/tools/ToolCard';
import { ToolShell } from '@/components/tools/ToolShell';
import { ToolsFaq } from '@/components/tools/ToolsFaq';
import { TOOLS } from '@/components/tools/tools-data';

const TITLE = 'Pet Simulator 99 Tools - PS99 Values';
const DESCRIPTION =
  'Free Pet Simulator 99 tools: value converter, item comparison, gem shorthand calculator, trade split helper and odds calculator.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/tools/' },
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website' },
};

export default function ToolsPage() {
  return (
    <ToolShell
      hub
      title="Tools"
      description="Small calculators for everyday trading questions. They all run in your browser."
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((tool) => (
          <ToolCard key={tool.href} tool={tool} />
        ))}
      </div>
      <ToolsFaq />
    </ToolShell>
  );
}
