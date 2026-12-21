# PS99 importer (Phase 2A)

Status: tested, dry-run only. No source is approved for persistent imports yet.

Run offline tests from the repository root:

```sh
python -m unittest scripts.importer.test_catalogue -v
````

Validate an authorized local response or synthetic fixture:

```sh
python -m scripts.importer.catalogue --collection Pets --from-file fixture.json --json
````

Explicit single-item diagnostics use the documented configName filter with --live --config-name. No full live collection fetch, persistent data import, or public redistribution is enabled. The CLI emits counts and classified errors, not provider records. Rate limiting is per sequential process, not a shared multi-worker quota.

## Source permission review

- Official BIG Games legacy docs: https://github.com/BIG-Games-LLC/ps99-public-api-docs/blob/master/legacy/README.md
- Official DB terms: https://db.biggames.io/legal/terms
- Checked 2026-12-20. The public endpoints and caching guidance support documented API access; explicit authorization for bulk storage and public redistribution, including images and future commercial use, has not been established. Keep the registry unapproved until reviewed permission is recorded. Contact: support@biggames.io.

## Mapping contract

Collection name is game_category; the actual provider category is preserved as kind. Item canonical_key and unresolved catalogue-only provider_item_key are namespaced collection:configName. Do not match market rows to these unresolved mappings by display name. A future market normalizer must explicitly map documented market categories to collections and use verified pt/sh/tn and any other documented modifiers. No variants are invented from base catalogue entries.

Future writers must validate actual migrations, enforce source capabilities, use transactional server-only credentials, preserve last good observations and refuse unapproved sources. No credentials or provider data belong in this public repository.
