import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { LiveExplorer } from "@/components/catalogue/LiveExplorer";
import Link from "next/link";
const groups = [
  "Huge",
  "Titanic",
  "Gargantuan",
  "Pets",
  "Eggs",
  "Enchants",
  "Booths",
  "Hoverboards",
  "Potions",
  "Charms",
  "Golden",
  "Rainbow",
  "Shiny",
  "Golden-Shiny",
  "Rainbow-Shiny",
];
export function generateStaticParams() {
  return groups.map((name) => ({ collection: name.toLowerCase() }));
}
export const dynamicParams = false;
export function generateMetadata({
  params,
}: {
  params: { collection: string };
}) {
  return {
    title: groups.find(n => n.toLowerCase() === params.collection)!.replace("-", " ") + " prices and RAP",
    alternates: { canonical: "/values/category/" + params.collection + "/" },
  };
}
export default function Collection({
  params,
}: {
  params: { collection: string };
}) {
  const name = groups.find((n) => n.toLowerCase() === params.collection)!;
  const pet = groups.slice(0, 3).includes(name);
  const special = groups.slice(10).includes(name);
  return (
    <Container className="catalogue-width py-4">
      <Link href="/values/" className="text-sm text-accent">
        ← All values
      </Link>
      <h1 className="my-4 text-3xl font-bold">
        {name.replace("-", " ")}
        {pet || special ? " pets" : ""}
      </h1>
      <Suspense fallback={<p>Loading prices…</p>}>
        <LiveExplorer
          collection={pet || special ? "Pets" : name}
          defaultVariant={special ? name.toLowerCase() : ""}
          petKind={pet ? name : ""}
        />
      </Suspense>
    </Container>
  );
}
