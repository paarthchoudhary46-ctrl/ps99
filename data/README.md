# Published data

The live catalogue, trade calculator and inventory read public Supabase observations. Use the approved importer in scripts/importer to refresh those records. Do not enter manual RAP estimates or invented prices. A zero RAP returned by PS99RAP is unpriced. Supply counts can legitimately be zero.

The items, guides, codes and updates TypeScript arrays are empty compatibility exports. The game update archive uses official-updates.json. The YouTube library uses videos.ts. Run node --import tsx scripts/validate-data.ts to reject sample entries before publishing.

The market summary compares dated positive observations. Regenerate it after collecting a new snapshot. It is independent of the live category comparisons.
