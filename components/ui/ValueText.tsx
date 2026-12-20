import { formatFull, formatValue } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface ValueTextProps {
  value: number | null;
  className?: string;
}

export function ValueText({ value, className }: ValueTextProps) {
  if (value === null || value === undefined) {
    return <span className={cn('tabular-nums text-muted', className)}>-</span>;
  }
  return (
    <span title={`${formatFull(value)} gems`} className={cn('tabular-nums font-semibold', className)}>
      {formatValue(value)}
    </span>
  );
}
