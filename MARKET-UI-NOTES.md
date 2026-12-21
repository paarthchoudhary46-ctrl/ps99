# Development catalogue refresh
- Public PS99RAP credit is in the footer only. Source identifiers and provenance remain internal to the data layer. No secrets, production changes or billing changes.
- Full-catalogue rank RPC uses caller RLS; exact integer numeric sorting and bounded offset pagination. The default view picks normal/base when present and otherwise the first verified variant. Global filters cover categories and modifiers.
- Demo routes and old sample-item pages lead to real catalogue search; public signup/account entry is parked. Codes/videos/update/guide placeholders are withheld from public listings.
- Compare/converter use recorded catalogue RAP with exact integer arithmetic. No community prices are fabricated.
- For graphs, archive a single already-collected observation per UTC day per variant/metric, retaining original fetch timestamps. The manual snapshot finish function archives after validating and publishing. No external networking, cron, historical API backfill or paid features. Stop archiving before DB size reaches 300 MiB, review retention before resuming. A single data point is not a trend.
- Provider thumbnail fields were empty in the imported snapshot and documented image/history endpoint requests were not accessible in this session. Category icons indicate missing actual item artwork. Existing attributed image loading is supported; do not infer variant artwork or copy unrelated images. Follow the official API terms for image use and noncommercial scope.

- Offline image candidate matcher verifies exact official configName/market config_id, category, normal/golden modifier and numeric asset ID; rejects duplicates and unknown artwork. CLI reports counts only. No data is fetched or published by the matcher.
