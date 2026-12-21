# Development catalogue refresh
- Public PS99RAP credit is in the footer only. Source identifiers and provenance remain internal to the data layer. No secrets, production changes or billing changes.
- Full-catalogue rank RPC uses caller RLS; exact integer numeric sorting and bounded offset pagination. The default view picks normal/base when present and otherwise the first verified variant. Global filters cover categories and modifiers.
- Demo routes and old sample-item pages lead to real catalogue search; public signup/account entry is parked. Codes/videos/update/guide placeholders are withheld from public listings.
- Compare/converter use recorded catalogue RAP with exact integer arithmetic. No community prices are fabricated.
- For graphs, archive a single already-collected observation per UTC day per variant/metric, retaining original fetch timestamps. The manual snapshot finish function archives after validating and publishing. No external networking, cron, historical API backfill or paid features. Stop archiving before DB size reaches 300 MiB, review retention before resuming. A single data point is not a trend.
- Provider thumbnail fields were empty in the imported snapshot and documented image/history endpoint requests were not accessible in this session. Category icons indicate missing actual item artwork. Existing attributed image loading is supported; do not infer variant artwork or copy unrelated images. Follow the official API terms for image use and noncommercial scope.

- Offline image candidate matcher verifies exact official configName/market config_id, category, normal/golden modifier and numeric asset ID; rejects duplicates and unknown artwork. CLI reports counts only. No data is fetched or published by the matcher.

## Official artwork (2026-12-21)
- Official Pets collection returned 3,474 configurations. The direct image endpoint returned a valid PNG for Huge Cat. No binary images are copied/stored and no artwork is fabricated.
- The market snapshot endpoint timed out: prior prices remain intact. The fallback publisher requires exact official configName/configData.name, existing exact item display name, matching category, normalized base provider key, confirmed mapped variant key and explicit non-shiny normal/golden modifiers. This is a conservative name/key join, not a fresh market config_id verification. Do not use fuzzy names or infer shiny/rainbow art.
- The offline SQL generator `python -m scripts.importer.publish_pet_images --official /private/pets.json --out /private/dry-batches` outputs read-only 400-row checks; adding `--publish` produces scoped admin-only INSERT statements. Execute only after reviewing candidate counts, official API terms and source approval. Existing images, including revoked ones, are never overwritten. Keep snapshots and generated SQL outside the repository.
- Source `biggames_artwork` is image-only and noncommercial. The UI resolves public source attribution before rendering; credit is in the footer only. Missing/failed images remain category placeholders.

- The 17 reviewed administrator batches matched and inserted 5,926 variant image links. The database stores URLs and attribution, not image binaries.
