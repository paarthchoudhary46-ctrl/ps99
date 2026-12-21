import { UpdateSpotlight } from "@/components/content/UpdateSpotlight";
import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { ReleaseArchive } from "@/components/content/ReleaseArchive";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: "Game updates | " + SITE_NAME },
  description:
    "Browse Pet Simulator 99 updates by name, number or year and read the official announcements.",
  alternates: { canonical: "/updates/" },
};
export default function UpdatesPage() {
  return (
    <Container className="py-6 sm:py-9">
      <UpdateSpotlight expanded />
      <ReleaseArchive />
    </Container>
  );
}
