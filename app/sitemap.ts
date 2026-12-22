import { plans } from "@/components/tools/plans";
import type { MetadataRoute } from "next";
import { getSiteMeta, getUpdates } from "@/lib/data";
import { absoluteUrl } from "@/lib/seo";
import { NAV_LINKS } from "@/lib/site";

export const dynamic = "force-static";

type SitemapEntry = MetadataRoute.Sitemap[number];
type Frequency = NonNullable<SitemapEntry["changeFrequency"]>;

interface RouteMeta {
  changeFrequency: Frequency;
  priority: number;
}

const ROUTE_META: Record<string, RouteMeta> = {
  "/": { changeFrequency: "daily", priority: 1 },
  "/values": { changeFrequency: "daily", priority: 0.9 },
  "/calculator": { changeFrequency: "monthly", priority: 0.8 },
  "/giveaways": { changeFrequency: "daily", priority: 0.8 },
};

const DEFAULT_ROUTE_META: RouteMeta = {
  changeFrequency: "weekly",
  priority: 0.6,
};

export default function sitemap(): MetadataRoute.Sitemap {
  const { lastUpdated } = getSiteMeta();

  const staticEntries: MetadataRoute.Sitemap = NAV_LINKS.map(({ href }) => ({
    url: absoluteUrl(href),
    ...(ROUTE_META[href] ?? DEFAULT_ROUTE_META),
    ...(lastUpdated && (href === "/" || href === "/values")
      ? { lastModified: lastUpdated }
      : {}),
  }));

  const updateEntries: MetadataRoute.Sitemap = getUpdates()
    .filter((u) => !u.isSample)
    .map((update) => ({
      url: absoluteUrl(`/updates/${update.slug}`),
      lastModified: update.publishedAt,
      changeFrequency: "monthly",
      priority: 0.5,
    }));

  const pages = [
    "/tools/booth/",
    "/values/tiers/",
    "/values/psx/",
    "/values/collectibles/",
    ...Object.keys(plans).map((x) => "/tools/" + x + "/"),
    ...[
      "huge",
      "titanic",
      "gargantuan",
      "pets",
      "eggs",
      "enchants",
      "booths",
      "hoverboards",
      "potions",
      "charms",
      "golden",
      "rainbow",
      "shiny",
      "golden-shiny",
      "rainbow-shiny",
    ].map((x) => "/values/category/" + x + "/"),
  ];
  return [
    ...pages.map((path) => ({ url: absoluteUrl(path) })),
    ...staticEntries,
    ...updateEntries,
    {
      url: absoluteUrl("/tools/hatch/"),
      changeFrequency: "weekly",
      priority: 0.7,
    },
  ];
}
