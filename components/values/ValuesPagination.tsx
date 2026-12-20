import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ValuesPaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

function pageList(page: number, total: number): (number | 'gap')[] {
  const wanted = Array.from(new Set([1, total, page - 1, page, page + 1]))
    .filter((n) => n >= 1 && n <= total)
    .sort((a, b) => a - b);
  const out: (number | 'gap')[] = [];
  let prev = 0;
  for (const n of wanted) {
    if (prev && n - prev > 1) out.push('gap');
    out.push(n);
    prev = n;
  }
  return out;
}

const NAV_BTN =
  'inline-flex h-10 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-sm font-medium text-foreground transition-colors duration-150 hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 disabled:pointer-events-none disabled:opacity-40';

export function ValuesPagination({ page, totalPages, onPageChange }: ValuesPaginationProps) {
  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-2 pt-2">
      <button type="button" className={NAV_BTN} disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        Previous
      </button>

      <p className="px-2 text-sm text-muted sm:hidden">
        Page {page} of {totalPages}
      </p>

      <ul className="hidden items-center gap-1.5 sm:flex">
        {pageList(page, totalPages).map((p, i) =>
          p === 'gap' ? (
            <li key={`gap-${i}`} aria-hidden="true" className="px-1 text-muted">
              ...
            </li>
          ) : (
            <li key={p}>
              <button
                type="button"
                aria-label={`Page ${p}`}
                aria-current={p === page ? 'page' : undefined}
                onClick={() => onPageChange(p)}
                className={cn(
                  'h-10 min-w-10 rounded-xl px-3 text-sm font-medium tabular-nums transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
                  p === page
                    ? 'bg-primary text-white'
                    : 'border border-border bg-surface text-muted hover:border-primary/50 hover:text-foreground',
                )}
              >
                {p}
              </button>
            </li>
          ),
        )}
      </ul>

      <button type="button" className={NAV_BTN} disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
        Next
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  );
}
