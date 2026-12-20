/**
 * Turns data/items.csv into the site's item data.
 *
 *   npm run import-values              -> writes data/items.generated.ts (safe preview)
 *   npm run import-values -- --replace -> overwrites data/items.ts (use git to undo)
 *
 * CSV header (columns can be in any order, extra columns are ignored):
 *   name,category,rarity,kind,n,g,rb,s,sg,srb,demand,trend,change7d,change30d,
 *   description,obtainedFrom,releasedAt,emoji,imageUrl,tradeable
 *
 * - Values accept shorthand: 450k, 12.5m, 1.2b, 3t, or plain numbers like 1,200,000.
 * - change7d / change30d: write "2.9%" for percent, or a fraction like 0.029.
 * - Only name, category and n are required. rarity and kind are guessed from the category.
 * - Imported rows are marked isSample: false. History is not imported.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CATEGORIES, VARIANT_KEYS } from '../lib/types';
import type { Category, Demand, Item, Rarity, Trend, VariantKey } from '../lib/types';

const ROOT = process.cwd(); // run from the project root (npm run does this)
const CSV_PATH = resolve(ROOT, 'data/items.csv');
const replace = process.argv.includes('--replace');
const OUT_PATH = resolve(ROOT, replace ? 'data/items.ts' : 'data/items.generated.ts');

const RARITIES: Rarity[] = ['basic', 'rare', 'epic', 'legendary', 'mythical', 'exclusive', 'huge', 'titanic', 'gargantuan'];
const DEMANDS: Demand[] = ['low', 'medium', 'high', 'very-high'];
const TRENDS: Trend[] = ['rising', 'stable', 'falling'];
const MULT: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9, t: 1e12 };

function fail(message: string): never {
  console.error(`\nERROR: ${message}\n`);
  process.exit(1);
}

/** Minimal CSV parser: quotes, escaped quotes, commas and newlines inside quotes. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

function parseShorthand(raw: string): number | null {
  const m = /^(\d+(?:\.\d+)?|\.\d+)([kmbt])?$/.exec(raw.trim().toLowerCase().replace(/[,\s_]/g, ''));
  if (!m) return null;
  const n = Math.round(parseFloat(m[1]) * (m[2] ? MULT[m[2]] : 1));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function parseChange(raw: string): number | null {
  const t = raw.trim();
  if (t === '') return 0;
  if (t.endsWith('%')) {
    const n = parseFloat(t.slice(0, -1));
    return Number.isFinite(n) ? Math.round(n * 10) / 1000 : null;
  }
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : null;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

if (!existsSync(CSV_PATH)) fail(`Cannot find ${CSV_PATH}. Create data/items.csv first (see the header in this script).`);

const table = parseCsv(readFileSync(CSV_PATH, 'utf8'));
if (table.length < 2) fail('items.csv needs a header row and at least one item row.');
const header = table[0].map((h) => h.trim());
const col = (row: string[], name: string): string => {
  const idx = header.indexOf(name);
  return idx === -1 ? '' : (row[idx] ?? '').trim();
};
for (const required of ['name', 'category', 'n']) {
  if (!header.includes(required)) fail(`items.csv is missing the "${required}" column.`);
}

const problems: string[] = [];
const items: Item[] = [];
const seen = new Set<string>();
const now = new Date().toISOString();

table.slice(1).forEach((row, i) => {
  const line = i + 2;
  const name = col(row, 'name');
  const bad = (msg: string): void => {
    problems.push(`line ${line} (${name || 'no name'}): ${msg}`);
  };
  if (!name) return bad('missing name');

  const category = col(row, 'category').toLowerCase() as Category;
  if (!CATEGORIES.includes(category)) return bad(`unknown category "${col(row, 'category')}" (use: ${CATEGORIES.join(', ')})`);

  const defaultRarity: Rarity = (['huge', 'titanic', 'gargantuan', 'exclusive'] as string[]).includes(category) ? (category as Rarity) : 'rare';
  const rarity = (col(row, 'rarity').toLowerCase() || defaultRarity) as Rarity;
  if (!RARITIES.includes(rarity)) return bad(`unknown rarity "${col(row, 'rarity')}"`);

  const defaultKind: Item['kind'] = (['huge', 'titanic', 'gargantuan', 'exclusive'] as string[]).includes(category)
    ? 'pet'
    : category === 'currency'
      ? 'currency'
      : 'item';
  const kind = (col(row, 'kind').toLowerCase() || defaultKind) as Item['kind'];
  if (!['pet', 'item', 'currency'].includes(kind)) return bad(`unknown kind "${col(row, 'kind')}"`);

  const values: Partial<Record<VariantKey, number>> = {};
  for (const key of VARIANT_KEYS) {
    const raw = col(row, key);
    if (raw === '') continue;
    const v = parseShorthand(raw);
    if (v === null) return bad(`value "${raw}" in column ${key} is not a number like 1.2b`);
    values[key] = v;
  }
  if (values.n === undefined) return bad('missing Normal value (column n)');

  const demand = (col(row, 'demand').toLowerCase() || 'medium') as Demand;
  if (!DEMANDS.includes(demand)) return bad(`unknown demand "${col(row, 'demand')}" (low, medium, high, very-high)`);
  const trend = (col(row, 'trend').toLowerCase() || 'stable') as Trend;
  if (!TRENDS.includes(trend)) return bad(`unknown trend "${col(row, 'trend')}" (rising, stable, falling)`);

  const c7 = parseChange(col(row, 'change7d'));
  const c30 = parseChange(col(row, 'change30d'));
  if (c7 === null) return bad(`change7d "${col(row, 'change7d')}" is not a number`);
  if (c30 === null) return bad(`change30d "${col(row, 'change30d')}" is not a number`);

  const released = col(row, 'releasedAt');
  if (released && Number.isNaN(new Date(released).getTime())) return bad(`releasedAt "${released}" is not a date (use 2026-12-19)`);

  const slug = slugify(name);
  if (seen.has(slug)) return bad(`duplicate item name (slug "${slug}")`);
  seen.add(slug);

  const tradeableRaw = col(row, 'tradeable').toLowerCase();
  items.push({
    slug,
    name,
    category,
    rarity,
    kind,
    tradeable: tradeableRaw === '' ? true : !['false', 'no', '0', 'n'].includes(tradeableRaw),
    imageUrl: col(row, 'imageUrl') || null,
    emoji: col(row, 'emoji') || null,
    values,
    demand,
    trend,
    change7d: c7,
    change30d: c30,
    description: col(row, 'description') || null,
    obtainedFrom: col(row, 'obtainedFrom') || null,
    releasedAt: released || null,
    updatedAt: now,
    isActive: true,
    isSample: false,
  });
});

if (problems.length > 0) {
  console.error('\nCould not import items.csv:');
  for (const p of problems) console.error(`  - ${p}`);
  fail(`${problems.length} problem(s). Fix the CSV and run again. Nothing was written.`);
}

const exportName = replace ? 'ITEMS' : 'ITEMS_GENERATED';
const banner = replace
  ? '/** Generated from data/items.csv by `npm run import-values -- --replace`. */'
  : '/** Generated from data/items.csv. To use it, set data/items.ts to: export { ITEMS_GENERATED as ITEMS } from \'./items.generated\'; */';
writeFileSync(
  OUT_PATH,
  `import type { Item } from '@/lib/types';\n\n${banner}\nexport const ${exportName}: Item[] = ${JSON.stringify(items, null, 2)};\n`,
);
console.log(`Imported ${items.length} items -> ${OUT_PATH.replace(ROOT + '/', '')}`);
if (!replace) console.log('Preview only. Run with --replace to overwrite data/items.ts.');
