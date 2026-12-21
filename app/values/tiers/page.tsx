import { TierList } from "@/components/catalogue/TierList";
import { Container } from "@/components/ui/Container";
export const metadata = {
  title: "Huge and Titanic price tiers",
  alternates: { canonical: "/values/tiers/" },
};
export default function Page() {
  return (
    <Container className="py-7">
      <h1 className="text-3xl font-bold">Pet price tiers</h1>
      <p className="mt-2 text-muted">
        Normal variants ranked by current RAP within each pet group. S is the
        most expensive band. Tiers describe price only.
      </p>
      <TierList />
    </Container>
  );
}
