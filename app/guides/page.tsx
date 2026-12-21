import type { Metadata } from 'next';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { GuidesBrowser } from '@/components/content/GuidesBrowser';
import { compareNewest } from '@/components/content/dates';
import { getGuides } from '@/lib/data';
import { SITE_NAME, SITE_URL } from '@/lib/site';

const TITLE = 'Pet Simulator 99 Guides';
const DESCRIPTION =
  'Beginner-friendly Pet Simulator 99 guides: how trading and values work, how to read demand and trends, and how to grow your gems.';

export const metadata: Metadata = {
  title: { absolute: `${TITLE} | ${SITE_NAME}` },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/guides/` },
  openGraph: {
    type: 'website',
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    url: `${SITE_URL}/guides/`,
    siteName: SITE_NAME,
  },
  twitter: { card: 'summary', title: `${TITLE} | ${SITE_NAME}`, description: DESCRIPTION },
};

export default function GuidesPage() {
  const guides = getGuides().filter(g=>!g.isSample).sort(compareNewest);

  return (
    <Container className="py-8 sm:py-12">
      <PageHeader eyebrow="Guides" title="Pet Simulator 99 guides" description={DESCRIPTION} />
      <div className="mt-8">
        <GuidesBrowser guides={guides} />
      </div>
    </Container>
  );
}
