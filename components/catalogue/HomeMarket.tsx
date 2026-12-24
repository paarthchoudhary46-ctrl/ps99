'use client';
import {Diamond} from '@/components/ui/GameArt';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {ArrowRight,TrendingUp,TrendingDown} from 'lucide-react';
import {loadRankedCatalogue,MARKET_SOURCE,type RankedPage} from '@/lib/supabase/ranked-catalogue';
import {detailHref,variantValue,exactValue,variantLabel} from '@/lib/supabase/catalogue-view';
import {ItemArt,compactValue,DataNotice,LoadingCatalogue} from './Shared';

export function HomeMarket(){
 const [high,setHigh]=useState<RankedPage|null>(null),[low,setLow]=useState<RankedPage|null>(null),[error,setError]=useState(false);
 useEffect(()=>{let active=true;Promise.all([loadRankedCatalogue({category:'Pets',sort:'rap-desc',limit:6}),loadRankedCatalogue({category:'Pets',kind:'Huge',variant:'normal',sort:'rap-asc',limit:6})]).then(([h,l])=>{if(active){setHigh(h);setLow(l);}}).catch(()=>{if(active)setError(true);});return()=>{active=false;};},[]);
 function panel(title:string,href:string,page:RankedPage|null,Icon:typeof TrendingUp){return <section className="min-w-0">
 <div className="mb-3 flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-lg font-bold"><Icon size={20} className="text-accent"/>{title}</h2><Link href={href} className="text-sm font-semibold text-accent hover:underline">View all <ArrowRight size={14} className="inline"/></Link></div>
 {error?<DataNotice title="Prices unavailable" text="Please try again shortly."/>:!page?<LoadingCatalogue count={2}/>:<ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">{page.items.filter(i=>BigInt(variantValue(i.variants[0],MARKET_SOURCE,'rap')??'0')>0n).map(i=>{const v=i.variants[0],rap=variantValue(v,MARKET_SOURCE,'rap');return <li key={i.item.id}><Link href={detailHref(i.item.slug)+'&variant='+v?.variant.id} className="flex items-center gap-3 p-3 transition hover:bg-surface-2"><ItemArt compact image={v?.image} itemName={i.item.display_name} category={i.item.game_category} variant={v?.variant.variant_key}/><div className="min-w-0 flex-1"><p className="truncate font-semibold">{i.item.display_name}</p><p className="text-xs text-muted">{v?variantLabel(v.variant):'—'}</p></div><strong className="max-w-[45%] text-right text-accent tabular-nums" title={exactValue(rap)}>{rap!=null && <Diamond/>}{compactValue(rap)}</strong></Link></li>})}</ul>}
 </section>}
 return <div className="grid gap-6 lg:grid-cols-2">{panel('Most valuable pets','/values/?category=Pets',high,TrendingUp)}{panel('Cheapest Huge pets · Normal RAP','/values/?category=Pets&kind=Huge&variant=normal&sort=rap-asc',low,TrendingDown)}</div>
}
