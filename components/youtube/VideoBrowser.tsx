'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import type { VideoEntry } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { SearchInput } from '@/components/ui/SearchInput';
import { CreatorsStrip } from './CreatorsStrip';
import { LiteYouTube } from './LiteYouTube';
import { OpenOnYouTube } from './OpenOnYouTube';
import { VideoCard } from './VideoCard';
import {
  VIDEO_CATEGORIES,
  VIDEO_CATEGORY_LABELS,
  VIDEO_CATEGORY_TONES,
  formatPublished,
  getCreators,
  type VideoCategory,
} from './video-utils';

interface VideoBrowserProps {
  videos: VideoEntry[];
  /** The featured video is hidden from the grid until a filter or search is active. */
  featuredId: string | null;
}

export function VideoBrowser({ videos, featuredId }: VideoBrowserProps) {
  const [category, setCategory] = useState<VideoCategory | 'all'>('all');
  const [channel, setChannel] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<VideoEntry | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const creators = useMemo(() => getCreators(videos), [videos]);
  const categoryCounts = useMemo(() => {
    const counts: Record<VideoCategory, number> = { values: 0, guide: 0, news: 0, highlights: 0, tutorial: 0 };
    for (const v of videos) counts[v.category] += 1;
    return counts;
  }, [videos]);

  const query = search.trim().toLowerCase();
  const hasFilter = category !== 'all' || channel !== null || query !== '';

  const visible = useMemo(
    () =>
      videos.filter((v) => {
        if (!hasFilter && v.id === featuredId) return false;
        if (category !== 'all' && v.category !== category) return false;
        if (channel !== null && v.channel !== channel) return false;
        return query === '' || v.title.toLowerCase().includes(query) || v.channel.toLowerCase().includes(query);
      }),
    [videos, featuredId, hasFilter, category, channel, query],
  );

  const openVideo = useCallback((video: VideoEntry, trigger: HTMLElement) => {
    triggerRef.current = trigger;
    setSelected(video);
  }, []);

  const closeVideo = useCallback(() => {
    setSelected(null);
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  function clearFilters() {
    setCategory('all');
    setChannel(null);
    setSearch('');
  }

  return (
    <>
      <CreatorsStrip creators={creators} active={channel} onSelect={setChannel} />

      <section aria-labelledby="videos-heading" className="mt-10">
        <h2 id="videos-heading" className="font-display text-xl font-semibold">All videos</h2>

        <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter by category">
            {(['all', ...VIDEO_CATEGORIES] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={cn(
                  'shrink-0 rounded-full border px-3 py-1 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
                  category === c
                    ? 'border-primary bg-primary/15 text-foreground'
                    : 'border-border text-muted hover:border-primary/40 hover:text-foreground',
                )}
              >
                {c === 'all' ? 'All' : VIDEO_CATEGORY_LABELS[c]}
                <span className="ml-1.5 text-xs text-muted">{c === 'all' ? videos.length : categoryCounts[c]}</span>
              </button>
            ))}
          </div>
          <SearchInput value={search} onChange={setSearch} placeholder="Search videos or channels" className="w-full md:w-72" />
        </div>

        <p className="mt-3 text-sm text-muted" aria-live="polite">
          Showing {visible.length} {visible.length === 1 ? 'video' : 'videos'}
          {channel ? ` from ${channel}` : ''}
        </p>

        <div className="mt-4">
          {visible.length === 0 ? (
            <EmptyState
              title={videos.length === 0 ? 'No videos yet' : 'No videos found'}
              description={
                videos.length === 0
                  ? 'Videos will appear here once they are added.'
                  : 'Try another category, creator or search term.'
              }
              action={
                hasFilter ? (
                  <Button type="button" variant="secondary" onClick={clearFilters}>Clear filters</Button>
                ) : undefined
              }
            />
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((video) => (
                <li key={video.id}>
                  <VideoCard video={video} onOpen={openVideo} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <Modal open={selected !== null} onClose={closeVideo} title={selected?.title} className="max-w-3xl">
        {selected && (
          <div>
            <LiteYouTube key={selected.id} video={selected} autoPlay />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <Badge tone={VIDEO_CATEGORY_TONES[selected.category]}>{VIDEO_CATEGORY_LABELS[selected.category]}</Badge>
                <p className="mt-2 text-sm text-foreground/90">{selected.channel}</p>
                <p className="text-xs text-muted">{formatPublished(selected.publishedAt)}</p>
              </div>
              <OpenOnYouTube video={selected} />
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
