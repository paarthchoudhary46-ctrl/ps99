import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';

interface ToolShellProps {
  title: string;
  description: string;
  /** True on the /tools hub itself, which has no third breadcrumb. */
  hub?: boolean;
  children: ReactNode;
}

const crumbLink =
  'rounded transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60';

export function ToolShell({ title, description, hub = false, children }: ToolShellProps) {
  return (
    <Container className="py-8 sm:py-12">
      <nav aria-label="Breadcrumb" className="mb-4">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
          <li>
            <Link href="/" className={crumbLink}>Home</Link>
          </li>
          <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
          {hub ? (
            <li aria-current="page" className="font-medium text-foreground">Tools</li>
          ) : (
            <>
              <li>
                <Link href="/tools/" className={crumbLink}>Tools</Link>
              </li>
              <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
              <li aria-current="page" className="font-medium text-foreground">{title}</li>
            </>
          )}
        </ol>
      </nav>
      <PageHeader title={title} description={description} />
      <div className="mt-8">{children}</div>
    </Container>
  );
}
