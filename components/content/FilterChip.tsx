import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface FilterChipProps {
  active: boolean;
  onClick: () => void;
  count?: number;
  children: ReactNode;
}

export function FilterChip({ active, onClick, count, children }: FilterChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
        active
          ? 'border-primary bg-primary/15 text-foreground'
          : 'border-border bg-surface text-muted hover:border-muted/50 hover:text-foreground',
      )}
    >
      {children}
      {count !== undefined && (
        <span className={cn('text-xs tabular-nums', active ? 'text-foreground/80' : 'text-muted')}>{count}</span>
      )}
    </button>
  );
}
