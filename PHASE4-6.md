# Development: data pipeline, calculator and private account foundation

The production branch must remain unchanged. The development preview is the only target.

## Implementation

- Offline snapshot-bundle validator and explicit administrator-only staging command; no provider fetch or scheduled job.
- Main calculator uses published catalogue values only. Exact BigInt arithmetic, quantities, additional gems, single source and metric, explicit price refresh, unavailable prices never treated as zero. The old demo path now redirects to the real calculator.
- Optional attributed item images require approved image sources and the image attribution migration. Development now loads only attributed, RLS-visible images; the obsolete build flag was removed. Official direct thumbnail links are restricted to personal/noncommercial use.
- Private account page /account/ includes sign-in, sign-up, password reset, display name, manual inventory and wishlist, and inventory estimates using exact current published values. The build flag NEXT_PUBLIC_PS99_ACCOUNTS_ENABLED remains false until database and auth verification. No Roblox account connection, public listing, messaging or trade execution.
- The two applied migrations add the image source-key foreign key and owner-only account tables. They do not grant importer write privileges, approve data sources, change current auth configuration, or publish data. They were tested locally and applied to the designated development project on 2026-12-21. Hosted RLS and grants were verified.
- The first genuine PS99RAP snapshot is now published on the development database. See PS99RAP-IMPORT.md for scope, counts, refresh limitations and verification.

## Tests (no remote changes)

Run `npx tsc --noEmit`, `npm run build`,
`node --import tsx scripts/test-public-data.ts`,
`node --import tsx scripts/test-public-history-metadata.ts`,
`node --import tsx scripts/test-trade-math.ts`,
`node --import tsx scripts/test-account-data.ts`,
and `python -m unittest scripts.importer.test_catalogue scripts.importer.test_market scripts.importer.test_writer scripts.importer.test_bundle -v`.

The disposable PostgreSQL test uses PGlite with an auth.uid test stub; install the
tested @electric-sql/pglite@0.3.14 package in a temporary folder, and from the repository root pass the
package's dist/index.js path to `node scripts/test-account-schema.mjs /absolute/path/to/dist/index.js`.
The test loads all migrations, inserts synthetic local fixture records, checks anonymous
and cross-account access denial, image source integrity, unpublished-variant denial,
quantity/collection size constraints and deletion cascade, then discards the database.
It does not exercise Supabase's actual Auth email delivery or hosted RLS.

## Release gates

1. Obtain explicit provider permissions for public display, caching/storage, scheduled access,
   redistribution and artwork (as applicable). BIG Games API terms are at
   https://github.com/BIG-Games-LLC/ps99-public-api-docs/blob/master/TERMS.md;
   PS99RAP terms and attribution/permission statement are at https://ps99rap.com/about.
   Confirm the exact source capabilities before registry approval. No data has been imported.
2. The two migrations are applied to the designated development Supabase project; RLS and public access are verified. Image access is gated by per-row and source approval; the account feature flag remains disabled.
3. Review Auth configuration: confirmation, password requirements, rate limits, exact
   development redirect URL and email delivery. Avoid public sign-up until emails work;
   Supabase default email delivery has restrictions. No secret keys in client code.
4. Test with two separately controlled test accounts; check owner-only data and recovery,
   then enable only the development build flag. Account deletion and abuse handling
   require an explicit secure process prior to public launch.
5. The source-scoped admin publisher and bounded staging workflow have been exercised with a real snapshot. Automated refresh remains blocked pending separate explicit approval for networking/scheduling extensions; the draft is not in active migrations.
6. Real-data QA, then account sharing/trade listings and visual redesign. Do not merge
   to production without separate release approval.
