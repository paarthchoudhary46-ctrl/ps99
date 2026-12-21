import { LegacyPets } from "@/components/catalogue/LegacyPets";
import { ToolShell } from "@/components/tools/ToolShell";
export const metadata = {
  title: "Pet Simulator X pet lookup",
  alternates: { canonical: "/values/psx/" },
};
export default function Page() {
  return (
    <ToolShell
      title="PSX pet lookup"
      description="Find pets with documented Pet Simulator X origins and check their normal variants in PS99. Prices are PS99 RAP only."
    >
      <LegacyPets />
    </ToolShell>
  );
}
