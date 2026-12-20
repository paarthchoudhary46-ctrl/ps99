import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/**
 * Centered content column (max 1200px).
 * Nesting-safe: a Container inside another Container drops its own width and padding
 * (via the `container-x` ancestor selector), so PageHeader can use it internally.
 */
export function Container({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'container-x mx-auto w-full max-w-content px-4 sm:px-6 lg:px-8',
        '[.container-x_&]:max-w-none [.container-x_&]:px-0',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
