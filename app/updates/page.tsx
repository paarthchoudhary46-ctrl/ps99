import type { Metadata } from 'next';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { UpdatesBanner } from '@/components/content/UpdatesBanner';
import { UpdatesBrowser } from '@/components/content/UpdatesBrowser';
import { getUpdates } from '@/lib/data';
import { SITE_NAME, SITE_URL } from '@/lib/site';

const TITLE = 'Official Updates';
const DESCRIPTION =
  'A month-by-month timeline of Pet Simulator 99 updates, each labelled Official or Community and linked to its original announcement.';

export const metadata: Metadata = {
  title: { absolute: `${TITLE} | ${SITE_NAME}` },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/updates/` },
  openGraph: {
    type: 'website',
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    url: `${SITE_URL}/updates/`,
    siteName: SITE_NAME,
  },
  twitter: { card: 'summary', title: `${TITLE} | ${SITE_NAME}`, description: DESCRIPTION },
};

export default function UpdatesPage() {
  const updates = getUpdates().filter(u=>!u.isSample);
  const officialCount = updates.filter((update) => update.source === 'official').length;
  const linkedCount = updates.filter((update) => update.sourceUrl !== null).length;

  return (
    <Container className="py-8 sm:py-12">
      <PageHeader eyebrow="Updates" title="Official updates" description={DESCRIPTION} />
      <div className="mt-6">
        <UpdatesBanner total={updates.length} officialCount={officialCount} linkedCount={linkedCount} />
      </div>
      <div className="mt-8">
        <UpdatesBrowser updates={updates} />
      </div>
    </Container>
  );
}
