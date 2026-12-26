import { YouTubeIcon } from "@/components/youtube/YouTubeIcon";
import { ExternalLink } from 'lucide-react';
import type { VideoEntry } from '@/lib/types';
import { isPlayable, watchUrl } from './video-utils';

export function OpenOnYouTube({ video }: { video: VideoEntry }) {
  if (!isPlayable(video)) return null;
  return (
    <a
      href={watchUrl(video.youtubeId)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-2 px-4 py-2 text-sm font-medium transition-colors duration-150 hover:border-primary/50 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
    >
      <YouTubeIcon /> Open on YouTube
      <ExternalLink className="h-4 w-4" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
