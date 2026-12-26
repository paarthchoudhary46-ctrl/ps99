import type { VideoEntry } from '@/lib/types';

export type VideoCategory = VideoEntry['category'];

// Keep the existing database key for Others so saved videos and older clients stay compatible.
export const VIDEO_CATEGORIES: VideoCategory[] = ['values', 'guide', 'news', 'tutorial', 'highlights'];

export const VIDEO_CATEGORY_LABELS: Record<VideoCategory, string> = {
  values: 'Values',
  guide: 'Guides',
  news: 'News',
  highlights: 'Others',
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
  videoId: string;
}

export function getCreators(videos: VideoEntry[]): Creator[] {
  const creators = new Map<string, Creator>();
  for (const { channel, youtubeId } of videos) {
    const creator = creators.get(channel);
    if (creator) creator.count++;
    else creators.set(channel, { name: channel, count: 1, videoId: youtubeId });
  }
  return Array.from(creators.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
