'use client';

import { useState } from 'react';
import { Film } from 'lucide-react';
import type { VideoEntry } from '@/lib/types';
import { cn } from '@/lib/utils';
import { isPlaceholder, thumbnailUrl } from './video-utils';

const GRADIENTS = [
  'from-primary/45 via-surface-2 to-accent/25',
  'from-accent/35 via-surface-2 to-primary/30',
  'from-success/30 via-surface-2 to-primary/30',
  'from-warning/25 via-surface-2 to-primary/35',
];

function gradientFor(id: string): string {
  let sum = 0;
  for (let i = 0; i < id.length; i += 1) sum += id.charCodeAt(i);
  return GRADIENTS[sum % GRADIENTS.length];
}

interface VideoThumbProps {
  video: VideoEntry;
  className?: string;
}

export function VideoThumb({ video, className }: VideoThumbProps) {
  const [failed, setFailed] = useState(false);
  const placeholder = isPlaceholder(video) || failed;

  return (
    <span className={cn('relative block aspect-video overflow-hidden rounded-xl bg-surface-2', className)}>
      {placeholder ? (
        <span
          className={cn(
            'absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br',
            gradientFor(video.id),
          )}
        >
          <Film className="h-8 w-8 text-foreground/40" aria-hidden="true" />
          <span className="text-xs font-medium text-muted">
            {isPlaceholder(video) ? 'Sample video' : 'Preview unavailable'}
          </span>
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumbnailUrl(video.youtubeId)}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      )}
    </span>
  );
}
