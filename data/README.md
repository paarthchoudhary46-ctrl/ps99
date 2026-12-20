# How to edit the site's content

All content lives in plain files in this folder. There is no database and no admin panel.
Edit a file, save, and the site updates (on Cloudflare it redeploys after you commit to GitHub).

| File | What it holds |
| --- | --- |
| `items.ts` | Items and their values (the Values page, calculator and tools) |
| `codes.ts` | Game codes |
| `videos.ts` | YouTube videos |
| `updates.ts` | Official / community update posts |
| `guides.ts` | Guides |

After any change, run `npm run validate-data`. It lists mistakes in plain words
(wrong spelling of a category, a duplicate name, a bad date, and so on).

## Sample data and the yellow banner

Everything that ships with the site is placeholder content marked `isSample: true`.
The yellow "Sample data" banner shows while **any** entry in **any** file is still a sample.
When you replace an entry with a real one, set `isSample: false` on it. When nothing is a sample
anymore, the banner disappears by itself.

## Change a value

Open `items.ts`, find the item (search for its name), and edit the numbers in `values`:

```ts
values: { n: 120000000, g: 289000000 },   // n = Normal, g = Golden ...
```

Values are **whole gems with no commas or letters** (1.2 billion = `1200000000`).
Variant letters: `n` Normal, `g` Golden, `rb` Rainbow, `s` Shiny, `sg` Shiny Golden, `srb` Shiny Rainbow.
Only include variants that exist. Then update:

- `change7d` and `change30d`: fractions. `0.05` means +5%, `-0.03` means -3%.
- `trend`: `"rising"`, `"stable"` or `"falling"`.
- `demand`: `"low"`, `"medium"`, `"high"` or `"very-high"`.
- `updatedAt`: when you changed it, like `"2026-12-19T10:00:00Z"`.

## Add a new item

Copy an existing entry, paste it at the end of the list, and change every field.
The `slug` is the web address (`/values/<slug>/`): lowercase, dashes, unique.
Categories: `huge`, `titanic`, `gargantuan`, `exclusive`, `egg`, `booth`, `hoverboard`, `card`, `item`, `currency`.
Rarities: `basic`, `rare`, `epic`, `legendary`, `mythical`, `exclusive`, `huge`, `titanic`, `gargantuan`.
To hide an item without deleting it, set `isActive: false`.

**Pictures:** leave `imageUrl: null` to show the emoji tile, or put an image URL (or a file path like
`"/images/huge-cat.png"` after adding the file to the `public/images` folder).

**Price history (optional):** the chart on the item page uses `history`. Add one point per day,
oldest first: `{ date: "2026-12-19", value: 120000000 }`. Without history the chart shows "No history yet".

## Import lots of values from a spreadsheet (CSV)

1. Make `data/items.csv` with this first row (column order does not matter):
   `name,category,rarity,kind,n,g,rb,s,sg,srb,demand,trend,change7d,change30d,description,obtainedFrom,releasedAt,emoji,imageUrl,tradeable`
2. Only `name`, `category` and `n` are required. Values can be short: `450k`, `12.5m`, `1.2b`, `3t`.
   Changes can be `2.9%` or `0.029`.
3. Preview: `npm run import-values` writes `data/items.generated.ts` so you can look first.
4. Use it for real: `npm run import-values -- --replace` overwrites `data/items.ts`
   (your old file stays safe in git history). Imported rows are real data, not samples.
   Price history is not imported.

## Add a code

Add a line to `codes.ts`:

```ts
{ code: 'REALCODE', reward: '5 diamonds', status: 'active', addedAt: '2026-12-19T09:00:00Z', expiresAt: null, lastCheckedAt: '2026-12-19T09:00:00Z', isSample: false },
```

`status` is `'active'`, `'expired'` or `'unknown'`. Update `lastCheckedAt` whenever you re-check codes.
Never keep made-up codes: delete the `SAMPLE-CODE-*` lines once you have real ones.

## Add a video

Add a line to `videos.ts`. Copy the 11-character id from the YouTube link
(`youtube.com/watch?v=`**`dQw4w9WgXcQ`**). `category` is `values`, `guide`, `news`, `highlights` or `tutorial`.
`featured: true` puts it at the top. Set `isSample: false`.

## Add an update post

Add an entry to `updates.ts`. Use `source: 'official'` for the game's own announcements and paste the link of the
original post in `sourceUrl`. Use `source: 'community'` for your own commentary. `body` is Markdown
(`## Heading`, `- list`, `**bold**`, tables, links).

## Add a guide

Add an entry to `guides.ts`. `readMinutes` is a whole number. `body` is Markdown.
Guides appear newest first by `publishedAt`.

## Checklist before going live

1. Replace or delete every `isSample: true` entry (items, codes, videos, updates, guides).
2. Run `npm run validate-data`.
3. Run `npm run build` to make sure the site builds, then commit and push.
