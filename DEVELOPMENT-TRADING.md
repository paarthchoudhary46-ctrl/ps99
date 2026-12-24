# Development operations

The December 24 migration schedules the existing noncommercial PS99RAP publisher at minute 12 every fourth UTC hour. The first committed observation of each UTC day is archived at minute 32. A recent import skips a run. There is no history reconstruction. The scheduler uses a fixed URL, no credentials, and database-only functions. Keep extensions and ps99_internal outside the exposed API schemas. Supabase owns the HTTP extension and may retain SQL execution grants even after revocation. Do not expose arbitrary SQL to clients.

Check cron.job_run_details, the latest successful import and pg_database_size(current_database()) regularly. Daily history stops at 300 MiB and imports at 350 MiB. Review history storage before hitting the guards. To pause, use cron.alter_job on the job IDs for ps99-dev-current and ps99-dev-history with active => false. No automatic upgrades.

## Trade board

The calculator encodes only public variant IDs, quantities and gem amounts in links. Link contents can be changed and must never serve as proof. The /trading/ board reads current public catalogue data. Listings expire after 24 hours. A private cleanup job removes listings older than 7 days. Self-reported closes never enter market tables. Signed-in Discord users can see posters' Discord profile IDs. No messages are collected.

Discord sign-in is enabled on the development project. The provider credentials stay in Supabase. Use https://nxwjzeriavnpcnhzotbz.supabase.co/auth/v1/callback in Discord and allow https://development.ps99-values-4xz.pages.dev/trading/ in Supabase redirect settings. Keep credentials out of Next.js and Git. Test as two consenting accounts before launch. Use the development hostname for login.

Run node --import tsx scripts/test-trade-link.ts and npm run build. The SQL test in scripts/test-board.sql must run in a disposable database or a rolled-back transaction as administrator.

## Trade ads

Use /trading/?create=1 for the dedicated builder. The ad codec reserves a zero request for open offers, which do not have a calculator comparison. Discord sign-in returns to the intended ad, inbox or builder via a short-lived same-tab return path. Old calculator links open the builder. New listings default to a pseudonym derived from a short account ID prefix. Names are not proof of identity. Optional preferences are stored as a bracketed prefix on the note.

Counteroffers reverse the original ad into the sender's perspective. Both sides must be filled. One reply per sender per ad, 20 per sender per rolling day, 40 per ad. The sender and owner see replies in Counteroffers while the ad is active. Interested and declined are owner actions. A sender may withdraw pending or interested replies. Interest is not a sale. Closing or expiring the ad removes its replies from view. Parent cleanup cascades. No Discord messages or channel posts are sent.

Run scripts/test-replies.sql and scripts/test-trade-ads.sql in a rollback transaction. Verify with two consenting Discord accounts before production.

## Unread counteroffers
Signed-in traders see a count across active pages. The board checks once a minute while visible and on tab return. Refresh the inbox to load new offers. Use Mark as read for an individual update. Owners receive pending and withdrawn events, senders receive interested and declined events. Each transition has one recipient and cannot repeat. A stale acknowledgement cannot clear a new state. Existing active events begin unread. No Discord messages are sent. Run scripts/test-replies.sql in a disposable transaction.

## Trader profiles and safety
Names and avatars default off. The owner can preview and opt into each independently. Only signed-in Discord members can see opted-in details on active ads and eligible replies. Profile fields come from Discord identities. Avatars are restricted to the matching Discord CDN path. Names are display labels, not verified identities.

Each party can leave one permanent positive or negative rating per counterpart while a reply is interested and active. Counts are interaction feedback only. Reports store category, reporter, target, ad or reply reference and time privately in ps99_internal.trader_reports for administrator review. No automatic penalties or external messages. Maximum 20 reports per rolling day. Original ad and reply contents follow normal cleanup. Blocks (up to 500) hide both sides while signed in and prevent new replies and status changes. Unblock via profile settings. Public browsing and external Discord are unaffected.
Run scripts/test-trader-social.sql and scripts/test-replies.sql separately in rolled-back transactions. Verify visibility, contact and feedback on two consenting Discord accounts before launch.

## Staff console (supersedes inline review)
Use /admin/ for staff and /admin/?personal=1 for ticket evidence and appeals. The sole pre-verified Discord reviewer becomes owner. Server checks gate every operation. Only the owner can appoint admins or transfer ownership. Staff actions are audited. User activity tracks visible sessions on a two-minute heartbeat with a five-minute active window. Counts of ads cover retained records.
Reports are filed from ad and inbox menus. Add the description, up to three private JPEG/PNG/WebP images of up to 2 MiB each, and optional YouTube or Medal links in My tickets. Remove identifying information before uploading. Evidence stays private to the reporter and eligible staff. Establish retention and storage monitoring before a public launch. Suspensions close ads and withdraw replies. Lifting a penalty does not restore old ads.
Private Discord webhook: store the staff-only URL as ps99_staff_webhook in Supabase Vault. Never paste it into chat or source. Enable in Settings only after confirming the destination. A five-minute cron sends ticket numbers and a panel link for recent open reports, without evidence or contact data. Delivery is disabled initially.
Staff values are manually authored, stored independently of RAP, and published as historical estimates. Add only real items and authorized original estimates. Manually added items receive no invented images or market prices. The giveaways section publishes announcements with closing times. No automatic drawing.
Test scripts/test-staff-console.sql only as a full rolled-back transaction. It includes a temporary role transfer and synthetic data. Never run excerpts. The old review functions are no longer granted to clients.
