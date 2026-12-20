import type { Item } from '@/lib/types';
import { RARITY_STYLES } from '@/lib/rarity';
import { cn } from '@/lib/utils';

export type ItemImageSize = 'sm' | 'md' | 'lg' | 'xl';

const boxes: Record<ItemImageSize, string> = {
  sm: 'h-10 w-10 rounded-lg text-lg',
  md: 'h-16 w-16 rounded-xl text-3xl',
  lg: 'h-24 w-24 rounded-2xl text-5xl',
  xl: 'h-40 w-40 rounded-3xl text-7xl',
};

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

export interface ItemImageProps {
  item: Pick<Item, 'name' | 'imageUrl' | 'emoji' | 'rarity'>;
  size?: ItemImageSize;
  className?: string;
}

/** Real image when imageUrl is set, otherwise a rarity-coloured gradient tile with the emoji or initials. */
export function ItemImage({ item, size = 'md', className }: ItemImageProps) {
  const style = RARITY_STYLES[item.rarity];
  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden border bg-gradient-to-br',
        style.gradient,
        style.border,
        boxes[size],
        className,
      )}
    >
      {item.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.imageUrl}
          alt={item.name}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain p-[8%]"
        />
      ) : item.emoji ? (
        <span role="img" aria-label={item.name} className="leading-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.35)]">
          {item.emoji}
        </span>
      ) : (
        <span aria-label={item.name} className={cn('font-display font-bold tracking-tight', style.text)}>
          {initials(item.name)}
        </span>
      )}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.14),transparent_55%)]"
      />
    </div>
  );
}
