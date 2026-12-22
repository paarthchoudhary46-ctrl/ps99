import type { Metadata } from 'next';

import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { FeaturedVideo } from '@/components/youtube/FeaturedVideo';
import { VideoBrowser } from '@/components/youtube/VideoBrowser';
import { getVideos } from '@/lib/data';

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
  const videos = getVideos();
  const featured = videos.find((v) => v.featured) ?? videos[0] ?? null;


  return (
    <Container className="py-8 sm:py-12">
      <PageHeader
        title="Pet Simulator 99 videos"
        description="Explore pricing tips, hatch highlights and past updates. Check the upload date before using older prices or event advice."
      />

      {featured && <FeaturedVideo video={featured} />}
      <VideoBrowser videos={videos} featuredId={featured ? featured.id : null} />
    </Container>
  );
}
