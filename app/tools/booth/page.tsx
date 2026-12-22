import { LiveItemTools } from "@/components/tools/LiveItemTools";
import { ToolShell } from "@/components/tools/ToolShell";

export const metadata = {
  title: "Booth price checker",
  alternates: { canonical: "/tools/booth/" },
};

export default function Page() {
  return (
    <ToolShell
      title="Booth price checker"
      description="Pick the exact variant on sale, then enter the asking price and quantity to check the total against RAP."
    >
      <LiveItemTools mode="booth" />
    </ToolShell>
  );
}
