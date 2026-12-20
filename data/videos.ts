import type { VideoEntry } from '@/lib/types';

/**
 * PLACEHOLDER VIDEOS - `youtubeId: 'SAMPLE'` is not a real video, so the site shows a
 * placeholder tile instead of a thumbnail. To add a real video, copy the id from the
 * YouTube link (youtube.com/watch?v=THIS_PART) and set `isSample: false`.
 * category: 'values' | 'guide' | 'news' | 'highlights' | 'tutorial'
 */
export const VIDEOS: VideoEntry[] = [
  { id: 'sample-1', title: 'Sample video: weekly values update', channel: 'Sample Channel', youtubeId: 'SAMPLE', category: 'values', publishedAt: '2026-12-17T12:00:00Z', featured: true, isSample: true },
  { id: 'sample-2', title: 'Sample video: beginner trading guide', channel: 'Sample Channel', youtubeId: 'SAMPLE', category: 'guide', publishedAt: '2026-12-14T12:00:00Z', featured: true, isSample: true },
  { id: 'sample-3', title: 'Sample video: latest game update explained', channel: 'Example Creator', youtubeId: 'SAMPLE', category: 'news', publishedAt: '2026-12-12T12:00:00Z', featured: true, isSample: true },
  { id: 'sample-4', title: 'Sample video: best hatches of the month', channel: 'Example Creator', youtubeId: 'SAMPLE', category: 'highlights', publishedAt: '2026-12-09T12:00:00Z', featured: false, isSample: true },
  { id: 'sample-5', title: 'Sample video: how to use the trade calculator', channel: 'Sample Channel', youtubeId: 'SAMPLE', category: 'tutorial', publishedAt: '2026-12-06T12:00:00Z', featured: false, isSample: true },
  { id: 'sample-6', title: 'Sample video: values changes this week', channel: 'Demo Channel', youtubeId: 'SAMPLE', category: 'values', publishedAt: '2026-12-03T12:00:00Z', featured: false, isSample: true },
  { id: 'sample-7', title: 'Sample video: spotting trade scams', channel: 'Demo Channel', youtubeId: 'SAMPLE', category: 'guide', publishedAt: '2026-11-29T12:00:00Z', featured: false, isSample: true },
  { id: 'sample-8', title: 'Sample video: event highlights reel', channel: 'Example Creator', youtubeId: 'SAMPLE', category: 'highlights', publishedAt: '2026-11-24T12:00:00Z', featured: false, isSample: true },
];
