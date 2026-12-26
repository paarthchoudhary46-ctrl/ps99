import { getSupabaseClient } from './client';
import { CatalogueError, loadCatalogueByVariantIds, type ItemView, type CataloguePage } from './catalogue-view';
export const SORTS = ['rap-desc','rap-asc','exists-desc','exists-asc','name','value-desc','value-asc','demand-desc','demand-asc','updated'] as const;
export const VARIANTS = ['','all','normal','golden','rainbow','shiny','golden-shiny','rainbow-shiny'] as const;
export type RankSort = typeof SORTS[number];
export type RankFilters = { search?:string; category?:string; kind?:string; variant?:string; sort?:RankSort; offset?:number; limit?:number };
export type RankedPage = CataloguePage & { total:number };
export const RANKED_PAGE_SIZE=48;
export async function loadRankedCatalogue(filters:RankFilters={}):Promise<RankedPage>{
  const client=getSupabaseClient();
  if(!client) throw new CatalogueError('client_unavailable');
  const { search='',category='',kind='',variant='',sort='rap-desc',offset=0,limit=RANKED_PAGE_SIZE }=filters;
  if(search.length>80||category.length>100||kind.length>100||!VARIANTS.includes(variant as typeof VARIANTS[number])||!SORTS.includes(sort)||!Number.isSafeInteger(offset)||offset<0||offset>30000||!Number.isSafeInteger(limit)||limit<1||limit>60)throw new CatalogueError('invalid_input');
  const {data,error}=await client.rpc(/^(value-|demand-|updated)/.test(sort)?'rank_value_catalogue':'rank_public_catalogue',{p_search:search,p_category:category,p_kind:kind,p_variant:variant,p_sort:sort,p_offset:offset,p_limit:limit});
  if(error)throw new CatalogueError('request_failed');
  if(!Array.isArray(data)||data.length>limit)throw new CatalogueError('malformed_response');
  if(!data.length)return {items:[],sources:new Map(),total:0,nextCursor:null};
  const total=data[0].total_count;
  if(!Number.isSafeInteger(total)||total<1||data.some(r=>!Number.isSafeInteger(r.variant_id)||r.variant_id<1||r.total_count!==total)||new Set(data.map(r=>r.variant_id)).size!==data.length)throw new CatalogueError('malformed_response');
  const page=await loadCatalogueByVariantIds(data.map(r=>r.variant_id),true);
  const byVariant=new Map<number,ItemView>();
  page.items.forEach(i=>i.variants.forEach(v=>byVariant.set(v.variant.id,{item:i.item,variants:[v]})));
  return {...page,total,items:data.map(r=>byVariant.get(r.variant_id)).filter((i):i is ItemView=>!!i),nextCursor:offset+limit<total?offset+limit:null};
}
export const MARKET_SOURCE='ps99rap';
