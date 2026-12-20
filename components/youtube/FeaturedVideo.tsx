import type { VideoEntry } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { LiteYouTube } from './LiteYouTube';
import { OpenOnYouTube } from './OpenOnYouTube';
import { VIDEO_CATEGORY_LABELS, VIDEO_CATEGORY_TONES, formatPublished } from './video-utils';

export function FeaturedVideo({ video }: { video: VideoEntry }) {
  return (
    <section
      aria-labelledby="featured-heading"
      className="mt-8 grid gap-6 rounded-2xl border border-border bg-surface p-4 sm:p-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:items-center"
    >
      <LiteYouTube video={video} />
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="primary">Featured</Badge>
          <Badge tone={VIDEO_CATEGORY_TONES[video.category]}>{VIDEO_CATEGORY_LABELS[video.category]}</Badge>
        </div>
        <h2 id="featured-heading" className="mt-3 font-display text-2xl font-bold leading-snug">
          {video.title}
        </h2>
        <p className="mt-2 text-sm text-foreground/90">{video.channel}</p>
        <p className="mt-0.5 text-sm text-muted">{formatPublished(video.publishedAt)}</p>
        <div className="mt-5">
          <OpenOnYouTube video={video} />
        </div>
      </div>
    </section>
  );
}
