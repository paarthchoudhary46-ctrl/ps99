import { ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SourceLinkProps {
  href: string;
  variant?: 'inline' | 'button';
  className?: string;
}

/** External "View original source" link. Only http(s) URLs are ever rendered. */
export function SourceLink({ href, variant = 'inline', className }: SourceLinkProps) {
  if (!/^https?:\/\//i.test(href)) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex items-center gap-1.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
        variant === 'button'
          ? 'min-h-10 justify-center rounded-xl border border-border bg-surface-2 px-4 py-2 text-foreground hover:border-primary/50 hover:bg-surface'
          : 'rounded-sm text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent',
        className,
      )}
    >
      View original source
      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
