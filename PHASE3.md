# Phase 3: public browsing and winter UI

- `/values/` reads only published rows via the public Supabase adapters. Search is by display name, category/kind filters are exact, and cursor paging is bounded. Sort is explicitly within the current page; it is not a catalogue-wide ranking.
- `/values/item/?slug=...` supports new database items without rebuilding static slug routes. The existing sample item links remain usable as demos, and are noindexed; `/values/demo/` is a clearly labeled sample catalogue.
- RAP, Exists and community values remain separate by variant and provider. If source attribution is unavailable, observations from that source are withheld. Missing observations are not zero. Comparisons use BigInt; history charts normalize for plotting and expose exact strings in tooltips/table.
- Homepage panels are bounded previews rather than global leaderboards. Game releases come from the approved public metadata adapter.
- Theme selection persists in local storage. Dark is the default. Seasonal visuals are original abstract graphics, with reduced-motion support.
- Images use a neutral placeholder for now. The published image projection has no source key or image-specific attribution field. Add a reviewed attribution contract and permission-approved image records before third-party pictures are rendered.
- Existing calculator, tools, codes, updates, guides, videos and legacy routes remain. Their original sample datasets are not live; database-driven calculator and content refresh are later tasks.
- No schema, RLS, hosted database, third-party imports, production settings, auth, or paid services were changed.

## Verification
```sh
node --import tsx scripts/test-public-data.ts
node --import tsx scripts/test-public-history-metadata.ts
npm run build
```
Tests use synthetic SDK transport fixtures only. Browser runtime on the local execution host was unavailable; verify the deployed development preview before production release.
