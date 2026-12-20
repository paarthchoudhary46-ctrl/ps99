import Link from 'next/link';
import type { ComponentProps } from 'react';
import { buttonVariants, type ButtonSize, type ButtonVariant } from '@/components/ui/Button';

export interface ButtonLinkProps extends Omit<ComponentProps<typeof Link>, 'href'> {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
}

/** next/link styled as a button. */
export function ButtonLink({ href, variant = 'primary', size = 'md', className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link href={href} className={buttonVariants({ variant, size, className })} {...rest}>
      {children}
    </Link>
  );
}
