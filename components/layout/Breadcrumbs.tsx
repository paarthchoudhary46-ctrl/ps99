import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { breadcrumbJsonLd, jsonLdString } from '@/lib/seo';
import type { BreadcrumbItem } from '@/lib/seo';
import { cn } from '@/lib/utils';

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

/**
 * Breadcrumb trail. "Home" is added automatically unless the first item already points to "/".
 * The last item is the current page and renders as plain text.
 */
export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  if (items.length === 0) return null;

  const trail: BreadcrumbItem[] = items[0].href === '/' ? items : [{ label: 'Home', href: '/' }, ...items];

  return (
    <>
      <nav aria-label="Breadcrumb" className={cn('text-sm', className)}>
        <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-muted">
          {trail.map((entry, index) => {
            const isLast = index === trail.length - 1;
            return (
              <li key={`${entry.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
                {index > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted/60" aria-hidden="true" />}
                {entry.href && !isLast ? (
                  <Link
                    href={entry.href}
                    className="rounded transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                  >
                    {entry.label}
                  </Link>
                ) : (
                  <span
                    aria-current={isLast ? 'page' : undefined}
                    className={cn(isLast && 'max-w-[14rem] truncate text-foreground sm:max-w-sm')}
                  >
                    {entry.label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbJsonLd(trail)) }} />
    </>
  );
}
