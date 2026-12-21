import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export function Skeleton({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden
      className={cn(
        'animate-shimmer rounded-xl bg-[linear-gradient(90deg,rgb(var(--ps-surface-2))_25%,rgb(var(--ps-border)/0.6)_50%,rgb(var(--ps-surface-2))_75%)] bg-[length:200%_100%]',
        className,
      )}
      {...rest}
    />
  );
}
