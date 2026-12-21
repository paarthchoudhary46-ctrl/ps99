'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Search, LayoutGrid, List, ChevronLeft, ChevronRight, FlaskConical } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { COLLECTIONS, loadCatalogue, type CataloguePage, type ItemView, variantValue, compareExact, exactValue, detailHref, dataErrorMessage } from '@/lib/supabase/catalogue-view';
import { CatalogueCard, LoadingCatalogue, DataNotice, Credit, FetchTime, VariantPicker, inputClass } from './Shared';

export function LiveExplorer() {
  const params = useSearchParams();
  const router = useRouter();
  const search = (params.get('search') ?? '').slice(0, 80);
  const cat = (params.get('category') ?? '').slice(0, 100);
  const kind = (params.get('kind') ?? '').slice(0, 100);
  const input = useRef<HTMLInputElement>(null);
  const [term, setTerm] = useState(search);
  const [view, setView] = useState<'grid'|'table'>('grid');
  const [page, setPage] = useState<CataloguePage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [source, setSource] = useState('');
  const [sort, setSort] = useState('id');
  const [chosen, setChosen] = useState<Record<number, number>>({});
  const [paging, setPaging] = useState<{key: string; cursors: number[]}>({key:'',cursors:[0]});
  const filterKey = JSON.stringify([search, cat, kind]);
  const cursors = paging.key === filterKey ? paging.cursors : [0];
  const after = cursors[cursors.length - 1];
  useEffect(() => { setTerm(search); }, [search]);
  useEffect(() => { if (params.get('focus') === 'search') input.current?.focus(); }, [params]);
  useEffect(() => {
    let live = true;
    setPage(null); setError(null); setChosen({});
    loadCatalogue({ after, ...(search ? {search} : {}), ...(cat ? {category:cat} : {}), ...(kind ? {kind} : {}) })
      .then(result => {if (live) setPage(result);})
      .catch(err => {if (live) setError(dataErrorMessage(err));});
    return () => {live = false;};
  }, [after, search, cat, kind, retry]);

  function apply(next: {search?: string; category?: string; kind?: string}) {
    const q = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) if (value) q.set(key, value);
    setPaging({key:'',cursors:[0]});
    router.replace('/values/' + (q.size ? '?' + q.toString() : ''), {scroll:false});
  }
  function submit(event: FormEvent) {event.preventDefault(); apply({search:term.trim(),category:cat,kind});}
  const sources = [...(page?.sources.values() ?? [])].sort((a,b) => a.display_name.localeCompare(b.display_name));
  const sourceKey = sources.some(s => s.source_key === source) ? source : sources[0]?.source_key ?? '';
  const sourceObj = page?.sources.get(sourceKey);
  const selected = (item: ItemView) => item.variants.find(v => v.variant.id === chosen[item.item.id]) ?? item.variants[0];
  const items = [...(page?.items ?? [])];
  if (sort === 'name') items.sort((a,b) => a.item.display_name.localeCompare(b.item.display_name));
  if (sort === 'rap-high' || sort === 'rap-low') items.sort((a,b) => compareExact(variantValue(selected(a),sourceKey,'rap'), variantValue(selected(b),sourceKey,'rap'),sort === 'rap-low'));
  if (sort === 'value-high') items.sort((a,b) => compareExact(variantValue(selected(a),sourceKey,'community'),variantValue(selected(b),sourceKey,'community')));
  return <div className="space-y-5">
    <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <form onSubmit={submit} className="flex gap-2" role="search">
        <label className="relative min-w-0 flex-1"><span className="sr-only">Search published items</span><Search size={18} className="absolute left-3 top-3.5 text-muted" aria-hidden/>
          <input ref={input} className={inputClass+' pl-10'} value={term} onChange={e => setTerm(e.target.value)} maxLength={80} placeholder="Search pets, eggs, items…"/>
        </label><Button type="submit" className="h-11">Search</Button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2">
        {[['All items','',''],['Huge pets','Pets','Huge'],['Titanics','Pets','Titanic'],['Gargantuans','Pets','Gargantuan'],['All pets','Pets',''],['Eggs','Eggs',''],['Enchants','Enchants','']].map(([label,c,k]) =>
          <button key={label} type="button" aria-pressed={cat===c && kind===k} onClick={() => apply({search,category:c,kind:k})} className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${cat===c&&kind===k ? 'border-accent/60 bg-accent/10 text-accent':'border-border text-muted hover:text-foreground'}`}>{label}</button>
        )}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="text-xs text-muted">Collection<select className={inputClass+' mt-1'} value={cat} onChange={e => apply({search,category:e.target.value})}><option value="">All collections</option>{cat&&!COLLECTIONS.includes(cat as typeof COLLECTIONS[number])&&<option>{cat}</option>}{COLLECTIONS.map(c=><option key={c}>{c}</option>)}</select></label>
        <label className="text-xs text-muted">Data source<select className={inputClass+' mt-1'} value={sourceKey} disabled={!sources.length} onChange={e => setSource(e.target.value)}>{!sources.length&&<option value="">No published observations</option>}{sources.map(s=><option key={s.source_key} value={s.source_key}>{s.display_name}</option>)}</select></label>
        <label className="text-xs text-muted">Sort this page<select className={inputClass+' mt-1'} value={sort} onChange={e => setSort(e.target.value)}><option value="id">Catalogue order</option><option value="name">Name A–Z</option><option value="rap-high">RAP: high to low</option><option value="rap-low">RAP: low to high</option><option value="value-high">Community value: high to low</option></select></label>
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted" aria-live="polite">{page ? `${items.length} published items · Page ${cursors.length}` : error ? 'Connection unavailable' : 'Loading catalogue…'}</p>
      <div className="flex items-center gap-2"><Link className="inline-flex items-center gap-1 text-xs text-muted hover:text-accent" href="/values/demo/"><FlaskConical size={15}/>Demo catalogue</Link>
        <Button variant={view==='grid'?'primary':'secondary'} size="sm" aria-label="Grid view" aria-pressed={view==='grid'} onClick={()=>setView('grid')}><LayoutGrid size={16}/></Button>
        <Button variant={view==='table'?'primary':'secondary'} size="sm" aria-label="Table view" aria-pressed={view==='table'} onClick={()=>setView('table')}><List size={16}/></Button>
      </div>
    </div>
    {error ? <DataNotice title="Catalogue unavailable" text={error} error retry={()=>setRetry(v=>v+1)}/> : !page ? <LoadingCatalogue/> : items.length===0 ?
      <DataNotice title={search||cat||kind ? 'No matching published items' : 'The public catalogue is being prepared'} text={search||cat||kind ? 'Try another search or collection. Only approved, published items appear here.' : 'Verified items and market prices will appear after authorized data has been imported and published. Sample prices are never shown as live.'} retry={()=>setRetry(v=>v+1)}/> :
      view==='grid' ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map(item => <CatalogueCard key={item.item.id} item={item} view={selected(item)} onVariant={id=>setChosen(c=>({...c,[item.item.id]:id}))} sourceKey={sourceKey} source={sourceObj}/>)}</div> :
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface"><table className="w-full min-w-[680px] text-left text-sm"><thead className="border-b border-border text-xs text-muted"><tr>{['Item','Variant','RAP','Community value','Exists','Data source'].map(x=><th key={x} scope="col" className="px-4 py-3">{x}</th>)}</tr></thead><tbody>{items.map(item=>{
        const v=selected(item); const latest=v?.market.find(m=>m.source_key===sourceKey); const comm=v?.community.find(m=>m.source_key===sourceKey);
        return <tr key={item.item.id} className="border-b border-border last:border-0"><th className="px-4 py-3 font-medium"><Link href={detailHref(item.item.slug)} className="hover:text-accent">{item.item.display_name}</Link><p className="text-xs font-normal text-muted">{item.item.game_category}</p></th><td className="px-4 py-3"><VariantPicker item={item} selected={v} onChange={id=>setChosen(c=>({...c,[item.item.id]:id}))}/></td>{(['rap','community','exists'] as const).map(metric=><td key={metric} className="px-4 py-3 tabular-nums"><p>{exactValue(variantValue(v,sourceKey,metric))}</p>{metric==='community'&&comm?<FetchTime label="Effective" time={comm.effective_at}/>:metric!=='community'&&latest?.[metric]?<FetchTime time={latest[metric]?.fetched_at}/>:null}</td>)}<td className="px-4 py-3">{sourceObj?<Credit source={sourceObj}/>: '—'}</td></tr>;
      })}</tbody></table></div>}
    <div className="flex items-center justify-between gap-3">
      <Button variant="secondary" disabled={cursors.length===1 || !page} onClick={()=>{setPaging({key:filterKey,cursors:cursors.slice(0,-1)}); window.scrollTo({top:0,behavior:'instant'});}}><ChevronLeft size={16}/>Previous</Button>
      <Button variant="secondary" disabled={!page || page.nextCursor===null} onClick={()=>{if(page?.nextCursor!=null){setPaging({key:filterKey,cursors:[...cursors,page.nextCursor]}); window.scrollTo({top:0,behavior:'instant'});}}}>Next<ChevronRight size={16}/></Button>
    </div>
  </div>;
}
