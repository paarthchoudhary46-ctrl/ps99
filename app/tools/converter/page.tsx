import type { Metadata } from 'next';
import {LiveItemTools} from '@/components/tools/LiveItemTools';
import { ToolShell } from '@/components/tools/ToolShell';

const TITLE = 'Pet Simulator 99 Value Converter - PS99 Values';
const DESCRIPTION = 'Convert between Pet Simulator 99 items by value. See how many of one item equal another, with the remainder.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/tools/converter/' },
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website' },
};

export default function Page() {
  return (
    <ToolShell title="Value converter" description="Convert between Pet Simulator 99 items by value. See how many of one item equal another, with the remainder.">
      <LiveItemTools mode="convert"/>
    </ToolShell>
  );
}
