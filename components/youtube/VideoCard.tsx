import { Play } from 'lucide-react';
import type { VideoEntry } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { VideoThumb } from './VideoThumb';
import { VIDEO_CATEGORY_LABELS, VIDEO_CATEGORY_TONES, formatPublished, isPlayable } from './video-utils';

interface VideoCardProps {
  video: VideoEntry;
  onOpen: (video: VideoEntry, trigger: HTMLElement) => void;
}

export function VideoCard({ video, onOpen }: VideoCardProps) {
  return (
    <button
      type="button"
      onClick={(e) => onOpen(video, e.currentTarget)}
      aria-label={`${video.title}, ${video.channel}. Open video`}
      className="group flex h-full w-full flex-col rounded-2xl border border-border bg-surface p-3 text-left transition-colors duration-150 hover:border-primary/40 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
    >
      <span className="relative block">
        <VideoThumb video={video} />
        {isPlayable(video) && (
          <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/90 text-white shadow-lg">
              <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
            </span>
          </span>
        )}
      </span>
      <span className="mt-3 flex flex-1 flex-col px-1">
        <span className="block">
          <Badge tone={VIDEO_CATEGORY_TONES[video.category]}>{VIDEO_CATEGORY_LABELS[video.category]}</Badge>
        </span>
        <span className="mt-2 line-clamp-2 block text-sm font-medium leading-snug">{video.title}</span>
        <span className="mt-auto block pt-3 text-xs text-muted">
          {video.channel} on {formatPublished(video.publishedAt)}
        </span>
      </span>
    </button>
  );
}
