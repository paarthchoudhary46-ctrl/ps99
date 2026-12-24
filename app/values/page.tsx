import {Estimates} from "@/components/SiteStaff";
import { BrowseLinks } from "@/components/catalogue/BrowseLinks";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Container } from "@/components/ui/Container";

import { Skeleton } from "@/components/ui/Skeleton";
import { LiveExplorer } from "@/components/catalogue/LiveExplorer";
import { SITE_NAME } from "@/lib/site";

const TITLE = `Pet Simulator 99 Values List | ${SITE_NAME}`;
const DESCRIPTION =
  "Search and filter Values list for Huges, Titanics, Gargantuans, exclusives, eggs and more. Switch between Normal, Golden, Rainbow and Shiny variants.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/values/" },
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website" },
  twitter: { card: "summary", title: TITLE, description: DESCRIPTION },
};

function ValuesFallback() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading values">
      <div className="flex gap-2 overflow-hidden">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-24 shrink-0 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-36 w-full rounded-2xl sm:h-32" />
      <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-52 w-full rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export default function ValuesPage() {
  return (
    <Container className="py-4 sm:py-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Values
        </h1>
        <ButtonLink href="/calculator/" variant="secondary">
          Trade calculator
        </ButtonLink>
      </div>
      <div className="mt-4">
        <Estimates />
        <Suspense fallback={<ValuesFallback />}>
          <LiveExplorer />
        </Suspense>
      </div>
      <BrowseLinks />
    </Container>
  );
}
