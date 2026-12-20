import type { Metadata } from 'next';
import { TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { CodesBrowser } from '@/components/codes/CodesBrowser';
import { CodesFaq } from '@/components/codes/CodesFaq';
import { HowToRedeem } from '@/components/codes/HowToRedeem';
import { RelativeTime } from '@/components/codes/RelativeTime';
import { CODES_FAQ } from '@/components/codes/faq';
import { getCodes } from '@/lib/data';

const codes = getCodes();
const activeCount = codes.filter((c) => c.status === 'active').length;
const lastChecked = codes.reduce<string | null>(
  (latest, c) => (latest === null || Date.parse(c.lastCheckedAt) > Date.parse(latest) ? c.lastCheckedAt : latest),
  null,
);
const hasSample = codes.some((c) => c.isSample);

const TITLE = 'Pet Simulator 99 Codes - PS99 Values';
const DESCRIPTION = `${activeCount} active Pet Simulator 99 codes, how to redeem them, and a list of expired codes. Copy any code with one click.`;

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/codes/' },
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website' },
};

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: CODES_FAQ.map((item) => ({
    '@type': 'Question',
    name: item.question,
    acceptedAnswer: { '@type': 'Answer', text: item.answer },
  })),
};

export default function CodesPage() {
  return (
    <Container className="py-8 sm:py-12">
      <PageHeader
        title="Pet Simulator 99 codes"
        description="Every known Pet Simulator 99 code in one place, with its reward and status. Copy a code and redeem it in the game."
      />

      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted">
        <Badge tone="success">
          {activeCount} active {activeCount === 1 ? 'code' : 'codes'}
        </Badge>
        {lastChecked && (
          <span>
            Last checked <RelativeTime iso={lastChecked} />
          </span>
        )}
      </div>

      {hasSample && (
        <div role="note" className="mt-6 flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4">
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <p className="text-sm font-medium text-warning">Sample codes</p>
            <p className="text-sm text-foreground/90">These are placeholder codes. Replace them in data/codes.ts.</p>
          </div>
        </div>
      )}

      <div className="mt-6">
        <HowToRedeem />
      </div>

      <CodesBrowser codes={codes} />
      <CodesFaq />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c') }}
      />
    </Container>
  );
}
