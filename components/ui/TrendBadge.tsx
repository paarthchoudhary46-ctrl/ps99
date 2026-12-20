import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { formatChange } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface TrendBadgeProps {
  change: number;
  showArrow?: boolean;
}

export function TrendBadge({ change, showArrow = true }: TrendBadgeProps) {
  const rounded = Math.round(change * 1000) / 10;
  const direction = rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'flat';
  const Icon = direction === 'up' ? TrendingUp : direction === 'down' ? TrendingDown : Minus;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-xs font-semibold tabular-nums',
        direction === 'up' && 'text-success',
        direction === 'down' && 'text-danger',
        direction === 'flat' && 'text-muted',
      )}
    >
      {showArrow ? <Icon className="h-3.5 w-3.5" aria-hidden /> : null}
      <span>{formatChange(change)}</span>
      <span className="sr-only">{direction === 'up' ? 'increase' : direction === 'down' ? 'decrease' : 'no change'}</span>
    </span>
  );
}
