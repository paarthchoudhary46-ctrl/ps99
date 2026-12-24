import { AccountPanel } from "@/components/account/AccountPanel";
import { Container } from "@/components/ui/Container";

export const metadata = {
  title: "My account | PS99 Values",
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <Container className="max-w-4xl py-10">
      <AccountPanel />
    </Container>
  );
}
