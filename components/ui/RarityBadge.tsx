import type { Rarity } from '@/lib/types';
import { RARITY_STYLES } from '@/lib/rarity';
import { cn } from '@/lib/utils';

export function RarityBadge({ rarity }: { rarity: Rarity }) {
  const style = RARITY_STYLES[rarity];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5',
        style.text,
        style.bg,
        style.border,
      )}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
      {style.label}
    </span>
  );
}
