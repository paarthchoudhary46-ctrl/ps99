'use client';
import Link from 'next/link';
import {parseOffer,encodeOffer} from '@/lib/trade-link';
import {buttonVariants} from '@/components/ui/Button';
import {Diamond} from '@/components/ui/GameArt';
import { useEffect, useState, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowLeftRight, Plus, RefreshCw, Trash2, X, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ItemArt, compactValue, VariantPicker, DataNotice, inputClass } from '@/components/catalogue/Shared';
import { loadCatalogue, loadCatalogueByVariantIds, COMMUNITY_SOURCE, dataErrorMessage, variantLabel, variantValue, type CataloguePage, type ItemView, type VariantView } from '@/lib/supabase/catalogue-view';
import { MAX_QUANTITY, MAX_TRADE_LINES, formatGems, isWholeGemAmount, totalTrade, tradeDifference } from '@/lib/supabase/trade-math';

type Side = 'give' | 'receive';
type Line = {item: ItemView; variantId: number; qty: number};
type Trade = {give: Line[]; receive: Line[]};
type Tabs = {give: string; receive: string};
const EMPTY: Trade = {give:[],receive:[]};
function selectedVariant(line: Line): VariantView | undefined {return line.item.variants.find(v=>v.variant.id===line.variantId);}

export function LiveTradeCalculator() {
  const params=useSearchParams();
  const code=params.get('offer');
  useEffect(()=>{
    if(code===null)return;
    const sides=parseOffer(code);
    if(!sides){setNotice('Invalid trade link.');return;}
    let live=true;
    setLinked(true);
    loadCatalogueByVariantIds(sides.flatMap(s=>s.items.map(i=>i.id)),true).then(page=>{
      if(!live)return;
      const lines=(n:number)=>sides[n].items.map(({id,qty})=>{
        const item=page.items.find(i=>i.variants.some(v=>v.variant.id===id));
        if(!item)throw new Error('Unavailable');
        return {item,variantId:id,qty};
      });
      setTrade({give:lines(0),receive:lines(1)});
      setGems({give:sides[0].gems,receive:sides[1].gems});
      setNotice('Showing the poster’s side first. Swap to see your side.');
    }).catch(()=>{if(live)setNotice('Could not load the entire offer. Check the link or try again.');})
      .finally(()=>{if(live)setLinked(false);});
    return ()=>{live=false;};
  },[code]);
  const startSlug=params.get('slug')??'';
  const startVariant=params.get('variant')??'';
  const [term,setTerm]=useState('');
  const [page,setPage]=useState<CataloguePage|null>(null);
  const [searchError,setSearchError]=useState<string|null>(null);
  const [searching,setSearching]=useState(false);
  const [refreshing,setRefreshing]=useState(false);
  const [trade,setTrade]=useState<Trade>(EMPTY);
  const [gems,setGems]=useState<Tabs>({give:'',receive:''});
  const [metric,setMetric]=useState<'rap'|'community'>('rap');
  const [selected,setSelected]=useState<Record<number,number>>({});
  const [notice,setNotice]=useState('');
  const [cursor,setCursor]=useState<number|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const [side,setSide]=useState<Side>('give');
  const [category,setCategory]=useState('');
  const [history,setHistory]=useState<number[]>([]);
  const [linked,setLinked]=useState(false);
  function openPicker(target:Side){
    setSide(target);setHistory([]);setSearchAfter(0);setPage(null);setCursor(null);
    setNotice('');setSearchRequest(x=>x+1);dialog.current?.showModal();
  }
  function resetPage(){setHistory([]);setCursor(null);setPage(null);setSearchAfter(0);}

  const [searchRequest,setSearchRequest]=useState(0);
  const [searchAfter,setSearchAfter]=useState(0);

  useEffect(()=>{
    if (!startSlug || code!==null) return;
    let alive=true;
    setLinked(true);
    loadCatalogue({slug:startSlug,limit:1}).then(p=>{
      if(!alive)return;

      const i=p.items[0]; const variant=startVariant?i?.variants.find(v=>String(v.variant.id)===startVariant):i?.variants[0];
      if(i&&variant) {setTrade(current=>current.give.some(x=>x.variantId===variant.variant.id)?current:{...current,give:[...current.give,{item:i,variantId:variant.variant.id,qty:1}].slice(0,MAX_TRADE_LINES)});setNotice('Item added from the published catalogue.');}
      else setNotice('The linked item or variant is not published.');
    }).catch(e=>{if(alive)setNotice(dataErrorMessage(e));}).finally(()=>{if(alive)setLinked(false);});
    return ()=>{alive=false;};
  },[startSlug,startVariant,code]);

  useEffect(()=>{
    if(!searchRequest)return;
    let alive=true;
    setSearching(true);setSearchError(null);setPage(null);
    const timer=setTimeout(()=>loadCatalogue({search:term.trim()||undefined,category:category||undefined,after:searchAfter,limit:12}).then(p=>{
      if(!alive)return;
      setPage(p);setCursor(p.nextCursor);setSelected({});
    }).catch(e=>{if(alive)setSearchError(dataErrorMessage(e));}).finally(()=>{if(alive)setSearching(false);}),220);
    return ()=>{alive=false;clearTimeout(timer);};
  },[term,category,searchRequest,searchAfter]);

  const sourceKey=metric==='community'?COMMUNITY_SOURCE:'ps99rap';

  function add(item:ItemView, variantId:number, side:Side) {
    const v=item.variants.find(v=>v.variant.id===variantId);
    if(!v)return;
    dialog.current?.close();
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
    try {refreshed=await loadCatalogueByVariantIds(ids,true);}catch{setRefreshing(false);setNotice('Refresh failed. Showing previous prices.');return;}
    const items=new Map((refreshed?.items??[]).map(i=>[i.item.id,i]));
    const update=(lines:Line[])=>lines.map(l=>({...l,item:items.get(l.item.item.id)??{...l.item,variants:l.item.variants.map(v=>({...v,market:[],community:[]}))}}));
    setTrade(t=>({give:update(t.give),receive:update(t.receive)}));
    setPage(null);setCursor(null);
    setNotice('Prices refreshed.');
    setRefreshing(false);
  }
  const totals=(side:Side)=>totalTrade(trade[side].map(l=>({unit:variantValue(selectedVariant(l),sourceKey,metric)==='0'?null:variantValue(selectedVariant(l),sourceKey,metric),quantity:l.qty})),gems[side]||'0');
  const give=totals('give'),receive=totals('receive'),diff=tradeDifference(give,receive);

  const pack=(k:Side)=>({gems:gems[k],items:trade[k].map(l=>({id:l.variantId,qty:l.qty}))});
  const draft=encodeOffer(pack('give'),pack('receive'));
  const active=trade.give.length+trade.receive.length>0;
  const busy=refreshing||linked;
  const amount=give.known+receive.known;
  const balance=amount?Number(give.known*10000n/amount)/100:50;
  const hasCommunity=[...trade.give,...trade.receive].some(l=>selectedVariant(l)?.community.some(c=>c.source_key===COMMUNITY_SOURCE));
  function offer(key:Side){
    const mine=key==='give', total=mine?give:receive, lines=trade[key];
    const title=mine?'You give':'You receive';
    return <section className="offer" aria-label={title}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">{title}</h2>
        <span className="text-sm text-muted">{lines.reduce((n,l)=>n+l.qty,0).toLocaleString()} items</span>
      </div>
      <p className="mt-1 break-all text-2xl font-bold tabular-nums" style={{color:'var(--team)'}}><Diamond/>{formatGems(total.value)}</p>
      {total.missing>0&&<p className="text-sm text-muted">Missing prices for {total.missing} selections · Known subtotal {formatGems(total.known)}</p>}
      <div className="my-4 grid gap-2">
        {lines.map(l=>{
          const v=selectedVariant(l), unit=variantValue(v,sourceKey,metric), name=l.item.item.display_name;
          return <div key={l.variantId} className="flex flex-wrap items-center gap-2 rounded-xl bg-surface-2 p-2">
            <ItemArt compact image={v?.image} itemName={name} category={l.item.item.game_category} variant={v?.variant.variant_key}/>
            <div className="min-w-0 flex-[1_1_130px] break-words text-sm font-semibold">{name}
              <p className="text-xs font-normal text-muted">{v?variantLabel(v.variant):'Unavailable'} · {unit===null||unit==='0'?'No price':formatGems(BigInt(unit))+' each'}</p>
            </div>
            <div className="flex items-center gap-1">
              <button aria-label={'Decrease '+name} disabled={l.qty===1} onClick={()=>qty(key,l.variantId,l.qty-1)}>−</button>
              <input aria-label={'Quantity of '+name} className="w-16 rounded-lg bg-surface py-2 text-center text-sm" inputMode="numeric" value={l.qty} onFocus={e=>e.target.select()} onChange={e=>qty(key,l.variantId,Number(e.target.value))}/>
              <button aria-label={'Increase '+name} disabled={l.qty===MAX_QUANTITY} onClick={()=>qty(key,l.variantId,l.qty+1)}>+</button>
              <button aria-label={'Remove '+name} onClick={()=>{setNotice('');setTrade(t=>({...t,[key]:t[key].filter(x=>x.variantId!==l.variantId)}));}}><Trash2 size={16}/></button>
            </div>
          </div>;
        })}
        <button className={'pick-item '+(!lines.length?'min-h-32':'')} disabled={busy} onClick={()=>openPicker(key)}><Plus size={23}/> Add item</button>
      </div>
      <label className="flex items-center gap-3 rounded-xl border border-border bg-background px-3 py-2 font-semibold">
        <span className="whitespace-nowrap"><Diamond/>Gems</span>
        <input aria-label={title+' gems'} inputMode="numeric" placeholder="0" className="min-w-0 grow bg-transparent py-1 text-right tabular-nums" value={gems[key]} onChange={e=>{
          const value=e.target.value.replace(/[, ]/g,'').replace(/^0+(?=\d)/,'');
          if(!value||isWholeGemAmount(value)){setGems(g=>({...g,[key]:value}));setNotice('');}
          else setNotice('Enter up to 20 whole digits for gems.');
        }}/>
      </label>
    </section>;
  }
  return <div className="trade-board">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-black tracking-tight">Trade calculator</h1>
      <div className="flex flex-wrap items-center gap-2">
        {hasCommunity||metric==='community'?<select aria-label="Price basis" className="rounded-xl bg-surface p-2" value={metric} onChange={e=>setMetric(e.target.value as typeof metric)}><option value="rap">RAP</option><option value="community">Community value</option></select>:<strong className="mr-2 text-sm text-muted">Using RAP</strong>}
        <Button size="sm" variant="secondary" disabled={!active||busy} onClick={refreshPrices}><RefreshCw size={15}/>{refreshing?'Updating':'Refresh'}</Button>
        <Button size="sm" variant="secondary" disabled={busy} onClick={()=>{setTrade(EMPTY);setGems({give:'',receive:''});setNotice('');setMetric('rap');setTerm('');setCategory('');}}><RotateCcw size={15}/>Reset</Button>
      </div>
    </div>
    <div className="relative grid items-stretch gap-5 md:grid-cols-2 md:gap-10">
      {offer('give')}{offer('receive')}
      <button className="swap-trade" aria-label="Swap offers" disabled={busy} onClick={()=>{setTrade(t=>({give:t.receive,receive:t.give}));setGems(g=>({give:g.receive,receive:g.give}));setNotice('');}}><ArrowLeftRight size={20}/></button>
    </div>
    <section aria-live="polite" className="mt-5 rounded-2xl border border-border bg-surface p-5 text-center">
      <h2 className="break-words text-xl font-bold">{diff===null?'Comparison unavailable':!amount?'Add items or gems to compare':diff===0n?'Even trade':<>{diff>0n?'You gain ':'You give '}<Diamond/>{formatGems(diff>0n?diff:-diff)}{diff<0n?' extra':''}</>}</h2>
      {diff===null?<p className="text-sm text-muted">Some items have no price. Remove them to compare the rest.</p>:<>
        <div className="my-3 flex h-3 overflow-hidden rounded-full bg-violet-400"><div className="bg-sky-400 transition-all" style={{width:balance+'%'}}/></div>
        <div className="flex justify-between gap-3 break-all text-sm font-semibold"><span>You give · {formatGems(give.value)}</span><span>You receive · {formatGems(receive.value)}</span></div>
      </>}
      <p className="mt-2 text-sm text-muted">{linked?'Loading linked item…':notice}</p>
    </section>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4">
      <p className="text-sm text-muted">To create an ad, fill both sides with up to 8 distinct items each. Include at least one item.</p>
      {parseOffer(draft)&&!busy?<Link className={buttonVariants()} href={'/trading/?create=1&offer='+draft}>Create trade ad</Link>:<Link className="font-bold text-accent" href="/trading/">Browse trades →</Link>}
    </div>
    <dialog ref={dialog} onClose={()=>{setSearchRequest(0);setSearching(false);}} aria-labelledby="pick-title" className="trade-dialog">
      <div className="sticky top-0 z-10 bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-bold" id="pick-title">{side==='give'?'Add to your offer':'Add to their offer'}</h2>
          <button aria-label="Close" className="p-2" onClick={()=>dialog.current?.close()}><X/></button>
        </div>
        <div className="flex gap-2">
          <input autoFocus type="search" maxLength={80} aria-label="Search items" className={inputClass+' min-w-0 flex-1'} placeholder="Search items" value={term} onChange={e=>{resetPage();setTerm(e.target.value);}}/>
          <select aria-label="Category" className={inputClass+' max-w-[45%]'} value={category} onChange={e=>{resetPage();setCategory(e.target.value);}}>
            <option value="">All items</option>{['Pets','Eggs','Enchants','Booths','Hoverboards','Potions','Charms'].map(c=><option key={c}>{c}</option>)}
          </select>
        </div>
      </div>
      <div className="px-4 pb-4">
        {searching&&<p role="status">Searching…</p>}
        {searchError&&<><DataNotice title="Search unavailable" text={searchError} error/><Button onClick={()=>setSearchRequest(x=>x+1)}>Retry</Button></>}
        {page&&!page.items.length&&<p>No matches. Try another name or category.</p>}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {page?.items.map(item=>{
            const id=item.item.id, name=item.item.display_name;
            const v=item.variants.find(x=>x.variant.id===selected[id])??item.variants[0];
            const existing=trade[side].find(l=>l.variantId===v?.variant.id);
            const full=existing?existing.qty>=MAX_QUANTITY:trade[side].length>=MAX_TRADE_LINES;
            const rawPrice=variantValue(v,sourceKey,metric);const price=rawPrice==="0"?null:rawPrice;
            return <div className="flex min-w-0 flex-col rounded-xl border border-border bg-surface-2 p-2 text-center" key={id}>
              <button className="flex flex-1 flex-col items-center gap-1 text-sm font-semibold hover:text-accent" disabled={!v||full} onClick={()=>v&&add(item,v.variant.id,side)}>
                <ItemArt image={v?.image} itemName={name} category={item.item.game_category} variant={v?.variant.variant_key}/>
                {name}<span className="text-accent" title={price??''}>{price!==null&&<Diamond/>}{compactValue(price)}</span>
              </button>
              <VariantPicker item={item} selected={v} onChange={n=>setSelected(s=>({...s,[id]:n}))}/>
              <button disabled={!v||full} className="mt-2 rounded-lg bg-accent py-2 text-sm font-bold text-background disabled:opacity-50" onClick={()=>v&&add(item,v.variant.id,side)}>{full?'Limit reached':'+ Add'}</button>
            </div>;
          })}
        </div>
        <div className="mt-3 flex justify-between">
          <Button variant="secondary" disabled={!history.length||searching} onClick={()=>{setSearchAfter(history[history.length-1]);setHistory(history.slice(0,-1));dialog.current?.scrollTo(0,0);}}>Previous</Button>
          <Button disabled={cursor===null||searching||!!searchError} onClick={()=>{if(cursor!==null){setHistory([...history,searchAfter]);setSearchAfter(cursor);dialog.current?.scrollTo(0,0);}}}>Next</Button>
        </div>
      </div>
    </dialog>
  </div>;
}
