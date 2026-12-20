'use client';

import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import type { VideoEntry } from '@/lib/types';
import { cn } from '@/lib/utils';
import { VideoThumb } from './VideoThumb';
import { embedUrl, isPlayable } from './video-utils';

interface LiteYouTubeProps {
  video: VideoEntry;
  /** Start playing immediately (used when the person already clicked a card). */
  autoPlay?: boolean;
  className?: string;
}

/** Shows a thumbnail only. The YouTube iframe is not created until the play button is pressed. */
export function LiteYouTube({ video, autoPlay = false, className }: LiteYouTubeProps) {
  const playable = isPlayable(video);
  const [playing, setPlaying] = useState(autoPlay && playable);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const focusOnPlay = useRef(false);

  useEffect(() => {
    if (playing && focusOnPlay.current) iframeRef.current?.focus();
  }, [playing]);

  if (playing) {
    return (
      <div className={cn('aspect-video overflow-hidden rounded-xl bg-black', className)}>
        <iframe
          ref={iframeRef}
          src={embedUrl(video.youtubeId)}
          title={video.title}
          className="h-full w-full"
          loading="lazy"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  }

  return (
    <div className={cn('relative', className)}>
      <VideoThumb video={video} />
      {playable && (
        <button
          type="button"
          onClick={() => {
            focusOnPlay.current = true;
            setPlaying(true);
          }}
          aria-label={`Play video: ${video.title}`}
          className="group absolute inset-0 flex items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/90 text-white shadow-lg transition-transform duration-200 group-hover:scale-105 group-hover:bg-primary">
            <Play className="ml-1 h-7 w-7 fill-current" aria-hidden="true" />
          </span>
        </button>
      )}
    </div>
  );
}
