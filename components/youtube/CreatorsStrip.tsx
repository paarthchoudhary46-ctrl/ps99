import { cn } from '@/lib/utils';
import type { Creator } from './video-utils';

const AVATAR_TONES = ['bg-primary/20 text-primary', 'bg-accent/20 text-accent', 'bg-success/20 text-success', 'bg-warning/20 text-warning'];

function toneFor(name: string): string {
  let sum = 0;
  for (let i = 0; i < name.length; i += 1) sum += name.charCodeAt(i);
  return AVATAR_TONES[sum % AVATAR_TONES.length];
}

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
                <span
                  aria-hidden="true"
                  className={cn('flex h-10 w-10 items-center justify-center rounded-full font-display text-base font-semibold', toneFor(creator.name))}
                >
                  {creator.name.charAt(0).toUpperCase()}
                </span>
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
