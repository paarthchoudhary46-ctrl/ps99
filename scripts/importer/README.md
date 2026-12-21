# PS99 importer (Phase 2A + 2B)

Status: 72 offline unit tests pass, plus a synthetic SQL integration check in disposable PostgreSQL 17.5 (PGlite) using all 15 real migrations. No hosted database was used. Dry-run is the default everywhere. No source is approved for persistent imports yet, so the writer refuses every real write until an administrator records approval and capabilities in `data_sources`.

Run offline tests from the repository root (standard library only, no network, no database):

```sh
python -m unittest scripts.importer.test_catalogue scripts.importer.test_market scripts.importer.test_writer -v
```

Validate an authorized local response or synthetic fixture:

```sh
python -m scripts.importer.catalogue --collection Pets --from-file fixture.json --json
```

Explicit single-item diagnostics use the documented configName filter with --live --config-name. No full live collection fetch, persistent data import, or public redistribution is enabled. The CLI emits counts and classified errors, not provider records. Rate limiting is per sequential process, not a shared multi-worker quota.

## Source permission review

- Official BIG Games legacy docs: https://github.com/BIG-Games-LLC/ps99-public-api-docs/blob/master/legacy/README.md
- Official DB terms: https://db.biggames.io/legal/terms
- Checked 2026-12-20. The public endpoints and caching guidance support documented API access; explicit authorization for bulk storage and public redistribution, including images and future commercial use, has not been established. Keep the registry unapproved until reviewed permission is recorded. Contact: support@biggames.io.
- The API's [TERMS.md](https://github.com/BIG-Games-LLC/ps99-public-api-docs/blob/master/TERMS.md) also states non-commercial/personal use only and requires attribution. Resolve this with the provider before approving a source.

## Mapping contract

Collection name is game_category; the actual provider category is preserved as kind. Item canonical_key and unresolved catalogue-only provider_item_key are namespaced collection:configName. No variants are invented from base catalogue entries.

### market.py (RAP / Exists normalizer)

- RAP and Exists are separate metrics, normalized in separate calls, never merged or used to fill each other.
- Values are exact integers; 0 is a real value; missing, negative, fractional, boolean, float or text values are rejected, never defaulted.
- Documented market categories are only `Pet -> Pets` and `XPPotion -> XPPotions` (the docs' own examples). Other categories are rejected until verified and added.
- Documented modifiers are only `pt` (1 golden, 2 rainbow, Pets), `sh` (shiny, Pets) and `tn` (tier number, non-Pets). Any other `configData` key, or a modifier on a category it is not documented for, is rejected.
- Matching is by exact `<collection>:<configData.id>` against catalogue canonical keys. No display-name or fuzzy matching. Zero matches is `unknown_item`; several is `ambiguous_item`. Duplicate rows for one variant reject every copy.
- For Pets, omitted `pt` or `sh` leaves the corresponding metadata unknown. Explicit modifiers determine the variant; no missing attribute is guessed.
- Variant keys: `base`, `golden`, `rainbow`, `shiny`, `golden-shiny`, `rainbow-shiny`, `tier<N>`. Market provider keys use a separate `market:` namespace plus a canonical JSON array of the exact canonical key and modifiers (e.g. `market:["Pets:Cat",{"pt":1,"sh":true}]`).

### writer.py (transactional writer)

- Takes an injected, open DB-API connection (autocommit off, `%(name)s` parameters, tuple rows). It never reads credentials or opens connections.
- Privileges: the deployed migrations grant `service_role` SELECT only on the written tables. Grants and RLS are unchanged; supply a connection whose role the administrator has provisioned for importer writes. With a read-only role every write fails and rolls back.
- `dry_run=True` is the default and only runs the read-only source gate. The gate needs `approved` status plus capabilities: `metadata` (catalogue), `metadata`+`rap`, `metadata`+`supply`, and `history` when history is requested. It is rechecked under a source-row lock both when claiming the run and in the write transaction. A failed initial gate writes nothing.
- One running import per source and dataset (the partial unique index). A crashed run stays `running` until an administrator marks it abandoned.
- All data writes and the run's successful status commit together; any rejected record rolls back all data writes, then the run is marked `failed`. The rejection-ratio limit can stop invalid input earlier; it never permits partial commits. Older fetches never overwrite newer rows, same-fetch conflicting values are rejected, and other-source, slug, variant and mapping conflicts are rejected. Empty results are refused.
- New items, variants, history and market rows stay unpublished. A successful update to an already published latest metric preserves publication and refreshes its publication timestamp; failed updates leave the previous published value intact.
- Optional history writes one collected-snapshot point per variant, metric and UTC day.
- The SQL passed a disposable PostgreSQL 17.5 integration check with synthetic records: catalogue and market inserts, exact 20-digit values, separate zero/supply, history, public read restrictions, refresh, rollback, stale observations and permission revocation. The native psycopg connection and hosted environment have not been tested. The optional requirements file is for a future trusted runner; unit tests need no driver.

Do not match market rows to unresolved catalogue mappings by display name. No credentials or provider data belong in this public repository.

## Offline bundle runner

`python -m scripts.importer.bundle /path/to/reviewed-snapshot.json` validates a saved JSON
manifest without connecting to the network or database. The manifest must have version 1,
source_key "biggames", collections keyed by documented collection name, and optional
"rap" and "exists" keys. Each batch holds a timezone-aware fetched_at and a "data" array
from the matching documented payload; market batches may additionally specify
provider_observed_at when actually supplied. Timestamp and value validation rejects
guesses; the report contains counts, not records. See test_bundle.py for synthetic examples.

Only after written provider permission, approved registry capabilities, a verified
administrator-only least-privilege import role, and explicit authorization for the database
write: run the same command with `--apply --project-ref PROJECT_REF` and optionally
`--history`. Configure PS99_IMPORT_DATABASE_URL in the trusted administrator runtime,
never in the browser, source control, or chat. Use the project's direct/session pooler
connection with TLS certificate verification. The native driver connection must be
verified before the first real run. Each dataset is transactional; earlier successful
datasets can remain staged if a later dataset fails. New rows stay unpublished; existing
published latest values may refresh under the writer's publication and approval checks.
There is no automatically scheduled live fetch or publication. Do not add external source
records, images, paid infrastructure, or secrets until the permissions and setup are reviewed.

Run all offline importer tests: `python -m unittest scripts.importer.test_catalogue scripts.importer.test_market scripts.importer.test_writer scripts.importer.test_bundle -v`.
