import Link from 'next/link';
import { Play } from 'lucide-react';
import type { VideoEntry } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/format';
import { SectionHeader } from './SectionHeader';

const CATEGORY_LABELS: Record<VideoEntry['category'], string> = {
  values: 'Values',
  guide: 'Guide',
  news: 'News',
  highlights: 'Highlights',
  tutorial: 'Tutorial',
};

function VideoCard({ video }: { video: VideoEntry }) {
  const href = video.isSample ? '/youtube/' : `https://www.youtube.com/watch?v=${video.youtubeId}`;
  const external = !video.isSample;
  return (
    <Link
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className="group flex flex-col gap-2 rounded-2xl border border-border bg-surface p-3 transition duration-200 hover:border-primary/50 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 motion-safe:hover:-translate-y-0.5"
    >
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-surface-2">
        {video.isSample ? (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/30 to-accent/20" aria-hidden="true" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
        )}
        <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-background/70 text-foreground backdrop-blur transition-colors duration-200 group-hover:bg-primary">
            <Play className="h-4 w-4 fill-current" />
          </span>
        </span>
      </div>
      <div className="min-w-0 py-0.5">
        <Badge tone="accent">{CATEGORY_LABELS[video.category]}</Badge>
        <h3 className="mt-1.5 line-clamp-2 text-sm font-semibold text-foreground">{video.title}</h3>
        <p className="mt-1 truncate text-xs text-muted">
          {video.channel}, {formatDate(video.publishedAt)}
        </p>
      </div>
    </Link>
  );
}

export function VideosPreview({ videos }: { videos: VideoEntry[] }) {
  return (
    <section aria-labelledby="home-videos">
      <SectionHeader
        id="home-videos"
        title="Featured videos"
        description="Pricing tips, beginner help and standout hatches."
        href="/youtube/"
        linkLabel="All videos"
      />
      {videos.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border bg-surface px-6 py-10 text-center text-sm text-muted">
          No videos listed yet.
        </p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-3">
          {videos.map((v) => (
            <li key={v.id}>
              <VideoCard video={v} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
