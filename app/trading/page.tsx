import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { TradeBoard } from "./TradeBoard";
export const metadata = {
  title: "Trading",
  alternates: { canonical: "/trading/" },
  description:
    "Find offers, compare items and negotiate with other players on Discord.",
};
export default function TradingPage() {
  return (
    <Container className="py-8">
      <Suspense fallback={<p>Loading trades…</p>}>
        <TradeBoard />
      </Suspense>
    </Container>
  );
}
