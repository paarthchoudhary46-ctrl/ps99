# PS99 Values

[Public site](https://petsimulator99values.com/) · [Values](https://petsimulator99values.com/values/) · [Trading](https://petsimulator99values.com/trading/) · [Calculator](https://petsimulator99values.com/calculator/)

Next.js exports the site to `out/`. Cloudflare Pages builds `part-12-integration` for production. Keep new work on `development` and test using the unique deployment URL in Cloudflare. The two stable pages.dev addresses are retired in favor of the public domain. Production and previews share a Supabase project, so database changes affect both.

## Local development

Use Node.js 20 or newer. Run `npm ci`, copy `.env.example` to `.env.local`, and configure the site URL, Supabase URL and **publishable** key. Never place service credentials in the client. Run `npm run dev` for the web app. Pages Functions require Cloudflare's runtime.

## Verification

- Run `npm run build` and `node scripts/check-export.mjs` to verify the exported routes and sitemap.
- Run `node --import tsx scripts/test-trade-math.ts` and the other TypeScript tests under `scripts/`.
- Test Discord login on the account and trading pages using an authorized account. Each allowed origin needs both exact return paths with trailing slashes. Do not allow arbitrary preview domains.
- Verify current RAP and the most recent complete reference import separately in Admin. A successful Pages build only confirms the frontend deployment.

## Data and maintenance

Current catalogue, market history, trading and private account records live in Supabase. Keep migration history, ingestion scripts and attribution checks. The scripts under `scripts/importer/` have synthetic offline tests. Avoid replaying SQL against a live project. The reference collector and its recovery jobs run independently of the frontend.

Use Git history for earlier versions instead of committing ZIP copies. Before a release, record the previous production commit and check the preview. Roll back a frontend release from Pages deployments if necessary.
