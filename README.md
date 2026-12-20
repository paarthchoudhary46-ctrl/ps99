# PS99 Values

A fast, original values website for Pet Simulator 99. It is an **unofficial fan site**: not affiliated with, endorsed by, or connected to Roblox or BIG Games.

The site is currently a static export hosted for free on Cloudflare Pages. The development branch has a Supabase browser client foundation; authentication, the live catalogue, inventories and trading are not implemented yet. Current catalogue content still lives in the `data/` folder.

> **Sample data:** everything that ships with the site is placeholder content marked `isSample: true`. While any sample entry exists, a "Sample data" banner shows on every page. Replace it with real data before you launch (see [Remove the sample data](#remove-the-sample-data)).

## Features

| Page | Address | What it does |
| --- | --- | --- |
| Home | `/` | Search, top items, biggest movers, codes, videos and updates at a glance |
| Values | `/values` | Search, filter by category and rarity, sort, grid or table view |
| Item detail | `/values/<slug>` | All variants, price history chart, demand, trend, related items, share |
| Trade Calculator | `/calculator` | Add items to both sides and see a fair / win / lose verdict |
| Codes | `/codes` | Active and expired codes with one-click copy |
| Guides | `/guides`, `/guides/<slug>` | Markdown guides with a table of contents |
| YouTube | `/youtube` | Featured and filterable videos (the player loads only when you press play) |
| Updates | `/updates`, `/updates/<slug>` | Official and community game update posts |
| Tools | `/tools` | Value converter, trade split helper, item compare, odds calculator, gem calculator |

Also included: command palette (press `Ctrl+K` or `Cmd+K`), sitemap, robots.txt, web manifest, social preview image, custom 404 page, and loading and error states.

## Tech

Next.js 14 (App Router, static export), TypeScript (strict), Tailwind CSS 3.4. Node 20.

## Setup

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # creates the static site in the out/ folder
npm run lint       # ESLint
npm run validate-data   # checks everything in data/ for mistakes
```

`npm run start` serves the built `out/` folder locally (it uses `npx serve`, which downloads on first use). Run `npm run build` first.

Copy `.env.example` to `.env.local` if you want to set your site address while developing:

```
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

The build downloads the Inter and Sora fonts from Google Fonts once and then hosts them itself, so the **build machine needs internet access** (Cloudflare's does). Visitors never contact Google.

## Supabase development setup

The hosted project is `ps99-values` (Mumbai). The static site uses the public browser SDK; no private key belongs in the frontend or repository.

- Copy `.env.example` to `.env.local` and replace the publishable-key placeholder with the project's publishable key from the Supabase dashboard.
- For Cloudflare Pages, configure these two `NEXT_PUBLIC_SUPABASE_...` environment variables for Preview builds only while developing. Next.js embeds public variables at build time.
- Phase 0 verified the deployed development site could read a Supabase record. The temporary test table and page have been removed; both create and cleanup migrations remain in history.
- The proposed next steps are documented in [Phase 1 database architecture](docs/phase-1-database-plan.md). No catalogue tables or data imports are approved yet.
- `supabase/config.toml` was generated for local CLI use. Do not push its defaults to the hosted project. Store approved database migrations under `supabase/migrations/`.
- Never commit service-role keys, database passwords, or private API keys. Future tables must use Row Level Security and explicit grants.

The production branch remains separate from development. Do not merge or deploy development to production until the owner approves.

## Edit the content

Everything is in `data/`. Edit a file, save, and run `npm run validate-data`. **Read [`data/README.md`](data/README.md)**: it explains, in plain words, how to change a value, add an item, add a code, a video, an update post or a guide.

## Import values from a spreadsheet (CSV)

1. Save your spreadsheet as `data/items.csv`. First row (column order does not matter, only `name`, `category` and `n` are required):

   ```
   name,category,rarity,kind,n,g,rb,s,sg,srb,demand,trend,change7d,change30d,description,obtainedFrom,releasedAt,emoji,imageUrl,tradeable
   ```

   Values can be short (`450k`, `12.5m`, `1.2b`, `3t`). Changes can be `2.9%` or `0.029`.

2. Preview: `npm run import-values` writes `data/items.generated.ts` so you can look first.
3. Use it: `npm run import-values -- --replace` overwrites `data/items.ts` (your old version is safe in git history).
4. Run `npm run validate-data`, then `npm run build`.

Imported rows are marked `isSample: false`. Price history is not imported.

## Remove the sample data

The banner stays until **no entry in any data file** has `isSample: true`.

1. **Items:** import your CSV with `--replace` (above), or edit `data/items.ts` and set `isSample: false` on each real item. Delete the placeholder items you do not want.
2. **Codes** (`data/codes.ts`): delete the `SAMPLE-CODE-*` lines and add real codes with `isSample: false`. Never keep made-up codes.
3. **Videos, updates, guides** (`data/videos.ts`, `data/updates.ts`, `data/guides.ts`): replace or delete every sample entry, and set `isSample: false` on real ones.
4. Run `npm run validate-data`. It reports how many samples are left.
5. Build and deploy. When the last sample is gone, the banner disappears on its own.

An empty list is fine: each page shows a friendly empty state.

## Deploy to Cloudflare Pages (step by step)

You need a free Cloudflare account and this project in a GitHub repository (the repository root must be the project itself: the folder with `package.json` in it).

1. **Push the code to GitHub.** Make sure `package.json`, `app/`, `data/`, `public/` and `package-lock.json` are at the top level of the repository.
2. In the Cloudflare dashboard open **Workers & Pages**, then **Create application**, then the **Pages** tab, then **Connect to Git**.
3. Authorize GitHub if asked, pick your repository and press **Begin setup**.
4. Fill in the build settings:

   | Setting | Value |
   | --- | --- |
   | Production branch | `part-12-integration` (existing project; do not change) |
   | Framework preset | **Next.js (Static HTML Export)**, or **None** if you do not see it |
   | Build command | `npm run build` |
   | Build output directory | `out` |
   | Root directory | leave empty (`/`) |

5. Open **Environment variables (advanced)** and add these for both Production and Preview:

   | Name | Value |
   | --- | --- |
   | `NODE_VERSION` | `20` |
   | `NEXT_PUBLIC_SITE_URL` | your final address, for example `https://ps99values.com` (no slash at the end). Until you have a domain, use `https://<project-name>.pages.dev` |

6. Press **Save and Deploy**. The first build takes a few minutes. When it finishes, your site is live at `https://<project-name>.pages.dev`.
7. **Custom domain:** open the project, then **Custom domains**, then **Set up a custom domain**, and enter your domain. If the domain is already on Cloudflare, the DNS record is added for you. Otherwise add a `CNAME` record pointing to `<project-name>.pages.dev` at your DNS provider. HTTPS is enabled automatically.
8. **Important:** `NEXT_PUBLIC_SITE_URL` is baked in at build time. After your custom domain works, make sure the variable holds that exact address and press **Retry deployment** (or push a commit). It is used for the sitemap, canonical links and the social preview image. If it is left as `localhost`, search engines get the wrong addresses.

From then on, every `git push` to your production branch redeploys the site automatically, and other branches get preview links.

### Notes

- `public/_headers` is copied into the site and sets cache and security headers (including a Content Security Policy). If you add pictures from another website, they already work (`img-src` allows `https:`). If you add other third-party scripts or embeds, extend the policy in that file.
- Put your own images in `public/images/` and refer to them as `/images/name.png` in `data/items.ts`.
- `/design` is an internal style showcase. It is hidden from search engines and the sitemap. Delete the `app/design` folder if you do not want it public.
- Unknown addresses show the custom 404 page automatically.
- Check the deployed site with: `https://your-domain/sitemap.xml` and `https://your-domain/robots.txt`.

## Project layout

```
app/          pages (one folder per route) plus sitemap, robots, manifest, icons
components/   ui/ (buttons, cards...), layout/ (navbar, footer, command palette), one folder per feature
data/         all content (items, codes, videos, updates, guides) and data/README.md
lib/          types, formatting helpers, data access (lib/data.ts), SEO helpers
scripts/      validate-data and the CSV importer
public/       static files copied as they are (_headers, your images)
```

## Disclaimer

PS99 Values is an unofficial fan site. It is not affiliated with, endorsed by, or connected to Roblox Corporation or BIG Games. Pet Simulator 99 and related names belong to their owners. Values are community estimates, not guarantees.
