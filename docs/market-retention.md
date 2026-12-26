# Market history retention

Only RAP, supply and estimated daily values are eligible. Keep the current UTC day and 30 previous full days. The oldest expired UTC day takes priority over backing up yesterday. Each run handles at most 20,000 observations per metric. Larger days drain in multiple batches. A missed job or storage outage leaves rows in PostgreSQL. No changes to account, login, moderator, ticket, trade, inventory, current market, or source-import data.

The Edge Function requires JWT verification and checks a second internal capability via a service-only database function. Deploy with verification enabled. Schedule only after configuring the project anonymous JWT in Vault as market_archive_public_anon. Rotate the Vault copy when the project anonymous JWT rotates. Never place credentials in source. Run the worker from an authorized SQL session with SELECT ps99_internal.run_market_archive('rap') or use supply or value.

Objects in the private market-history-private bucket are gzip-compressed UTF-8 NDJSON. Each name is metric/UTC-day/SHA256.ndjson.gz. The digest covers exact uncompressed bytes, with LF separators and no final LF. The worker reads the file back and compares bytes. PostgreSQL recomputes the digest over deleted rows in the same transaction and rolls back on mismatch. The private archive_log records verification and pruning. Multiple versions of a day may exist if late data arrives. Restore only the pruned batches to avoid duplicates. Use a private staging database, verify the digest and record count, parse each line with PostgreSQL JSON functions to avoid rounding integers, omit generated value_text and preserve original IDs with OVERRIDING SYSTEM VALUE. Validate source and run references before merging.

Watch cron.job_run_details, ps99_internal.archive_log, Storage quota and pg_database_size(current_database()). The snapshot guards pause at 300 MiB and some imports pause at 340–350 MiB. Retention bounds age, not bytes. At present volume, review capacity before 250 MiB. PostgreSQL vacuum reuses deleted space without necessarily reducing file size. No automatic file expiry or paid upgrade.

Run deno check --no-config supabase/functions/market-archive/index.ts and deno test --no-config --allow-env scripts/test-market-archive.mjs.

The scheduled runs start daily at 01:02 UTC for RAP, 01:05 UTC for supply and 01:08 UTC for value. If a job misses a day, check the oldest outstanding date and rerun manually to clear any backlog. One normal run handles one day per metric.
