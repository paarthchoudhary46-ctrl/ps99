import type { VideoEntry } from '@/lib/types';

export type VideoCategory = VideoEntry['category'];

export const VIDEO_CATEGORIES: VideoCategory[] = ['values', 'guide', 'news', 'highlights', 'tutorial'];

export const VIDEO_CATEGORY_LABELS: Record<VideoCategory, string> = {
  values: 'Values',
  guide: 'Guides',
  news: 'News',
  highlights: 'Highlights',
  tutorial: 'Tutorials',
};

export const VIDEO_CATEGORY_TONES: Record<VideoCategory, 'primary' | 'accent' | 'warning' | 'success' | 'neutral'> = {
  values: 'primary',
  guide: 'accent',
  news: 'warning',
  highlights: 'success',
  tutorial: 'neutral',
};

/** Sample entries and the SAMPLE id never load a remote thumbnail. */
export function isPlaceholder(video: VideoEntry): boolean {
  return video.isSample || video.youtubeId === 'SAMPLE';
}

/** Only a real YouTube id can be played or opened. */
export function isPlayable(video: VideoEntry): boolean {
  return video.youtubeId !== 'SAMPLE';
}

export function thumbnailUrl(youtubeId: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg`;
}

export function embedUrl(youtubeId: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}?autoplay=1&rel=0`;
}

export function watchUrl(youtubeId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(youtubeId)}`;
}

/** Pinned to UTC so the prebuilt HTML and the browser print the same day. */
export function formatPublished(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export interface Creator {
  name: string;
  count: number;
}

export function getCreators(videos: VideoEntry[]): Creator[] {
  const counts = new Map<string, number>();
  for (const video of videos) counts.set(video.channel, (counts.get(video.channel) ?? 0) + 1);
  return Array.from(counts, ([name, count]) => ({ name, count })).sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  );
}
