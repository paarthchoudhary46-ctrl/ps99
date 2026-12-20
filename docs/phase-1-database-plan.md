# Phase 1 — PS99 database foundation (proposal)

Status: **Phase 1 complete** (2026-12-20). The hosted development Supabase project has all 11 business tables with RLS enabled and no imported provider rows. All applied SQL is versioned under supabase/migrations. Public reads, bounded RPCs, generated database types and browser adapters for catalogue, market data, attribution, history, community values, images and releases are implemented on development. SDK regression tests use synthetic data in memory only; public live reads have been verified against the empty database. The existing UI remains unchanged and the production deployment is untouched.

Phase 2 is the collector/importer and snapshot pipeline. Source rights must be reviewed and capability approval recorded before storing or redistributing provider data; public endpoints alone do not grant those rights. The rest of this document is the original architectural proposal; deployed migrations and generated types take precedence over any differences in that proposal. Phase 0 connection was proven on the development preview and the temporary test table and route were removed.

## Goal and architecture

Keep Next.js 14 static export, Node 20, Cloudflare Pages, GitHub and the Mumbai Supabase Free project. Supabase PostgreSQL is the source of truth. A small Python importer validates approved API responses, normalizes them, and writes through a server-only credential. A lightweight exporter publishes versioned, compact JSON snapshots to the existing Next.js data layer; optionally use the browser Supabase SDK for bounded public latest-data reads and charts. Visitors never call providers directly. Accounts, private inventories, wishlists and moderated trade listings will use Supabase Auth and RLS in later phases; not now.

GitHub branches: development for changes/previews; part-12-integration for production; main remains the existing default/archive branch. Do not merge, change default branch, or deploy to production without approval.

## Original proposed tables (implemented with refinements; see migrations)

Use identity bigint internal primary keys, foreign keys, unique stable source identifiers, UTC timestamptz, exact nonnegative numeric(20,0) values for whole gems and supply (validate provider precision; do not round silently). Expose numeric values as decimal strings in portable JSON when needed to avoid JS precision loss. Do not use floating point for gems. Distinguish missing from an explicitly reported zero. Never infer variant values.

| Table | Purpose and critical columns | Visibility |
| --- | --- | --- |
| data_sources | source_key unique, display_name, base_url, docs_url, terms_url, attribution, permission status, allowed capabilities (metadata, RAP, supply, history, images, community values), commercial-use status, reviewed_at, last_success_at. No secrets. | Only approved public attribution subset; full registry private |
| items | id, canonical_key unique (official category + stable config ID), slug unique, display_name, game_category, rarity/tier, kind, tradeable nullable, description, release_id nullable, first_seen_at, last_seen_at, is_active | Public approved records |
| item_variants | id, item_id FK, variant_key, pet_type (normal/golden/rainbow where applicable), shiny boolean, tier number where applicable, normalized modifiers object, unique(item_id, variant_key); only observed/official variants | Public approved records |
| source_item_keys | source_id, provider_category, provider_item_key, variant_id FK, match status; unique(source_id, provider_category, provider_item_key); map official configData.id, pt, sh, tn and other verified modifiers without guessing | Private |
| item_images | variant_id FK, asset_id, image_url, source_id, permission status, updated_at; only store approved references, allow no image | Public if approved |
| market_latest | variant_id, source_id, metric (rap or exists), value, provider_observed_at nullable, fetched_at, import_run_id; unique(variant_id, source_id, metric). Keep sources separate and select canonical official RAP/supply via explicit approved source policy | Public approved observations |
| rap_history | variant_id, source_id, observation timestamp, exact gems, fetched_at, import_run_id; unique variant/source/time | Public approved, bounded queries |
| exists_history | same shape for supply counts; only supported categories | Public approved, bounded queries |
| community_values | variant_id, gems, origin source_id, effective_at, approved_at, moderation state, public source reference; append approved changes, never derive from RAP automatically; pending submissions and user identity private | Approved rows only (safe projection) |
| import_runs | source_id, dataset, started_at, finished_at, status, counts, sanitized error summary, checksum/cursor; no raw secrets | Private |
| game_releases | upstream release key unique, title, published_at, source URL, import_run_id | Public approved metadata |

Use a single read view/query for the website with per-metric observed/fetched timestamps, source labels, latest RAP, latest supply, separate approved community value and previous observed RAP when it exists. Use security-invoker views or explicit RLS-safe public projections; never publish an admin/service credential. All public-schema tables must have RLS enabled at creation; revoke automatic grants from public, anon, authenticated then explicitly grant only required SELECT, with no anonymous/user writes. Keep operational tables private. Do not store secrets or user PII in traceable public records. Public client read policy must be verified using effective grants/anonymous requests. No private accounts, auth settings, storage buckets, functions or Realtime yet.

### Identification and data mapping

- Use source IDs, not display names, as identity. Map category + config ID + normalized modifiers to one canonical variant. The current static UI keys n/g/rb/s/sg/srb are presentation aliases only; non-pets may have levels/tiers or other modifiers.
- Keep official categories separate from UI groupings (Huge/Titanic/Gargantuan are classifications, not source collections). Plan searchable slugs and aliases, including name collisions.
- Index item category/active status, case-insensitive name, variant item_id, source mapping, history (variant_id, source_id, observed_at DESC), and latest metric/source. Add trigram search only if measured need and approved.
- Every imported value has provider/source and timestamps. On missing/invalid input, preserve last known good value with a visible stale flag; missing data shows unavailable, not zero. Do not synthesize histories, demand or auction prices.

## Source assessment and permission gates

| Source | Intended use | Gate |
| --- | --- | --- |
| BIG Games official public API [docs](https://github.com/BIG-Games-LLC/ps99-public-api-docs) / [legacy endpoints](https://github.com/BIG-Games-LLC/ps99-public-api-docs/blob/master/legacy/README.md) | /api/collections, /api/collection/{name}, /api/rap, /api/exists; official release feed /v1/releases/latest; image references | Public game-data routes require no auth; documented cache/rate limits. Confirm storage, redistribution, commercial use and asset rights separately before enabling persistent import or public images. |
| PS99RAP [API](https://dev.ps99rap.com/api) / [About](https://dev.ps99rap.com/about) | RAP and Exists histories, variant mapping, market analytics | API is public/read-only and requests attribution; About explicitly requires permission and credit for reusing site data. Keep disabled for ingestion/backfill until permission recorded. |
| Pet Simulator Values, EggValues, LootTiers, PS99DATA, PS99 Trade Hub | Product research only | No scraping, dataset copying or assumed licence. No approved community-value feed established. |
| PS99 Values own moderated CSV/admin values | Independent community valuation | Track author/moderation privately; public approved value + timestamp + source separately. Use only real, reviewed inputs. |
| Auction proof and user submissions | Later verified completed sale records | No source/permission established. Empty state until verified. Asking prices are not completed sales. |

Documentation was checked on 2026-12-20; endpoint response/field validation and licensing verification are required before bulk collection. No bulk downloads or imports in this planning phase. Public endpoints and publishable keys do not grant reuse rights. Do not use any private player-account API or credentials for the catalogue.

## Free-first import and export approach

- First manual, dry-run collector: list collections, fetch a bounded subset, log counts/shape only, canonicalize keys, test duplicate and invalid inputs. No data writes until source permission and import batch approved. Use timeout, retry with exponential backoff, respect 429 and cache; BIG Games documents 100 requests/min/IP and four-hour RAP cache. Start with max 30 requests/min, then measure.
- Catalogue update once daily or when release changes. RAP every four hours at most initially, Exists every four hours initially, subject to actual upstream refresh and quota. Save latest only when valid. Start with one daily history point per variant/metric, at most 30 recent days while measuring size; retain selected daily/weekly aggregates only under a reviewed retention policy. Do not auto-delete historical data until retention approved. No full third-party historical backfill yet.
- Example sizing: 10,000 variants x 30 days x two metrics = 600,000 daily history rows, before indexes and overhead; actual variant counts and relation size must be measured. Supabase Free currently includes 500 MB database, 5 GB uncached egress (plus separate 5 GB cached), and 1 GB file storage; budget alert at 60%, pause imports before 80%, review egress budgets. Avoid storing image binaries initially. No paid plan or service without explicit approval. See [Supabase pricing](https://supabase.com/pricing).
- Use batched transactions and idempotent upserts, reject invalid shape, prevent overlapping runs, log partial failures and retain last good snapshot. Never silently replace real data with sample values. Export reduced latest/daily JSON only; validate against existing TypeScript UI, atomic publish and rollback if validation/build fails. Avoid committing large raw snapshots on every import.
- GitHub repository is public; standard hosted runners currently have free usage [billing docs](https://docs.github.com/en/actions/concepts/billing-and-usage). Scheduled workflows and workflow_dispatch require placement on default branch [events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows) / [manual runs](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow). Current default main contains archives, so do not add schedules or change default branch now. Test manually in development; separately approve an automation-only default-branch entry point (checkout pinned development ref) or another workflow arrangement. Avoid paid runners, restrict Actions permissions and prevent secrets in forks/logs.

## Small implementation batches

1. 1A: source registry migration draft and RLS tests; no provider enabled by default.
2. 1B: items, variants and source mapping; uniqueness and source identity tests.
3. 1C: images, releases, import logs; private ops and approved metadata only.
4. 1D: latest metric and separate RAP/Exists history tables; safe public reads and storage budget checks.
5. 1E: separate community-value history + moderation-safe read projection; no sample values.
6. 1F: database-generated TypeScript types and static adapter contract/validation; keep existing pages working.
7. Phase 2: approved bounded actual catalogue import, RAP/Exists collectors, snapshot exporter; source permission gates, validation and manual runs first.

For each batch, Claude drafts code only. ChatGPT reviews it, tests it and commits verified changes to development; the project owner's later standing approval covers routine development work, with source rights and production/paid-service gates remaining in place. Keep all applied SQL under supabase/migrations with exact version recorded by hosted migration history. No direct DB push, config push, edge deploy, paid service, production change or credentials in prompts.

## First small Claude prompt (1A)

```
Work only on PS99 development. Read docs/phase-1-database-plan.md and the existing supabase/migrations.
Draft ONE new SQL migration for data_sources only (source_key unique, names/URLs, capabilities, permission and commercial-use statuses, attribution and review/import timestamps). Use UTC timestamps, constraints, RLS and explicit least-privilege grants; keep full registry private, no client writes. Seed no provider as approved. Do not include secrets, create other tables, apply SQL, deploy, or change production.
Return the migration and a short checklist verifying default-deny access. Stop after that one migration.
```

Acceptance: migration can run in order after the two Phase 0 migrations; no actual provider approval implied; public client has zero write privileges; no live DB, production, or unrelated files changed.
