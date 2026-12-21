import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Container } from '@/components/ui/Container';
import { getAllItems, getItemBySlug, getRelatedItems } from '@/lib/data';
import { ItemDetailClient } from './ItemDetailClient';

export const dynamicParams = false;

interface PageProps {
  params: { slug: string };
}

export function generateStaticParams(): { slug: string }[] {
  return getAllItems().map((item) => ({ slug: item.slug }));
}

export function generateMetadata({ params }: PageProps): Metadata {
  const item = getItemBySlug(params.slug);
  if (!item) return { title: 'Item not found' };
  const title = `${item.name} — Demo item | PS99 Values`;
  const description = 'Fictional sample item for interface testing. Not a real market price.';
  return {
    title: { absolute: title },
    description,
    robots: { index: false, follow: true },
    openGraph: { title, description, type: 'website' },
  };
}

export default function ItemPage({ params }: PageProps) {
  const item = getItemBySlug(params.slug);
  if (!item) notFound();
  const related = getRelatedItems(item, 6);

  return (
    <Container className="py-6 sm:py-10">
      <div className="mb-5 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm text-warning">Demo item: these sample values, demand and history are not real market observations.</div>
      <ItemDetailClient item={item} related={related} />
    </Container>
  );
}
