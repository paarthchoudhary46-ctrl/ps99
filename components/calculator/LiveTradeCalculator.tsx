'use client';
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeftRight, Plus, RefreshCw, Trash2, Gem, Search, FlaskConical } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Credit, FetchTime, VariantPicker, DataNotice, inputClass } from '@/components/catalogue/Shared';
import { loadCatalogue, loadCatalogueByVariantIds, dataErrorMessage, variantLabel, variantValue, type CataloguePage, type ItemView, type VariantView } from '@/lib/supabase/catalogue-view';
import { type PublicSourceAttribution } from '@/lib/supabase/public-data';
import { MAX_QUANTITY, MAX_TRADE_LINES, formatGems, isWholeGemAmount, totalTrade, tradeDifference } from '@/lib/supabase/trade-math';

type Side = 'give' | 'receive';
type Line = {item: ItemView; variantId: number; qty: number};
type Trade = {give: Line[]; receive: Line[]};
type Tabs = {give: string; receive: string};
const EMPTY: Trade = {give:[],receive:[]};
function selectedVariant(line: Line): VariantView | undefined {return line.item.variants.find(v=>v.variant.id===line.variantId);}

export function LiveTradeCalculator() {
  const params=useSearchParams();
  const startSlug=params.get('slug')??'';
  const startVariant=params.get('variant')??'';
  const [term,setTerm]=useState('');
  const [page,setPage]=useState<CataloguePage|null>(null);
  const [searchError,setSearchError]=useState<string|null>(null);
  const [searching,setSearching]=useState(false);
  const [refreshing,setRefreshing]=useState(false);
  const [trade,setTrade]=useState<Trade>(EMPTY);
  const [gems,setGems]=useState<Tabs>({give:'0',receive:'0'});
  const [metric,setMetric]=useState<'rap'|'community'>('rap');
  const [source,setSource]=useState('');
  const [sources,setSources]=useState<Map<string,PublicSourceAttribution>>(new Map());
  const [selected,setSelected]=useState<Record<number,number>>({});
  const [notice,setNotice]=useState('');
  const [cursor,setCursor]=useState<number|null>(null);
  const [activeSearch,setActiveSearch]=useState('');
  const [searchRequest,setSearchRequest]=useState(0);
  const [searchAfter,setSearchAfter]=useState(0);

  useEffect(()=>{
    if (!startSlug) return;
    let alive=true;
    setSearching(true);
    loadCatalogue({slug:startSlug,limit:1}).then(p=>{
      if(!alive)return;
      setPage(p);setCursor(null);setSources(p.sources);
      const i=p.items[0]; const variant=startVariant?i?.variants.find(v=>String(v.variant.id)===startVariant):i?.variants[0];
      if(i&&variant) {setTrade(current=>current.give.some(x=>x.variantId===variant.variant.id)?current:{...current,give:[...current.give,{item:i,variantId:variant.variant.id,qty:1}].slice(0,MAX_TRADE_LINES)});setNotice('Item added from the published catalogue.');}
      else setNotice('The linked item or variant is not published.');
    }).catch(e=>{if(alive)setSearchError(dataErrorMessage(e));}).finally(()=>{if(alive)setSearching(false);});
    return ()=>{alive=false;};
  },[startSlug,startVariant]);

  useEffect(()=>{
    if(!searchRequest)return;
    let alive=true;
    setSearching(true);setSearchError(null);setPage(null);
    loadCatalogue({...(activeSearch?{search:activeSearch}:{}),after:searchAfter,limit:12}).then(p=>{
      if(!alive)return;
      setPage(p);setCursor(p.nextCursor);setSelected({});
      setSources(prev=>new Map([...prev,...p.sources]));
    }).catch(e=>{if(alive)setSearchError(dataErrorMessage(e));}).finally(()=>{if(alive)setSearching(false);});
    return ()=>{alive=false;};
  },[activeSearch,searchRequest,searchAfter]);

  function searchItems(e:FormEvent) {e.preventDefault();setActiveSearch(term.trim());setSearchAfter(0);setSearchRequest(x=>x+1);}
  // Only sources on the picked trade or the current search page are relevant.
  const used=new Set([...trade.give,...trade.receive,...(page?.items??[]).flatMap(item=>item.variants.map(v=>({item,variantId:v.variant.id,qty:1})))].flatMap(l=>{
    const v=selectedVariant(l);return [...(v?.market??[]).map(r=>r.source_key),...(v?.community??[]).map(r=>r.source_key)];
  }));
  const options=[...sources.values()].filter(s=>used.has(s.source_key));
  const sourceKey=options.some(s=>s.source_key===source)?source:options[0]?.source_key??'';
  const sourceObj=sources.get(sourceKey);

  function add(item:ItemView, variantId:number, side:Side) {
    const v=item.variants.find(v=>v.variant.id===variantId);
    if(!v)return;
    setTrade(current=>{
      const lines=current[side], existing=lines.find(l=>l.variantId===variantId);
      return {...current,[side]:existing?lines.map(l=>l.variantId===variantId?{...l,qty:Math.min(MAX_QUANTITY,l.qty+1)}:l):[...lines,{item,variantId,qty:1}].slice(0,MAX_TRADE_LINES)};
    });
    setNotice(`Added ${item.item.display_name} (${variantLabel(v.variant)}) to ${side==='give'?'your offer':'their offer'}.`);
  }
  function qty(side:Side,id:number,value:number) {
    if(!Number.isSafeInteger(value)||value<1||value>MAX_QUANTITY)return;
    setTrade(t=>({...t,[side]:t[side].map(l=>l.variantId===id?{...l,qty:value}:l)}));
  }
  async function refreshPrices() {
    if(refreshing||searching)return;
    setRefreshing(true);setNotice('');
    const ids=Array.from(new Set([...trade.give,...trade.receive].map(l=>l.variantId)));
    let refreshed:CataloguePage|null=null;
    try {refreshed=await loadCatalogueByVariantIds(ids);}catch{/* unavailable on failure */}
    const items=new Map((refreshed?.items??[]).map(i=>[i.item.id,i]));
    const update=(lines:Line[])=>lines.map(l=>({...l,item:items.get(l.item.item.id)??{...l.item,variants:l.item.variants.map(v=>({...v,market:[],community:[]}))}}));
    setTrade(t=>({give:update(t.give),receive:update(t.receive)}));
    setSources(refreshed?.sources??new Map());setPage(null);setCursor(null);
    setNotice(refreshed?'Published observations refreshed. Unpublished items have no usable value.':'Prices could not be refreshed; unavailable observations are excluded from totals.');
    setRefreshing(false);
  }
  const totals=(side:Side)=>totalTrade(trade[side].map(l=>({unit:variantValue(selectedVariant(l),sourceKey,metric),quantity:l.qty})),gems[side]);
  const give=totals('give'),receive=totals('receive'),diff=tradeDifference(give,receive);

  function renderSide(side:Side) {
    const total=side==='give'?give:receive;
    return <section className="rounded-2xl border border-border bg-surface p-5">
      <h2 className="text-lg font-bold">{side==='give'?'You give':'You receive'}</h2>
      <p className="mt-2 break-all font-display text-3xl font-bold tabular-nums">{formatGems(total.value)}</p>
      {total.missing>0?<p className="mt-1 text-sm text-warning">{total.missing} item line(s) lack a published value. Known subtotal: {formatGems(total.known)}</p>:<p className="text-xs text-muted">Gems · {metric==='rap'?'RAP':'Community value'}</p>}
      <label className="mt-5 block text-xs text-muted">Additional gems<input className={inputClass+' mt-1'} inputMode="numeric" value={gems[side]} onChange={e=>{const value=e.target.value||'0';if(isWholeGemAmount(value))setGems(s=>({...s,[side]:value}));}} maxLength={20} disabled={refreshing}/></label>
      {!trade[side].length?<div className="mt-5 rounded-xl border border-dashed border-border p-5 text-sm text-muted">Search published items to add them here.</div>:<ul className="mt-5 divide-y divide-border">{trade[side].map(l=>{
        const v=selectedVariant(l), unit=variantValue(v,sourceKey,metric);
        const obs=metric==='community'?v?.community.find(r=>r.source_key===sourceKey)?.effective_at:v?.market.find(r=>r.source_key===sourceKey)?.rap?.fetched_at;
        return <li key={l.variantId} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-[120px] flex-1"><p className="font-medium">{l.item.item.display_name}</p><p className="text-xs text-muted">{v?variantLabel(v.variant):'Variant unavailable'} · {unit===null?'Unavailable':formatGems(BigInt(unit))+' each'}</p>{obs&&<FetchTime label={metric==='community'?'Effective':'Fetched'} time={obs}/>}</div>
        <label className="text-xs text-muted">Qty<input className={inputClass+' mt-1 w-24'} type="number" min={1} max={MAX_QUANTITY} value={l.qty} onChange={e=>qty(side,l.variantId,Number(e.target.value))} disabled={refreshing}/></label><Button size="sm" variant="ghost" aria-label={'Remove '+l.item.item.display_name} disabled={refreshing} onClick={()=>setTrade(t=>({...t,[side]:t[side].filter(x=>x.variantId!==l.variantId)}))}><Trash2 size={17}/></Button></li>;
      })}</ul>}
    </section>;
  }
  const active=trade.give.length+trade.receive.length>0;
  return <div className="space-y-5">
    <div className="flex flex-wrap justify-between gap-3 rounded-xl border border-border bg-surface p-4"><span className="text-sm text-muted">Prices come from one selected approved source and metric. Missing prices never become zero.</span><Link href="/calculator/demo/" className="inline-flex items-center gap-1 text-sm font-medium text-accent"><FlaskConical size={16}/>Demo calculator</Link></div>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm text-muted">Compare using<select className={inputClass+' mt-1'} value={metric} onChange={e=>setMetric(e.target.value as 'rap'|'community')}><option value="rap">RAP</option><option value="community">Community value</option></select></label>
      <label className="text-sm text-muted">Price source<select className={inputClass+' mt-1'} value={sourceKey} disabled={!options.length} onChange={e=>setSource(e.target.value)}>{!options.length&&<option value="">No published source</option>}{options.map(s=><option key={s.source_key} value={s.source_key}>{s.display_name}</option>)}</select></label>
    </div>
    {sourceObj&&<Credit source={sourceObj}/>}
    <div className="grid gap-4 lg:grid-cols-2">{renderSide('give')}{renderSide('receive')}</div>
    <div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={refreshing} onClick={()=>{setTrade(t=>({give:t.receive,receive:t.give}));setGems(g=>({give:g.receive,receive:g.give}));}}><ArrowLeftRight size={15}/>Swap</Button><Button variant="secondary" disabled={!active||refreshing||searching} loading={refreshing} onClick={refreshPrices}><RefreshCw size={15}/>Refresh prices</Button><Button variant="ghost" disabled={refreshing} onClick={()=>{setTrade(EMPTY);setGems({give:'0',receive:'0'});setNotice('Trade cleared.');}}><Trash2 size={15}/>Clear</Button></div>
    <div className="rounded-2xl border border-border bg-surface p-5"><p className="text-sm text-muted">Difference (receive − give)</p><p className={`mt-1 break-all text-2xl font-bold tabular-nums ${diff!==null&&diff>0n?'text-success':diff!==null&&diff<0n?'text-danger':''}`}>{diff===null?'Unavailable':formatGems(diff)}</p><p className="mt-1 text-xs text-muted">{diff===null?'Every selected item needs a value from the same source and metric before comparing offers.':'Arithmetic comparison only. RAP and community value do not guarantee that a trade is fair.'}</p></div>
    <section className="rounded-2xl border border-border bg-surface p-5">
      <h2 className="mb-4 text-lg font-bold">Find published items</h2>
      <form onSubmit={searchItems} className="flex items-center gap-2"><label className="min-w-0 flex-1"><span className="sr-only">Search pet or item name</span><input className={inputClass} placeholder="Search pet or item name…" value={term} maxLength={80} onChange={e=>setTerm(e.target.value)} disabled={refreshing}/></label><Button type="submit" loading={searching} disabled={refreshing}><Search size={16}/>Search</Button></form>
      {searchError&&<div className="mt-4"><DataNotice title="Search unavailable" text={searchError} error/></div>}
      {page&&page.items.length===0&&<p className="mt-4 text-sm text-muted">No matching published items. Approved data must be imported first.</p>}
      {page&&page.items.length>0&&<ul className="mt-4 divide-y divide-border">{page.items.map(item=>{
        const view=item.variants.find(v=>v.variant.id===selected[item.item.id])??item.variants[0];
        return <li key={item.item.id} className="flex flex-wrap items-center gap-3 py-3"><Gem className="text-accent" size={22}/><div className="min-w-[130px] flex-1"><p className="font-medium">{item.item.display_name}</p><VariantPicker item={item} selected={view} onChange={id=>setSelected(p=>({...p,[item.item.id]:id}))}/></div><Button size="sm" variant="secondary" disabled={!view||refreshing||trade.give.length>=MAX_TRADE_LINES} onClick={()=>view&&add(item,view.variant.id,'give')}><Plus size={15}/>Give</Button><Button size="sm" variant="secondary" disabled={!view||refreshing||trade.receive.length>=MAX_TRADE_LINES} onClick={()=>view&&add(item,view.variant.id,'receive')}><Plus size={15}/>Receive</Button></li>;
      })}</ul>}
      {cursor!==null&&<Button className="mt-3" variant="secondary" disabled={searching||refreshing} onClick={()=>{setSearchAfter(cursor);setSearchRequest(x=>x+1);}}>Next items</Button>}
      <p aria-live="polite" className="mt-3 text-sm text-muted">{notice}</p>
    </section>
  </div>;
}
