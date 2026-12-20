import { Container } from '@/components/ui/Container';
import { formatDate } from '@/lib/format';

interface StatsStripProps {
  itemCount: number;
  categoryCount: number;
  activeCodes: number;
  lastUpdated: string | null;
  isSampleData: boolean;
}

export function StatsStrip({ itemCount, categoryCount, activeCodes, lastUpdated, isSampleData }: StatsStripProps) {
  const stats: { label: string; value: string }[] = [
    { label: 'Items tracked', value: itemCount.toLocaleString('en-US') },
    { label: 'Categories', value: String(categoryCount) },
    { label: 'Active codes', value: String(activeCodes) },
    { label: 'Last updated', value: lastUpdated ? formatDate(lastUpdated) : 'Not yet' },
  ];

  return (
    <section aria-label="Site statistics" className="py-8">
      <Container>
        <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-border bg-surface lg:grid-cols-4">
          {stats.map((s, i) => (
            <div
              key={s.label}
              className={`px-5 py-5 sm:px-6 ${i % 2 === 1 ? 'border-l border-border' : ''} ${i > 1 ? 'border-t border-border lg:border-t-0' : ''} ${i > 0 ? 'lg:border-l' : ''}`}
            >
              <dd className="font-display text-2xl font-semibold text-foreground sm:text-3xl">{s.value}</dd>
              <dt className="mt-1 text-sm text-muted">{s.label}</dt>
            </div>
          ))}
        </dl>
        {isSampleData ? (
          <p className="mt-3 text-center text-sm text-muted">Demo data until real values are added.</p>
        ) : null}
      </Container>
    </section>
  );
}
