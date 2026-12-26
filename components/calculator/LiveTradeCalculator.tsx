'use client';
import { TradeCard } from '@/components/catalogue/TradeCard';
import tiles from '@/components/catalogue/TradeCard.module.css';
import Link from 'next/link';
import {parseOffer,encodeOffer} from '@/lib/trade-link';
import {buttonVariants} from '@/components/ui/Button';
import {Diamond} from '@/components/ui/GameArt';
import { useEffect, useState, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowLeftRight, Plus, RefreshCw, X, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ItemArt, compactValue, VariantPicker, DataNotice, inputClass } from '@/components/catalogue/Shared';
import { loadCatalogue, loadCatalogueByVariantIds, dataErrorMessage, variantLabel, variantValue, type CataloguePage, type ItemView, type VariantView } from '@/lib/supabase/catalogue-view';
import { usePrices, priceOf, demandOf, type Estimate, type PriceCache } from '@/components/catalogue/PriceInfo';
import { averageDemand, tradeVerdict, MAX_QUANTITY, MAX_TRADE_LINES, formatGems, isWholeGemAmount, totalTrade, tradeDifference } from '@/lib/supabase/trade-math';

type Side = 'give' | 'receive';
type Line = {item: ItemView; variantId: number; qty: number};
type Trade = {give: Line[]; receive: Line[]};
type Tabs = {give: string; receive: string};
const EMPTY: Trade = {give:[],receive:[]};
function selectedVariant(line: Line): VariantView | undefined {return line.item.variants.find(v=>v.variant.id===line.variantId);}

function shortAmount(amount: bigint | null) {
  if (amount===null) return '—';
  return (amount<0n?'−':'')+compactValue((amount<0n?-amount:amount).toString());
}
function price(v: VariantView | undefined, row: Estimate | undefined, metric: 'value'|'rap') {
  if(!v) return null;
  const amount=metric==='rap'?variantValue(v,'ps99rap','rap'):priceOf(row);
  return amount && amount!=='0' && isWholeGemAmount(amount) ? amount : null;
}
function UnitPrices({v,row,loading}:{v?:VariantView;row?:Estimate;loading:boolean}) {
  const value=price(v,row,'value'), rap=price(v,row,'rap');
  return <span className="flex flex-wrap gap-x-2 text-xs font-semibold">
    <span className="text-accent" title={value??''}>Value {loading?'…':row?.status??compactValue(value)}</span>
    <span title={rap??''}>RAP {v?.zeroRap?'Unpriced':compactValue(rap)}</span>
    <span className="text-muted">Demand {loading?'…':demandOf(row)}</span>
  </span>;
}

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
      setNotice('Your offer is first. Swap to compare the other side.');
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
  const [metric,setMetric]=useState<'value'|'rap'>('value');
  const [revision,setRevision]=useState(0);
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

  const [priceCache]=useState<PriceCache>(()=>new Map());
  const recent=useRef(new Map<string,{expires:number;page:CataloguePage}>());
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
    const key=JSON.stringify([term.trim(),category,searchAfter]);
    const hit=recent.current.get(key);
    setSearchError(null);
    if(hit && hit.expires>Date.now()){
      setSearching(false);setPage(hit.page);setCursor(hit.page.nextCursor);setSelected({});return;
    }
    setSearching(true);setPage(null);
    const timer=setTimeout(()=>loadCatalogue({search:term.trim()||undefined,category:category||undefined,after:searchAfter,limit:12}).then(p=>{
      if(!alive)return;
      if(recent.current.size>=8) recent.current.delete(recent.current.keys().next().value!);
      recent.current.set(key,{page:p,expires:Date.now()+60000});
      setPage(p);setCursor(p.nextCursor);setSelected({});
    }).catch(e=>{if(alive)setSearchError(dataErrorMessage(e));}).finally(()=>{if(alive)setSearching(false);}),term.trim()?140:0);
    return ()=>{alive=false;clearTimeout(timer);};
  },[term,category,searchRequest,searchAfter]);

  const prices=usePrices([...trade.give,...trade.receive].map(l=>l.variantId),false,revision,priceCache);
  const pickerPrices=usePrices(searchRequest ? (page?.items??[]).flatMap(i=>{
    const v=i.variants.find(x=>x.variant.id===selected[i.item.id])??i.variants[0];
    return v?[v.variant.id]:[];
  }) : [],false,revision,priceCache);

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
    recent.current.clear();priceCache.clear();setRevision(n=>n+1);
    setRefreshing(false);
  }
  function summary(side:Side) {
    const lines=trade[side];
    const sum=(basis:typeof metric)=>totalTrade(lines.map(l=>({
      unit:price(selectedVariant(l),prices?.rows[l.variantId],basis),quantity:l.qty
    })),gems[side]||'0');
    const demand=averageDemand(lines.map(l=>({demand:prices?.rows[l.variantId]?.demand,qty:l.qty})));
    return {value:sum('value'),rap:sum('rap'),demand};
  }
  const summaries={give:summary('give'),receive:summary('receive')};
  const give=summaries.give[metric],receive=summaries.receive[metric],diff=tradeDifference(give,receive);
  const verdict=tradeVerdict(give.value,receive.value,5);
  const basis=metric==='value'?'Value':'RAP';
  const filled=(k:Side)=>trade[k].length>0||BigInt(gems[k]||0)>0n;
  const pack=(k:Side)=>({gems:gems[k],items:trade[k].map(l=>({id:l.variantId,qty:l.qty}))});
  const draft=encodeOffer(pack('give'),pack('receive'));
  const active=trade.give.length+trade.receive.length>0;
  const busy=refreshing||linked;
  const amount=give.known+receive.known;
  const balance=amount?Number(give.known*10000n/amount)/100:50;
  const waiting=active&&!prices;
  function offer(key:Side){
    const mine=key==='give', totals=summaries[key], lines=trade[key];
    const title=mine?'You give':'You receive';
    return <section className="offer" aria-label={title}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">{title}</h2>
        <span className="text-sm text-muted">{lines.reduce((n,l)=>n+l.qty,0).toLocaleString()} {lines.length===1&&lines[0].qty===1?'item':'items'}</span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1 text-xs font-semibold">
        {(['value','rap','demand'] as const).map(k=>{
          const total=k==='demand'?null:totals[k];
          const loading=waiting&&lines.length>0&&k!=='rap';
          return <div key={k} className="min-w-0 rounded-xl bg-surface-2 px-2 py-2" style={metric===k?{color:'var(--team)',boxShadow:'inset 0 0 0 1px currentColor'}:{}}>
            {k==='value'?'Value':k==='rap'?'RAP':'Demand'}
            <strong className="block break-all text-base tabular-nums sm:text-lg" title={total?formatGems(total.value):'Average weighted by quantity'}>
              {loading?'…':total?compactValue(total.value?.toString()):totals.demand}
            </strong>
          </div>;
        })}
      </div>
      <div className="my-2">
        <div className={tiles.grid}>
        {lines.map(l=>{
          const v=selectedVariant(l), name=l.item.item.display_name;
          return <TradeCard key={l.variantId} name={name} category={l.item.item.game_category}
            variant={v} estimate={prices?.rows[l.variantId]} loading={waiting} quantity={l.qty}
            remove={<button aria-label={'Remove '+name} onClick={()=>{setNotice('');setTrade(t=>({...t,[key]:t[key].filter(x=>x.variantId!==l.variantId)}));}}><X size={16}/></button>}>
            <button aria-label={'Decrease '+name} disabled={l.qty===1} onClick={()=>qty(key,l.variantId,l.qty-1)}>−</button>
            <input aria-label={'Quantity of '+name} inputMode="numeric" value={l.qty} onFocus={e=>e.target.select()} onChange={e=>qty(key,l.variantId,Number(e.target.value))}/>
            <button aria-label={'Increase '+name} disabled={l.qty===MAX_QUANTITY} onClick={()=>qty(key,l.variantId,l.qty+1)}>+</button>
          </TradeCard>;
        })}
        </div>
        <button className="pick-item w-full" disabled={busy||lines.length>=MAX_TRADE_LINES} onClick={()=>openPicker(key)}>
          <Plus size={21}/>
          {lines.length>=MAX_TRADE_LINES?'Limit reached':'Add item'}
        </button>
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
        <div className="flex rounded-xl border border-border bg-surface p-1 text-sm font-bold" aria-label="Compare by" role="group">
          {(['value','rap'] as const).map(k=><button key={k} aria-pressed={metric===k} className={'rounded-lg px-3 py-1 '+(metric===k?'bg-accent/15 text-accent':'text-muted')} onClick={()=>setMetric(k)}>{k==='value'?'Value':'RAP'}</button>)}
        </div>
        <Button size="sm" variant="secondary" disabled={!active||busy} onClick={refreshPrices}><RefreshCw size={15}/>{refreshing?'Updating':'Refresh'}</Button>
        <Button size="sm" variant="secondary" disabled={busy} onClick={()=>{setTrade(EMPTY);setGems({give:'',receive:''});setNotice('');setTerm('');setCategory('');}}><RotateCcw size={15}/>Reset</Button>
      </div>
    </div>
    <div className="relative grid items-stretch gap-4 md:grid-cols-2 md:gap-8">
      {offer('give')}{offer('receive')}
      <button className="swap-trade" aria-label="Swap offers" disabled={busy} onClick={()=>{setTrade(t=>({give:t.receive,receive:t.give}));setGems(g=>({give:g.receive,receive:g.give}));setNotice('');}}><ArrowLeftRight size={20}/></button>
    </div>
    <section aria-live="polite" className="mt-3 rounded-2xl border border-border bg-surface p-4 text-center">
      {linked||refreshing||waiting&&metric==='value'?'Loading prices…':
       !filled('give')||!filled('receive')?'Add items or gems on both sides to compare':
       diff===null?<>Missing {basis} for {give.missing+receive.missing} selection(s). {summaries.give[metric==='value'?'rap':'value'].value!==null&&summaries.receive[metric==='value'?'rap':'value'].value!==null&&
         <button className="font-bold text-accent" onClick={()=>setMetric(metric==='value'?'rap':'value')}>Compare by {metric==='value'?'RAP':'Value'}</button>}</>:
       <>
        <h2 className="flex flex-wrap items-center justify-center gap-2 font-bold">
          <span className={'rounded-full px-4 py-1 text-lg '+(verdict==='Win'?'bg-success/10 text-success':verdict==='Loss'?'bg-danger/10 text-danger':'bg-accent/10 text-accent')}>{verdict}</span>
          <span className="break-all" title={formatGems(diff)}>{basis} {diff>0n?'+':''}{shortAmount(diff)}</span>
        </h2>
        <div className="my-2 flex h-2 overflow-hidden rounded-full bg-violet-400"><div className="bg-sky-400 transition-all" style={{width:balance+'%'}}/></div>
        <div className="flex justify-between gap-3 break-all text-sm font-semibold"><span title={formatGems(give.value)}>You give · {shortAmount(give.value)}</span><span title={formatGems(receive.value)}>You receive · {shortAmount(receive.value)}</span></div>
       </>}
      {prices?.failed&&<p className="text-sm text-danger">Value and Demand failed to load. Try Refresh.</p>}
      {notice&&<p className="mt-1 text-sm text-muted">{notice}</p>}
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

            return <div className="flex min-w-0 flex-col rounded-xl border border-border bg-surface-2 p-2 text-center" key={id}>
              <button className="flex flex-1 flex-col items-center gap-1 text-sm font-semibold hover:text-accent" disabled={!v||full} onClick={()=>v&&add(item,v.variant.id,side)}>
                <ItemArt image={v?.image} itemName={name} category={item.item.game_category} variant={v?.variant.variant_key}/>
                {name}<UnitPrices v={v} row={pickerPrices?.rows[v?.variant.id]} loading={!pickerPrices}/>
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
