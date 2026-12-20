import type { Metadata } from 'next';
import { TriangleAlert } from 'lucide-react';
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
  const hasSample = videos.some((v) => v.isSample);

  return (
    <Container className="py-8 sm:py-12">
      <PageHeader
        title="Pet Simulator 99 videos"
        description="A hand-picked list of videos about values, guides, news and highlights. Videos load from YouTube only when you press play."
      />

      {hasSample && (
        <div role="note" className="mt-6 flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4">
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <p className="text-sm font-medium text-warning">Sample videos</p>
            <p className="text-sm text-foreground/90">Placeholder videos. Add real ones in data/videos.ts.</p>
          </div>
        </div>
      )}

      {featured && <FeaturedVideo video={featured} />}
      <VideoBrowser videos={videos} featuredId={featured ? featured.id : null} />
    </Container>
  );
}
