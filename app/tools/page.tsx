import { FeaturedTools, featured } from "@/components/tools/FeaturedTools";
import Link from "next/link";
import type { Metadata } from "next";
import { ToolCard } from "@/components/tools/ToolCard";
import { ToolShell } from "@/components/tools/ToolShell";
import { ToolsFaq } from "@/components/tools/ToolsFaq";
import { TOOLS } from "@/components/tools/tools-data";

const TITLE = "Pet Simulator 99 Tools - PS99 Values";
const DESCRIPTION =
  "Free Pet Simulator 99 tools: value converter, item comparison, gem shorthand calculator, trade split helper and odds calculator.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/tools/" },
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website" },
};

export default function ToolsPage() {
  return (
    <ToolShell
      hub
      title="Tools"
      description="Track prices, plan upgrades and calculate your earnings."
    >
      <FeaturedTools />
      <h2 className="mb-3 text-xl font-bold">Pet variants</h2>
      <div className="mb-7 flex flex-wrap gap-2">
        {["Golden", "Rainbow", "Shiny", "Golden shiny", "Rainbow shiny"].map(
          (name) => (
            <Link
              key={name}
              className="market-tab"
              href={
                "/values/category/" + name.toLowerCase().replace(" ", "-") + "/"
              }
            >
              {name}
            </Link>
          ),
        )}
      </div>
      <h2 className="mb-3 text-xl font-bold">Calculators, alerts & planners</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.filter(
          (tool) => !featured.some(([, href]) => href === tool.href),
        ).map((tool) => (
          <ToolCard key={tool.href} tool={tool} />
        ))}
      </div>
      <ToolsFaq />
    </ToolShell>
  );
}
