import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hover?: boolean;
}

export function Card({ className, hover = false, children, ...rest }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-border bg-surface shadow-card',
        hover &&
          'transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface-2/60 hover:shadow-glow-sm',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
