'use client';
import type { CSSProperties } from 'react';
import finish from './PetFinish.module.css';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import Image from 'next/image';
import { ArrowUpRight, Gem, Database, RefreshCw, AlertTriangle, PawPrint, Egg, BookOpen, FlaskConical, Package, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { exactValue, detailHref, variantLabel, variantValue, type ItemView, type VariantView } from '@/lib/supabase/catalogue-view';
import type { PublicSourceAttribution } from '@/lib/supabase/public-data';

export const inputClass = 'h-11 w-full rounded-xl border border-border bg-background/60 px-3 text-sm text-foreground focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40';
export function LoadingCatalogue({count = 6}: {count?: number}) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading published data">
    {Array.from({length: count}, (_, i) => <Skeleton key={i} className="h-56 rounded-2xl"/>)}
  </div>;
}
export function DataNotice({title, text, retry, error = false}: {title: string; text: string; retry?: () => void; error?: boolean}) {
  const Icon = error ? AlertTriangle : Database;
  return <div className="rounded-2xl border border-border bg-surface p-7 text-center sm:p-10" role={error ? 'alert' : 'status'}>
    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10 text-accent"><Icon size={23} aria-hidden/></span>
    <h3 className="mt-4 text-lg font-bold">{title}</h3>
    <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">{text}</p>
    {retry && <Button className="mt-5" variant="secondary" onClick={retry}><RefreshCw size={15}/>Refresh</Button>}
  </div>;
}
export function compactValue(value: string | null | undefined):string {
  if(value==null)return '—';
  const n=BigInt(value);
  for(const [scale,suffix] of [[1000000000000000000n,'Qi'],[1000000000000000n,'Qa'],[1000000000000n,'T'],[1000000000n,'B'],[1000000n,'M'],[1000n,'K']] as const){
    if(n>=scale){const x=(n*100n+scale/2n)/scale;return (x/100n).toString()+ (x%100n?'.'+(x%100n).toString().padStart(2,'0').replace(/0+$/,''):'')+suffix;}
  }
  return n.toString();
}
// BIG Games collection icons for catalogue entries without published market artwork.
const extraIcons: Record<string,string> = {
  'Default Booth':'14988724636', 'Fire Booth':'14988724220',
  'Maskot Booth':'14988723315', 'Pls Donate Booth':'14988722801',
  'VIP Booth':'14988722264', 'Original Hoverboard':'14910756938',
  'Bling Hoverboard':'14910770026', 'Blue Flying Carpet Hoverboard':'14910772029',
  'Red Flying Carpet Hoverboard':'14910756675', 'Axolotl Hoverboard':'15280246245',
};

export function ItemArt({itemName,large=false,compact=false,image,category,variant}: {itemName?:string;large?:boolean;compact?:boolean;image?:VariantView['image'];category?:string;variant?:string}) {
  const [broken,setBroken]=useState('');
  const [loaded,setLoaded]=useState('');
  const shape=large?'aspect-square w-full max-w-[180px]':compact?'h-12 w-12':'h-20 w-20';
  const icon = itemName && (category==='Booths'||category==='Hoverboards') && (!variant||variant==='base'||variant==='normal') ? extraIcons[itemName] : undefined;
  const url = image?.image.image_url || (icon ? 'https://ps99.biggamesapi.io/image/'+icon : undefined);
  if(url&&broken!==url) {
    const effect = image?.preview && category === 'Pets' ? variant ?? '' : '';
    const rainbow = effect.includes('rainbow');
    const gold = effect.includes('golden') && image?.artworkKey !== 'golden';
    const shiny = effect.includes('shiny');
    const classes = [finish.sprite,rainbow && finish.rainbow,gold && finish.gold,shiny && finish.shiny].filter(Boolean).join(' ');
    const label = [itemName || 'Item artwork',variant?.replaceAll('-', ' '),effect && 'variant preview'].filter(Boolean).join(' · ');
    return <div title={label} className={'relative shrink-0 overflow-hidden rounded-xl '+shape}>
      <span className={classes} style={effect ? {'--pet-mask': 'url('+JSON.stringify(url)+')'} as CSSProperties : undefined}>
        <Image key={url} crossOrigin={image?.image.source_key==='biggames_artwork' && category==='Pets'?'anonymous':undefined} src={url} alt={label} fill unoptimized sizes={large?'180px':compact?'48px':'80px'} loading="lazy" referrerPolicy="no-referrer" className="object-contain" onLoad={()=>setLoaded(url)} onError={()=>setBroken(url)}/>
        {loaded===url && <>
          {(rainbow || gold) && <span aria-hidden className={finish.finish+' '+finish.tint}/>}
          {shiny && <>
            <span aria-hidden className={finish.finish+' '+finish.lustre}/>
            <span aria-hidden className={finish.finish+' '+finish.stars}>
              <i className={finish.glint}/><i className={finish.glint}/><i className={finish.glint}/>
            </span>
          </>}
        </>}
      </span>
    </div>;
  }
  const Icon=category==='Pets'?PawPrint:category==='Eggs'?Egg:category==='Enchants'?BookOpen:category==='Potions'?FlaskConical:category?Package:Gem;
  const tone=variant?.includes('rainbow')?'art-rainbow':variant?.includes('golden')?'art-gold':variant?.includes('shiny')?'art-shiny':'art-normal';
  return <div role="img" aria-label="Item artwork unavailable" className={'item-placeholder '+tone+' '+shape+' relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl'}><Icon className={large?'h-14 w-14':compact?'h-6 w-6':'h-9 w-9'} strokeWidth={1.6} aria-hidden/>{variant?.includes('shiny')&&<Sparkles size={13} className="absolute right-1 top-1"/>}</div>;
}
export function PriceAge({time}:{time:string}) {
  const [now,tick]=useState(()=>Date.now());
  useEffect(()=>{ const id=setInterval(()=>tick(Date.now()),60000);return ()=>clearInterval(id); },[]);
  const hours=Math.floor((now-Date.parse(time))/3600000);
  if(!Number.isFinite(hours)||hours<0)return null;
  return <span className={hours>=12?'font-semibold text-warning':'text-muted'}> · {hours<1?'Under an hour ago':hours+'h ago'}{hours>=12?' · Check recent sales before trading':''}</span>;
}
export function FetchTime({time, label = 'Fetched'}: {time?: string | null; label?: string}) {
  return time ? <time dateTime={time} title={time} className="text-xs text-muted">{label} {new Date(time).toLocaleString(undefined, {dateStyle: 'medium', timeStyle: 'short'})}</time> : <span className="text-xs text-muted">Time unavailable</span>;
}
export function VariantPicker({item, selected, onChange}: {item: ItemView; selected?: VariantView; onChange: (id: number) => void}) {
  if (!item.variants.length) return <span className="text-xs text-muted">No published variants</span>;
  return <label className="block text-xs text-muted"><span className="sr-only">Variant for {item.item.display_name}</span>
    <select className={inputClass + ' mt-1 h-9'} value={selected?.variant.id ?? ''} onChange={e => onChange(Number(e.target.value))}>
      {item.variants.map(({variant}) => <option key={variant.id} value={variant.id}>{variantLabel(variant)}</option>)}
    </select>
  </label>;
}
export function MarketCells({view, sourceKey}: {view?: VariantView; sourceKey: string}) {
  return <div className="grid grid-cols-3 gap-2 border-t border-border pt-3">
    {([['rap', 'RAP'], ['community','Value'], ['exists','Exists']] as const).map(([metric, label]) =>
      <div key={metric} className="min-w-0"><p className="text-xs text-muted">{label}</p><p className="mt-1 break-all text-sm font-semibold tabular-nums" title={exactValue(variantValue(view, sourceKey, metric))}>{exactValue(variantValue(view, sourceKey, metric))}</p></div>
    )}
  </div>;
}
export function CatalogueCard({item, view, sourceKey, source, onVariant}: {item: ItemView; view?: VariantView; sourceKey: string; source?: PublicSourceAttribution; onVariant: (id: number) => void}) {
  const latest = view?.market.find(p => p.source_key === sourceKey);
  const community = view?.community.find(p => p.source_key === sourceKey);
  return <article className="rounded-2xl border border-border bg-surface p-4 shadow-card transition hover:border-accent/40">
    <div className="flex items-center gap-3">
      <ItemArt image={view?.image} itemName={item.item.display_name} category={item.item.game_category} variant={view?.variant.variant_key}/>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-accent">{item.item.kind || item.item.game_category}</p>
        <Link href={detailHref(item.item.slug)} className="mt-1 flex items-start gap-1 font-display text-base font-semibold hover:text-accent">
          <span className="min-w-0 break-words">{item.item.display_name}</span><ArrowUpRight size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden/>
        </Link>
        <VariantPicker item={item} selected={view} onChange={onVariant}/>
      </div>
    </div>
    <div className="mt-4"><MarketCells view={view} sourceKey={sourceKey}/></div>
    {source && <div className="mt-3 space-y-1">
      {latest?.rap && <p><FetchTime label="RAP fetched" time={latest.rap.fetched_at}/></p>}
      {latest?.exists && <p><FetchTime label="Exists fetched" time={latest.exists.fetched_at}/></p>}
      {community && <p><FetchTime label="Value effective" time={community.effective_at}/></p>}
    </div>}
  </article>;
}
