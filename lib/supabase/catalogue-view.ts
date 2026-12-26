// Bounded browser-side view model. No server credentials, writes, sample fallbacks or provider calls.
import {
  fetchPublicItems, fetchPublicItemVariants, fetchMarketLatest, fetchSourceAttribution,
  groupMarketLatestByVariant,
  type PublicDataResult, type Page, type PageOptions, type ItemFilters,
  type PublicItem, type PublicItemVariant, type PublicMarketLatest, type PublicSourceAttribution,
  type SourceMarketLatest,
} from './public-data';
import { fetchAttributedItemImages, type AttributedItemImage } from './public-metadata';
import { fetchCurrentCommunityValues, groupCommunityValuesByVariant, type PublicCommunityValue } from './public-history';

export const COLLECTIONS = ['Pets','Eggs','Booths','Hoverboards','Enchants','Potions','XPPotions','Charms','Currency','MiscItems','CardItems','Boosts','Boxes','Fruits','Seeds','FishingRods','Lootboxes','Ultimates','Achievements','Buffs','GuildBattles','Mastery','RandomEvents','Ranks','Rarity','Rebirths','SecretRooms','Shovels','Sprinklers','Upgrades','WateringCans','Worlds','ZoneFlags','Zones','Merchants'] as const;
export const PAGE_SIZE = 18;
// Deliberately distinct from RAP. Only a separately approved curated source supplies values.
export const COMMUNITY_SOURCE = 'staff_values';
export type CreditedImage = { preview?: boolean; artworkKey?: string; image: Pick<AttributedItemImage,'source_key'|'image_url'>; credit?: PublicSourceAttribution};
// Keep raw reads exact. Only this feed's zero RAP is excluded from valuations.
export function usableMarket(rows: SourceMarketLatest[]) {
  const zeroRap = rows.some(row => row.source_key === 'ps99rap' && row.rap?.value_text === '0');
  return {
    zeroRap,
    market: rows.map(row => row.source_key === 'ps99rap' && row.rap?.value_text === '0'
      ? { ...row, rap: null } : row),
  };
}
export type VariantView = { zeroRap?: boolean; variant: PublicItemVariant; market: SourceMarketLatest[]; community: PublicCommunityValue[]; image?: CreditedImage };
export type ItemView = { item: PublicItem; variants: VariantView[] };
export type CataloguePage = { items: ItemView[]; nextCursor: number | null; sources: Map<string, PublicSourceAttribution> };

export class CatalogueError extends Error {
  constructor(public kind: string) { super(kind); }
}
export function unwrap<T>(r: PublicDataResult<T>): T {
  if (!r.ok) throw new CatalogueError(r.error.kind);
  return r.data;
}
function chunks<T>(values: readonly T[], n: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < values.length; i += n) result.push(values.slice(i, i + n));
  return result;
}
async function collect<T>(fetcher: (args: PageOptions) => Promise<PublicDataResult<Page<T>>>): Promise<T[]> {
  let after: number | undefined;
  const rows: T[] = [];
  for (let i = 0; i < 10; i++) {
    const page = unwrap(await fetcher({ after, limit: 200 }));
    rows.push(...page.rows);
    if (page.nextCursor === null) return rows;
    if (after !== undefined && page.nextCursor <= after) throw new CatalogueError('malformed_response');
    after = page.nextCursor;
  }
  throw new CatalogueError('too_many_rows');
}

export async function loadCatalogue(filters: ItemFilters = {}): Promise<CataloguePage> {
  const page = unwrap(await fetchPublicItems({ limit: PAGE_SIZE, ...filters }));
  if (page.rows.length === 0) return {items: [], nextCursor: null, sources: new Map()};
  const variants = await collect((p) => fetchPublicItemVariants({...p, itemIds: page.rows.map(i => i.id)}));
  return hydrateCatalogue(page, variants, true);
}

// Private lists store only public variant IDs and quantities. Missing or revoked variants are
// intentionally absent; the caller must show them as unavailable, not substitute sample values.
export async function loadCatalogueByVariantIds(ids: readonly number[], includeImages = false): Promise<CataloguePage> {
  if (ids.length > 500 || ids.some(i=>!Number.isSafeInteger(i)||i<=0)) throw new CatalogueError('invalid_input');
  const variants: PublicItemVariant[] = [];
  for (const batch of chunks([...new Set(ids)],100)) variants.push(...await collect(p=>fetchPublicItemVariants({...p,variantIds:batch})));
  const rows: PublicItem[] = [];
  for (const batch of chunks([...new Set(variants.map(v=>v.item_id))],100)) rows.push(...await collect(p=>fetchPublicItems({...p,ids:batch})));
  return hydrateCatalogue({rows,nextCursor:null},variants,includeImages);
}
async function hydrateCatalogue(page: Page<PublicItem>, variants: PublicItemVariant[], includeImages: boolean): Promise<CataloguePage> {
  const market: PublicMarketLatest[] = [], community: PublicCommunityValue[] = [];
  const artworkVariants = [...variants];
  const images: AttributedItemImage[] = [];
  await Promise.all([ (async()=>{
  // Small batches keep RPC row caps and URL sizes well within bounds. No unbounded market query.
  for (const ids of chunks(variants.map(v => v.id), 40)) {
    const [latest, values] = await Promise.all([
      collect(p => fetchMarketLatest({...p, variantIds: ids})),
      fetchCurrentCommunityValues(ids).then(unwrap),
    ]);
    market.push(...latest); community.push(...values);
  }
  // Approved image migration is present. Missing schema or a failed read withholds
  // images only; the catalogue remains usable. Never load an uncredited third-party picture.
  })(),(async()=>{

  if (includeImages) {
    // Ranked pages only load one variant per item. Fetch sibling IDs for artwork
    // in batches, keeping prices and supply strictly on the selected variant.
    const petIds = new Set(page.rows.filter(i=>i.game_category==='Pets').map(i=>i.id));
    const need = variants.filter(v=>petIds.has(v.item_id) &&
      ['shiny','rainbow','golden','golden-shiny','rainbow-shiny'].includes(v.variant_key) &&
      (!variants.some(s=>s.item_id===v.item_id && s.variant_key==='normal') ||
       (v.variant_key==='golden-shiny' && !variants.some(s=>s.item_id===v.item_id && s.variant_key==='golden'))));
    for (const itemIds of chunks([...new Set(need.map(v=>v.item_id))],40)) {
      try {
        const siblings = await collect(p=>fetchPublicItemVariants({...p,itemIds}));
        artworkVariants.push(...siblings.filter(v=>v.variant_key==='normal'||v.variant_key==='golden'));
      } catch { /* Image preview is optional. */ }
    }
    for (const ids of chunks([...new Set(artworkVariants.map(v=>v.id))],80)) {
      try { images.push(...await collect(p=>fetchAttributedItemImages({...p,variantIds:ids}))); }
      catch { /* fail closed, no fallback external URL */ }
    }
  }
  })() ]);
  const sources = new Map<string, PublicSourceAttribution>();
  const keys = Array.from(new Set([...market, ...community, ...images].map(row => row.source_key)));
  for (const keysBatch of chunks(keys, 100)) {
    const attr = unwrap(await fetchSourceAttribution(keysBatch));
    attr.sources.forEach(source => sources.set(source.source_key, source));
  }
  // If a source was revoked or its required credit cannot be resolved, withhold its observations.
  const groupedMarket = groupMarketLatestByVariant(market.filter(r => sources.has(r.source_key)));
  const groupedCommunity = groupCommunityValuesByVariant(community.filter(r => sources.has(r.source_key)));
  const itemMap = new Map<number, VariantView[]>();
  for (const variant of variants) {
    const list = itemMap.get(variant.item_id) ?? [];
    let image = images.find(i=>i.variant_id===variant.id && sources.has(i.source_key));
    let artworkKey = variant.variant_key;
    if (!image && page.rows.some(i=>i.id===variant.item_id && i.game_category==='Pets') &&
      ['shiny','rainbow','golden','golden-shiny','rainbow-shiny'].includes(variant.variant_key)) {
      // Only share artwork, never an observation, across verified siblings.
      const keys = variant.variant_key==='golden-shiny' ? ['golden','normal'] : ['normal'];
      for (const key of keys) {
        const sibling = artworkVariants.find(v=>v.item_id===variant.item_id && v.variant_key===key);
        if (!sibling) continue;
        image = images.find(i=>i.variant_id===sibling.id && i.source_key==='biggames_artwork' && sources.has(i.source_key));
        if (image) { artworkKey=key; break; }
      }
    }
    const art = page.rows.find(i=>i.id===variant.item_id)?.catalogue_art;
    const custom = art && /^[a-f0-9-]{36}[.](png|jpeg|webp)$/.test(art) && process.env.NEXT_PUBLIC_SUPABASE_URL
      ? {image:{image_url:process.env.NEXT_PUBLIC_SUPABASE_URL+'/storage/v1/object/public/catalogue-art/'+art,source_key:'staff_art'},artworkKey:'normal',preview:variant.variant_key!=='normal'} : null;
    list.push({ variant, ...usableMarket(groupedMarket.get(variant.id) ?? []), community: groupedCommunity.get(variant.id) ?? [],
      ...(custom ? {image:custom} : image ? {image:{image,artworkKey,preview:image.variant_id!==variant.id,credit:sources.get(image.source_key)!}} : {}) });
    itemMap.set(variant.item_id, list);
  }
  return { items: page.rows.map(item => ({item, variants: (itemMap.get(item.id) ?? []).sort((a,b)=>variantOrder(a.variant.variant_key,b.variant.variant_key))})), nextCursor: page.nextCursor, sources: new Map([...sources].filter(([key])=>market.some(r=>r.source_key===key)||community.some(r=>r.source_key===key))) };
}

export function exactValue(value: string | null | undefined): string {
  return value == null ? 'Unavailable' : value.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
const VARIANT_ORDER=['normal','base','golden','rainbow','shiny','golden-shiny','rainbow-shiny'];
export function variantOrder(a:string,b:string):number {
  const ai=VARIANT_ORDER.indexOf(a), bi=VARIANT_ORDER.indexOf(b);
  if(ai>=0||bi>=0)return (ai>=0?ai:VARIANT_ORDER.length)-(bi>=0?bi:VARIANT_ORDER.length);
  const at=/^tier([0-9]+)$/.exec(a),bt=/^tier([0-9]+)$/.exec(b);
  return at&&bt?Number(at[1])-Number(bt[1]):a.localeCompare(b);
}
export function variantLabel(v: PublicItemVariant): string {
  // Base does not imply normal or non-shiny unless reported.
  if (v.variant_key === 'base') return 'Base';
  if (v.variant_key.startsWith('tier')) return 'Tier ' + v.variant_key.slice(4);
  return v.variant_key.split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' ');
}
export function detailHref(slug: string): string { return '/values/item/?slug=' + encodeURIComponent(slug); }
export function variantValue(view: VariantView | undefined, key: string, metric: 'rap' | 'community' | 'exists'): string | null {
  if (!view || !key) return null;
  return metric === 'community' ? view.community.find(v => v.source_key === key)?.value_text ?? null
    : view.market.find(v => v.source_key === key)?.[metric]?.value_text ?? null;
}
export function compareExact(a: string | null, b: string | null, ascending = false): number {
  if (a === null) return b === null ? 0 : 1;
  if (b === null) return -1;
  const x = BigInt(a), y = BigInt(b);
  return x === y ? 0 : (x < y ? -1 : 1) * (ascending ? 1 : -1);
}
export function dataErrorMessage(error: unknown): string {
  if (error instanceof CatalogueError && error.kind === 'client_unavailable') return 'This preview is not connected to the public database yet.';
  if (error instanceof CatalogueError && error.kind === 'invalid_input') return 'Check the search text or item link and try again.';
  if (error instanceof CatalogueError && error.kind === 'too_many_rows') return 'This result is too large to load safely. Try a narrower search.';
  return 'We could not load the published data. Please try again.';
}
