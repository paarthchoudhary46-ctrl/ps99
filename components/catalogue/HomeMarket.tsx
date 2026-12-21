'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Clock, Newspaper, TrendingDown, TrendingUp } from 'lucide-react';
import { loadCatalogue, dataErrorMessage, type CataloguePage, detailHref, exactValue, compareExact } from '@/lib/supabase/catalogue-view';
import { fetchPublicGameReleases, type PublicGameRelease } from '@/lib/supabase/public-metadata';
import { DataNotice, LoadingCatalogue, Credit, FetchTime, ItemArt, inputClass } from './Shared';

export function HomeMarket() {
  const [catalogue, setCatalogue] = useState<CataloguePage|null>(null);
  const [huges, setHuges] = useState<CataloguePage|null>(null);
  const [releases, setReleases] = useState<PublicGameRelease[]|null>(null);
  const [errors, setErrors] = useState<Record<string,string>>({});
  const [sourceKey,setSourceKey]=useState('');
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    let active=true;
    setCatalogue(null);setHuges(null);setReleases(null);setErrors({});
    const failure=(key:string,err:unknown)=>{if(active)setErrors(e=>({...e,[key]:dataErrorMessage(err)}));};
    loadCatalogue({limit:8}).then(r=>{if(active)setCatalogue(r);}).catch(e=>failure('catalogue',e));
    loadCatalogue({limit:12,category:'Pets',kind:'Huge'}).then(r=>{if(active)setHuges(r);}).catch(e=>failure('huges',e));
    fetchPublicGameReleases({limit:20}).then(r=>{
      if(!active)return;
      if(!r.ok) {failure('releases',new Error(r.error.kind));return;}
      setReleases(r.data.rows.slice().sort((a,b)=>(b.official_released_at??b.published_at??'').localeCompare(a.official_released_at??a.published_at??'')).slice(0,3));
    }).catch(e=>failure('releases',e));
    return ()=>{active=false;};
  },[retry]);
  const sources=[...(new Map([...(catalogue?.sources??new Map()),...(huges?.sources??new Map())])).values()];
  const selected=sources.find(s=>s.source_key===sourceKey)??sources[0];
  const entries=(page:CataloguePage|null)=>(page?.items??[]).flatMap(item=>item.variants.flatMap(v=>{
    const rap=v.market.find(m=>m.source_key===selected?.source_key)?.rap;
    return rap?[{item:item.item,variant:v.variant,rap}]:[];
  }));
  const recent=entries(catalogue).sort((a,b)=>b.rap.fetched_at.localeCompare(a.rap.fetched_at)).slice(0,4);
  const cheapest=entries(huges).sort((a,b)=>compareExact(a.rap.value_text,b.rap.value_text,true)).slice(0,4);
  function rows(data:typeof recent) {
    return <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">{data.map(({item,variant,rap})=><li key={variant.id}><Link href={detailHref(item.slug)} className="flex items-center gap-3 p-3 transition hover:bg-surface-2"><div className="scale-75 -m-2"><ItemArt/></div><div className="min-w-0 flex-1"><p className="truncate font-semibold">{item.display_name}</p><p className="text-xs text-muted">{variant.variant_key}</p><FetchTime time={rap.fetched_at}/></div><strong className="max-w-[45%] break-all text-right text-sm tabular-nums">{exactValue(rap.value_text)}</strong></Link></li>)}{selected&&<li className="p-3"><Credit source={selected}/></li>}</ul>;
  }
  function panel(title:string,sub:string,href:string,content:React.ReactNode,Icon:typeof TrendingUp) {
    return <section className="min-w-0"><div className="mb-4 flex items-start justify-between gap-3"><div><h2 className="flex items-center gap-2 text-lg font-bold"><Icon size={19} className="text-accent"/>{title}</h2><p className="mt-1 text-xs text-muted">{sub}</p></div><Link href={href} className="shrink-0 text-xs font-semibold text-accent hover:underline">Browse <ArrowRight size={13} className="inline"/></Link></div>{content}</section>;
  }
  return <>
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-2xl font-bold">Market overview</h2><p className="mt-1 text-sm text-muted">Published RAP observations, kept separate by provider.</p></div><label className="text-xs text-muted">Data source<select className={inputClass+' mt-1 min-w-[160px]'} disabled={!sources.length} value={selected?.source_key??''} onChange={e=>setSourceKey(e.target.value)}>{!sources.length&&<option value="">No published source</option>}{sources.map(s=><option key={s.source_key} value={s.source_key}>{s.display_name}</option>)}</select></label></div>
    <div className="grid gap-6 lg:grid-cols-2">
      {panel('Recently fetched RAP','Most recent within this catalogue preview','/values/',errors.catalogue?<DataNotice title="Market data unavailable" text={errors.catalogue} error retry={()=>setRetry(x=>x+1)}/>:!catalogue?<LoadingCatalogue count={2}/>:recent.length?rows(recent):<DataNotice title="Awaiting published RAP" text="Approved market observations will appear once the catalogue is populated." retry={()=>setRetry(x=>x+1)}/>,Clock)}
      {panel('Lowest RAP in Huge preview','Lowest reported RAP within the first 12 Huge items','/values/?category=Pets&kind=Huge',errors.huges?<DataNotice title="Huge prices unavailable" text={errors.huges} error retry={()=>setRetry(x=>x+1)}/>:!huges?<LoadingCatalogue count={2}/>:cheapest.length?rows(cheapest):<DataNotice title="No published Huge prices" text="A price comparison needs verified observations from the same source." retry={()=>setRetry(x=>x+1)}/>,TrendingDown)}
    </div>
    <section className="mt-10"><div className="mb-4 flex justify-between gap-3"><h2 className="text-xl font-bold">Published game updates</h2><Link className="text-sm font-semibold text-accent" href="/updates/">Updates archive <ArrowRight size={15} className="inline"/></Link></div>
      {errors.releases?<DataNotice title="Updates unavailable" text={errors.releases} error retry={()=>setRetry(x=>x+1)}/>:!releases?<LoadingCatalogue count={3}/>:!releases.length?<div className="rounded-2xl border border-border bg-surface p-6 text-sm text-muted">Verified game releases have not been published here yet.</div>:<div className="grid gap-4 md:grid-cols-3">{releases.map(r=><article className="rounded-2xl border border-border bg-surface p-5" key={r.id}><Newspaper className="mb-4 text-accent" size={24}/><h3 className="font-semibold">{r.title}</h3><FetchTime time={r.official_released_at} label="Released"/>{r.source_url&&<a href={r.source_url} target="_blank" rel="noopener noreferrer" className="mt-3 block text-sm text-accent underline">Source</a>}</article>)}</div>}
    </section>
  </>;
}
