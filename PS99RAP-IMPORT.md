# First genuine PS99RAP data import (development only)

2026-12-21: the project owner reported having asked the PS99RAP operator and stated
they were comfortable using the API. The source registry records this representation,
not an invented written license. The API documentation requests credit:
https://dev.ps99rap.com/api. The site's permission statement is https://ps99rap.com/about.
Scope is noncommercial development item metadata, current RAP and pet supply only;
do not import artwork, unrelated user data, full historical backfills or other providers'
data using this approval. Re-review before commercial use or broadening capabilities.

The documented /api/items endpoint returned 18,520 records. The source-scoped
publisher verified exact provider IDs and explicit variant modifiers; it grouped only
matching base IDs, categories and compatible config IDs. Two orphan variants were
withheld. 4,611 catalogue items and 18,518 variants were published with 16,112 RAP
and 17,375 pet supply observations. Reported zero remains zero; missing metrics
remain unavailable. Non-pet supply is intentionally omitted because the provider's
About page describes supply tracking as pet-only. All image URLs in this response
were empty, so no artwork was imported. No community values or price history were
fabricated. Provider observation time was not reported by this endpoint; the site
labels actual fetch time. Data is not live-streaming.

## Manual refresh

Run `python -m scripts.importer.ps99rap_snapshot --live --output-dir /private/path/new-snapshot`
from a trusted administrator machine. A saved authorized response can instead be
validated/prepared with `--from-file FILE --fetched-at ACTUAL_ISO_TIMESTAMP`.
The command fetches the public read-only endpoint once, checks bytes/count, rejects
duplicate keys, drops unneeded fields and prepares <=32 private SQL parts plus a
finish statement. Never commit the snapshot, SQL staging payload or secrets.

The administrator runs each generated part once on the designated development
project and then finish.sql. The private RLS-protected staging table validates the
manifest, assembles the complete snapshot, and calls the restricted transactional
publisher. The importer rechecks source permission, validates exact numeric values,
fails on identity collisions and stale or conflicting observations, blocks unusually
small snapshots and pauses above 350 MiB. All successful catalogue and market run
records are committed with the published data; staging parts are removed after
success. On failure inspect status and resolve the cause; the snapshot remains
private for a retry. Do not run overlapping imports. All public access remains
read-only; application clients do not get importer execution rights.

## Automation and authentication

The optional pg_net/pg_cron scheduler was **not enabled**: hosted security review
blocked the new networking and scheduling capability. The proposed SQL lives in
supabase/drafts/schedule_ps99rap_snapshot.sql, outside active migrations. It needs
a separate explicit approval and review before activation; do not bypass the block.
The manual import succeeds independently and is not an automatic refresh.

Account tables and owner-only policies are deployed, but hosted auth settings
require dashboard administrator access. The connected Supabase tools do not expose
auth config; the separate dashboard required sign-in. config.toml records the
intended exact development redirects and email-confirmation/password settings; it
has NOT been pushed. Keep public signup disabled until confirmation and recovery
delivery are actually tested. Supabase's built-in SMTP is testing-only and sends
to preauthorized team addresses, so configure an approved free compatible email
service or OAuth provider before opening public registration.

## Tests

Run the existing offline tests and
`node scripts/test-ps99rap-import.mjs /absolute/path/to/pglite/dist/index.js -`
from repo root using a temporary @electric-sql/pglite@0.3.14 installation. The
fixture covers large exact values, zero/missing, stale jobs, source revocation,
raw table and writer permissions, stable variants, and staged snapshot completeness.
The actual provider payload was separately tested in a disposable PostgreSQL-compatible
database and then imported to the development project; no provider payload is committed.

## 2026-12-21 12:25 UTC refresh
The documented market endpoint responded successfully. The complete private snapshot
was staged, validated and published, and temporary parts were removed. The latest
fetch timestamp is 2026-12-21T12:25:35Z. The official RAP endpoint was read for a
comparison only: 15,161 comparable pet/egg records agreed, 54 differed and 89
were unmatched. The provider itself reports hourly collection, but we expose the
actual fetch time, not an unverified origin timestamp. Automatic scheduling remains
disabled. Same-day collection did not create a duplicate daily archive; latest
observations can still be compared against today's first collected points.
