import type { Metadata } from 'next';
import { Container } from '@/components/ui/Container';
import { Hero } from '@/components/home/Hero';
import { StatsStrip } from '@/components/home/StatsStrip';
import { QuickLinks } from '@/components/home/QuickLinks';
import { SectionHeader } from '@/components/home/SectionHeader';
import { ItemMiniCard } from '@/components/home/ItemMiniCard';
import { MoversList } from '@/components/home/MoversList';
import { CodesPreview } from '@/components/home/CodesPreview';
import { UpdatesPreview } from '@/components/home/UpdatesPreview';
import { VideosPreview } from '@/components/home/VideosPreview';
import { CtaBand } from '@/components/home/CtaBand';
import {
  getBiggestMovers,
  getCodes,
  getSiteMeta,
  getTopItems,
  getUpdates,
  getVideos,
} from '@/lib/data';
import { CATEGORIES } from '@/lib/types';
import { SITE_NAME } from '@/lib/site';

const TITLE = `${SITE_NAME}: Pet Simulator 99 value list, trade calculator and codes`;
const DESCRIPTION =
  'Look up Pet Simulator 99 pet and item values, compare trades with the calculator, and copy working codes. Unofficial fan site.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website' },
  twitter: { card: 'summary', title: TITLE, description: DESCRIPTION },
};

export default function HomePage() {
  const meta = getSiteMeta();
  const topItems = getTopItems(8);
  const rising = getBiggestMovers(5, 'up');
  const falling = getBiggestMovers(5, 'down');
  const activeCodes = getCodes().filter((c) => c.status === 'active');
  const updates = getUpdates(3);
  const videos = getVideos().slice(0, 3);

  const categoriesInUse = CATEGORIES.filter((c) => meta.categoryCounts[c] > 0).length;
  const suggestions = topItems.slice(0, 4).map((i) => i.name);

  return (
    <>
      <Hero lastUpdated={meta.lastUpdated} isSampleData={meta.isSampleData} suggestions={suggestions} />
      <StatsStrip
        itemCount={meta.itemCount}
        categoryCount={categoriesInUse}
        activeCodes={activeCodes.length}
        lastUpdated={meta.lastUpdated}
        isSampleData={meta.isSampleData}
      />
      <QuickLinks />

      <section aria-labelledby="home-top-items" className="py-10">
        <Container>
          <SectionHeader
            id="home-top-items"
            title="Top valued items"
            description="The highest-value pets and items right now."
            href="/values/"
            linkLabel="See all values"
          />
          {topItems.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border bg-surface px-6 py-10 text-center text-sm text-muted">
              No items yet. Values will appear here once they are added.
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
              {topItems.map((item) => (
                <li key={item.slug}>
                  <ItemMiniCard item={item} />
                </li>
              ))}
            </ul>
          )}
        </Container>
      </section>

      <section aria-labelledby="home-movers" className="py-10">
        <Container>
          <SectionHeader
            id="home-movers"
            title="Biggest movers"
            description="Value change over the last 7 days."
          />
          <div className="grid gap-4 lg:grid-cols-2">
            <MoversList
              title="Rising"
              description="Gaining value this week"
              items={rising}
              emptyText="No risers to show yet."
            />
            <MoversList
              title="Falling"
              description="Losing value this week"
              items={falling}
              emptyText="No fallers to show yet."
            />
          </div>
        </Container>
      </section>

      <CodesPreview codes={activeCodes.slice(0, 4)} />

      <section className="py-10">
        <Container>
          <div className="grid gap-10 lg:grid-cols-2">
            <UpdatesPreview updates={updates} />
            <VideosPreview videos={videos} />
          </div>
        </Container>
      </section>

      <CtaBand />
    </>
  );
}
