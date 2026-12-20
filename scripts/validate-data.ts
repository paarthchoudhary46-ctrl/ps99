/**
 * Checks every file in /data for mistakes.
 * Run with:  npm run validate-data
 * Exits with a non-zero code when it finds a problem, so it can also guard deploys.
 */
import { CODES } from '../data/codes';
import { GUIDES } from '../data/guides';
import { ITEMS } from '../data/items';
import { UPDATES } from '../data/updates';
import { VIDEOS } from '../data/videos';
import { CATEGORIES, VARIANT_KEYS } from '../lib/types';

const RARITIES = ['basic', 'rare', 'epic', 'legendary', 'mythical', 'exclusive', 'huge', 'titanic', 'gargantuan'];
const KINDS = ['pet', 'item', 'currency'];
const DEMANDS = ['low', 'medium', 'high', 'very-high'];
const TRENDS = ['rising', 'stable', 'falling'];
const CODE_STATUS = ['active', 'expired', 'unknown'];
const VIDEO_CATEGORIES = ['values', 'guide', 'news', 'highlights', 'tutorial'];
const SOURCES = ['official', 'community'];

const errors: string[] = [];
const warnings: string[] = [];

function err(where: string, message: string): void {
  errors.push(`${where}: ${message}`);
}

function isIso(value: unknown): boolean {
  return typeof value === 'string' && value.length >= 10 && !Number.isNaN(new Date(value).getTime());
}

function checkUnique(label: string, values: string[]): void {
  const seen = new Set<string>();
  for (const v of values) {
    if (seen.has(v)) err(label, `duplicate "${v}"`);
    seen.add(v);
  }
}

function checkSlug(where: string, slug: string): void {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) err(where, `slug "${slug}" must be lowercase letters, numbers and dashes`);
}

// ---------- items ----------
checkUnique('items.slug', ITEMS.map((i) => i.slug));
for (const item of ITEMS) {
  const where = `item "${item.name || item.slug}"`;
  checkSlug(where, item.slug);
  if (!item.name) err(where, 'missing name');
  if (!(CATEGORIES as string[]).includes(item.category)) err(where, `unknown category "${item.category}"`);
  if (!RARITIES.includes(item.rarity)) err(where, `unknown rarity "${item.rarity}"`);
  if (!KINDS.includes(item.kind)) err(where, `unknown kind "${item.kind}"`);
  if (!DEMANDS.includes(item.demand)) err(where, `unknown demand "${item.demand}"`);
  if (!TRENDS.includes(item.trend)) err(where, `unknown trend "${item.trend}"`);
  if (typeof item.tradeable !== 'boolean') err(where, 'tradeable must be true or false');

  const keys = Object.keys(item.values);
  if (keys.length === 0) err(where, 'needs at least one value');
  for (const key of keys) {
    if (!(VARIANT_KEYS as string[]).includes(key)) {
      err(where, `unknown variant key "${key}" (use n, g, rb, s, sg, srb)`);
      continue;
    }
    const v = item.values[key as keyof typeof item.values];
    if (typeof v !== 'number' || !Number.isInteger(v) || v <= 0) err(where, `value "${key}" must be a positive whole number`);
  }
  if (item.values.n === undefined && keys.length > 0) warnings.push(`${where}: has no Normal (n) value`);

  for (const field of ['change7d', 'change30d'] as const) {
    const v = item[field];
    if (typeof v !== 'number' || !Number.isFinite(v)) err(where, `${field} must be a number`);
    else if (Math.abs(v) > 5) err(where, `${field} is ${v}; it must be a fraction (0.05 = +5%), not a percent`);
  }
  if (!isIso(item.updatedAt)) err(where, `updatedAt "${item.updatedAt}" is not a valid date`);
  if (item.releasedAt !== null && !isIso(item.releasedAt)) err(where, `releasedAt "${item.releasedAt}" is not a valid date`);
  if (item.imageUrl !== null && !/^(https?:\/\/|\/)/.test(item.imageUrl)) err(where, 'imageUrl must start with http(s):// or /');
  if (!item.emoji && !item.imageUrl) warnings.push(`${where}: no emoji or imageUrl (a letter tile will be used)`);

  if (item.history) {
    for (const [variant, points] of Object.entries(item.history)) {
      if (!points) continue;
      if (!(VARIANT_KEYS as string[]).includes(variant)) err(where, `history has unknown variant "${variant}"`);
      let previous = '';
      for (const p of points) {
        if (!isIso(p.date)) err(where, `history ${variant}: bad date "${p.date}"`);
        if (typeof p.value !== 'number' || p.value <= 0) err(where, `history ${variant}: value on ${p.date} must be positive`);
        if (previous && p.date < previous) err(where, `history ${variant}: dates must be oldest first (${p.date} after ${previous})`);
        previous = p.date;
      }
    }
  }
}

// ---------- codes ----------
checkUnique('codes.code', CODES.map((c) => c.code));
for (const c of CODES) {
  const where = `code "${c.code}"`;
  if (!c.code.trim()) err(where, 'empty code');
  if (!CODE_STATUS.includes(c.status)) err(where, `unknown status "${c.status}"`);
  if (!isIso(c.addedAt)) err(where, 'addedAt is not a valid date');
  if (c.expiresAt !== null && !isIso(c.expiresAt)) err(where, 'expiresAt is not a valid date');
  if (!isIso(c.lastCheckedAt)) err(where, 'lastCheckedAt is not a valid date');
}

// ---------- videos ----------
checkUnique('videos.id', VIDEOS.map((v) => v.id));
for (const v of VIDEOS) {
  const where = `video "${v.id}"`;
  if (!VIDEO_CATEGORIES.includes(v.category)) err(where, `unknown category "${v.category}"`);
  if (!isIso(v.publishedAt)) err(where, 'publishedAt is not a valid date');
  if (!v.isSample && !/^[A-Za-z0-9_-]{11}$/.test(v.youtubeId)) err(where, `youtubeId "${v.youtubeId}" does not look like a real 11-character YouTube id`);
}

// ---------- updates ----------
checkUnique('updates.slug', UPDATES.map((u) => u.slug));
for (const u of UPDATES) {
  const where = `update "${u.slug}"`;
  checkSlug(where, u.slug);
  if (!SOURCES.includes(u.source)) err(where, `unknown source "${u.source}"`);
  if (!isIso(u.publishedAt)) err(where, 'publishedAt is not a valid date');
  if (!Array.isArray(u.tags)) err(where, 'tags must be a list');
  if (u.sourceUrl !== null && !/^https?:\/\//.test(u.sourceUrl)) err(where, 'sourceUrl must start with http:// or https://');
  if (u.source === 'official' && u.sourceUrl === null && !u.isSample) warnings.push(`${where}: official post without a sourceUrl`);
  if (!u.body.trim()) err(where, 'empty body');
}

// ---------- guides ----------
checkUnique('guides.slug', GUIDES.map((g) => g.slug));
for (const g of GUIDES) {
  const where = `guide "${g.slug}"`;
  checkSlug(where, g.slug);
  if (!isIso(g.publishedAt)) err(where, 'publishedAt is not a valid date');
  if (!Number.isInteger(g.readMinutes) || g.readMinutes <= 0) err(where, 'readMinutes must be a positive whole number');
  if (!g.body.trim()) err(where, 'empty body');
}

// ---------- report ----------
const sampleCount =
  ITEMS.filter((i) => i.isSample).length +
  CODES.filter((c) => c.isSample).length +
  VIDEOS.filter((v) => v.isSample).length +
  UPDATES.filter((u) => u.isSample).length +
  GUIDES.filter((g) => g.isSample).length;

console.log(
  `Checked ${ITEMS.length} items, ${CODES.length} codes, ${VIDEOS.length} videos, ${UPDATES.length} updates, ${GUIDES.length} guides.`,
);
if (sampleCount > 0) console.log(`Note: ${sampleCount} entries are still marked isSample: true (the "Sample data" banner stays on until they are replaced).`);
for (const w of warnings) console.warn(`WARNING  ${w}`);
if (errors.length > 0) {
  for (const e of errors) console.error(`ERROR    ${e}`);
  console.error(`\n${errors.length} problem(s) found. Fix them and run again.`);
  process.exit(1);
}
console.log('All data looks good.');
