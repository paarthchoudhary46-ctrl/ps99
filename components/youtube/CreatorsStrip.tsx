import { YouTubeIcon } from "@/components/youtube/YouTubeIcon";
import { cn } from '@/lib/utils';
import type { Creator } from './video-utils';

interface CreatorsStripProps {
  creators: Creator[];
  active: string | null;
  onSelect: (name: string | null) => void;
}

export function CreatorsStrip({ creators, active, onSelect }: CreatorsStripProps) {
  if (creators.length === 0) return null;
  return (
    <section aria-labelledby="creators-heading" className="mt-10">
      <h2 id="creators-heading" className="font-display text-xl font-semibold">Creators</h2>
      <p className="mt-1 text-sm text-muted">Choose a creator to see only their videos.</p>
      <ul className="-mx-1 mt-4 flex gap-3 overflow-x-auto px-1 pb-2">
        {creators.map((creator) => {
          const selected = active === creator.name;
          return (
            <li key={creator.name} className="shrink-0">
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(selected ? null : creator.name)}
                className={cn(
                  'flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
                  selected ? 'border-primary bg-primary/10' : 'border-border bg-surface hover:border-primary/40 hover:bg-surface-2',
                )}
              >
                <YouTubeIcon width={34} />
                <span>
                  <span className="block text-sm font-medium">{creator.name}</span>
                  <span className="block text-xs text-muted">
                    {creator.count} {creator.count === 1 ? 'video' : 'videos'}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
