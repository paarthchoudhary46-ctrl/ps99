import { ArrowUpRight } from "lucide-react";
import { GameArt } from "@/components/ui/GameArt";
import { DiscordLink } from "@/components/SiteContent";
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container } from '@/components/ui/Container';
import { Skeleton } from '@/components/ui/Skeleton';
import { LiveTradeCalculator } from '@/components/calculator/LiveTradeCalculator';

const TITLE = 'Trade Calculator - PS99 Values';
const DESCRIPTION =
  'Compare both sides of a Pet Simulator 99 trade. Check Value, RAP and Demand and see whether a trade is a win, loss or fair.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/calculator/' },
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website' },
};

function CalculatorSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading trade calculator">
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
      <Skeleton className="h-48 rounded-2xl" />
    </div>
  );
}

export default function CalculatorPage() {
  return (
    <Container className="py-5 sm:py-8">
      <div className="min-w-0">
        <Suspense fallback={<CalculatorSkeleton />}>
          <LiveTradeCalculator />
        </Suspense>
      </div>
      <DiscordLink className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-4 font-bold hover:border-accent"  target="_blank" rel="noopener noreferrer">
        <GameArt name="booth" className="h-12 w-12 object-contain" /> Find trading partners
        <span className="ml-auto text-accent">Join our Discord <ArrowUpRight size={16} className="inline" aria-hidden /></span></DiscordLink>
    </Container>
  );
}
