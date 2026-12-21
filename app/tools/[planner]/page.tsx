import { ToolShell } from "@/components/tools/ToolShell";
import { plans, type Plan } from "@/components/tools/plans";
import { Planner } from "@/components/tools/Planner";
import { Market } from "@/components/tools/Market";
import { Inventory } from "@/components/tools/Inventory";
export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(plans).map((planner) => ({ planner }));
}
type Props = { params: { planner: Plan } };
export function generateMetadata({ params: { planner } }: Props) {
  return {
    title: plans[planner][0],
    description: plans[planner][1],
    alternates: { canonical: "/tools/" + planner + "/" },
  };
}
export default function Page({ params: { planner } }: Props) {
  const [title, description] = plans[planner];
  return (
    <ToolShell title={title} description={description}>
      {planner === "inventory" ? (
        <Inventory />
      ) : planner === "market" || planner === "alerts" ? (
        <Market alerts={planner === "alerts"} />
      ) : (
        <Planner mode={planner} />
      )}
    </ToolShell>
  );
}
