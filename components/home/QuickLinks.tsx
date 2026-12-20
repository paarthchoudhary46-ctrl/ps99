import Link from 'next/link';
import { BookOpen, Calculator, Gem, Gift, Newspaper, PlayCircle, Wrench, type LucideIcon } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { SectionHeader } from './SectionHeader';

const LINKS: { title: string; href: string; description: string; Icon: LucideIcon }[] = [
  { title: 'Values', href: '/values/', description: 'Search every pet, egg and item.', Icon: Gem },
  { title: 'Calculator', href: '/calculator/', description: 'Compare both sides of a trade.', Icon: Calculator },
  { title: 'Codes', href: '/codes/', description: 'Copy codes that still work.', Icon: Gift },
  { title: 'Guides', href: '/guides/', description: 'Short how-tos for new and veteran players.', Icon: BookOpen },
  { title: 'YouTube', href: '/youtube/', description: 'Videos on values, news and tips.', Icon: PlayCircle },
  { title: 'Updates', href: '/updates/', description: 'What changed in the latest game update.', Icon: Newspaper },
  { title: 'Tools', href: '/tools/', description: 'Extra calculators for grinding and hatching.', Icon: Wrench },
];

export function QuickLinks() {
  return (
    <section aria-labelledby="home-quick-links" className="py-10">
      <Container>
        <SectionHeader id="home-quick-links" title="Where to next" />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LINKS.map(({ title, href, description, Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="group flex h-full items-start gap-4 rounded-2xl border border-border bg-surface p-5 transition duration-200 hover:border-primary/50 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 motion-safe:hover:-translate-y-0.5"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-white">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block font-display font-semibold text-foreground">{title}</span>
                  <span className="mt-0.5 block text-sm text-muted">{description}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
