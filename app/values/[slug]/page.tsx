import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Container } from '@/components/ui/Container';
import { getAllItems, getItemBySlug, getRelatedItems } from '@/lib/data';
import { formatValue } from '@/lib/format';
import { itemValue } from '@/lib/utils';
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
  const normal = itemValue(item, 'n');
  const title = `${item.name} Value - PS99 Values`;
  const description =
    normal !== null
      ? `${item.name} value in Pet Simulator 99: ${formatValue(normal)} gems (Normal). See Golden, Rainbow and Shiny values, value history and demand.`
      : `${item.name} in Pet Simulator 99: variant values, value history and demand.`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/values/${item.slug}/` },
    openGraph: { title, description, type: 'website' },
  };
}

export default function ItemPage({ params }: PageProps) {
  const item = getItemBySlug(params.slug);
  if (!item) notFound();
  const related = getRelatedItems(item, 6);

  return (
    <Container className="py-6 sm:py-10">
      <ItemDetailClient item={item} related={related} />
    </Container>
  );
}
