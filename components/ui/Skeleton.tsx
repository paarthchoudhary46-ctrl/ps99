import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export function Skeleton({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden
      className={cn(
        'animate-shimmer rounded-xl bg-[linear-gradient(90deg,#1A1E2B_25%,#262B3B_50%,#1A1E2B_75%)] bg-[length:200%_100%]',
        className,
      )}
      {...rest}
    />
  );
}
