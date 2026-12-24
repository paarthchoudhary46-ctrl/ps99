# Development operations

The December 24 migration schedules the existing noncommercial PS99RAP publisher at minute 12 every fourth UTC hour. The first committed observation of each UTC day is archived at minute 32. A recent import skips a run. There is no history reconstruction. The scheduler uses a fixed URL, no credentials, and database-only functions. Keep extensions and ps99_internal outside the exposed API schemas. Supabase owns the HTTP extension and may retain SQL execution grants even after revocation. Do not expose arbitrary SQL to clients.

Check cron.job_run_details, the latest successful import and pg_database_size(current_database()) regularly. Daily history stops at 300 MiB and imports at 350 MiB. Review history storage before hitting the guards. To pause, use cron.alter_job on the job IDs for ps99-dev-current and ps99-dev-history with active => false. No automatic upgrades.

## Trade board

The calculator encodes only public variant IDs, quantities and gem amounts in links. Link contents can be changed and must never serve as proof. The /trading/ board reads current public catalogue data. Listings expire after 24 hours. A private cleanup job removes listings older than 7 days. Self-reported closes never enter market tables. Signed-in Discord users can see posters' Discord profile IDs. No messages are collected.

Discord sign-in remains disabled until the project owner configures a Discord OAuth application and adds its credentials directly to the Supabase Discord provider. Use https://nxwjzeriavnpcnhzotbz.supabase.co/auth/v1/callback in Discord and allow https://development.ps99-values-4xz.pages.dev/trading/ in Supabase redirect settings. Keep credentials out of Next.js and Git. Test as two consenting accounts before launch. Use the development hostname for login.

Run node --import tsx scripts/test-trade-link.ts and npm run build. The SQL test in scripts/test-board.sql must run in a disposable database or a rolled-back transaction as administrator.
