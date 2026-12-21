import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container } from '@/components/ui/Container';
import { LiveDetail } from '@/components/catalogue/LiveDetail';
import { Skeleton } from '@/components/ui/Skeleton';

export const metadata: Metadata = {
  title: 'Item details',
  description: 'Browse item variants, RAP and price history.',
  // Static export cannot generate per-query metadata. Avoid indexing a generic duplicate.
  robots: {index: false, follow: true},
};
export default function ItemPage() {
  return <Container className="py-8 sm:py-12"><Suspense fallback={<Skeleton className="h-60 rounded-2xl"/>}><LiveDetail/></Suspense></Container>;
}
