import type { Metadata } from 'next';

import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { Channel } from '@/components/youtube/Channel';
const TITLE = 'Pet Simulator 99 Videos - PS99 Values';
const DESCRIPTION =
  'Curated Pet Simulator 99 videos: value updates, guides, news, highlights and tutorials from popular creators.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/youtube/' },
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website' },
};

export default function YouTubePage() {
  return (
    <Container className="py-8 sm:py-12">
      <PageHeader
        title="Pet Simulator 99 videos"
        description="Explore pricing tips, hatch highlights and past updates."
      />

      <Channel />
    </Container>
  );
}
