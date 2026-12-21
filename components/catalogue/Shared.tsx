'use client';
import Link from 'next/link';
import {useState} from 'react';
import Image from 'next/image';
import { ArrowUpRight, Gem, Database, RefreshCw, AlertTriangle } from 'lucide-react';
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
export function ItemArt({large = false, image}: {large?: boolean; image?: VariantView['image']}) {
  const [broken,setBroken] = useState('');
  const shape = large ? 'aspect-square w-full max-w-[240px]' : 'h-20 w-20';
  if (image && broken!==image.image.image_url) return <figure className="shrink-0 min-w-0">
    <div className={`relative overflow-hidden rounded-xl border border-border bg-surface-2 ${shape}`}>
      <Image src={image.image.image_url} alt="Approved item artwork" fill unoptimized sizes={large?'240px':'80px'} loading="lazy" referrerPolicy="no-referrer" className="object-contain p-1" onError={()=>setBroken(image.image.image_url)}/>
    </div>
    <figcaption className={`mt-1 break-words text-[10px] leading-tight text-muted ${large?'max-w-[240px]':'max-w-[80px]'}`}>{image.credit.attribution_required?image.credit.attribution_text:image.credit.display_name}</figcaption>
  </figure>;
  return <div aria-label="Item image not available" role="img" className={`relative flex shrink-0 items-center justify-center rounded-xl border border-accent/15 bg-gradient-to-br from-accent/15 via-surface-2 to-surface text-accent/60 ${shape}`}>
    <Gem className={large ? 'h-20 w-20' : 'h-9 w-9'} strokeWidth={1.3} aria-hidden/>
  </div>;
}
export function Credit({source}: {source: PublicSourceAttribution}) {
  const credit=source.attribution_required ? source.attribution_text : source.display_name;
  return source.source_key==='ps99rap'?<a className="text-xs text-muted hover:underline" href="https://ps99rap.com/" target="_blank" rel="noopener noreferrer">{credit}</a>:<span className="text-xs text-muted">{credit}</span>;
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
      <ItemArt image={view?.image}/>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-accent">{item.item.kind || item.item.game_category}</p>
        <Link href={detailHref(item.item.slug)} className="mt-1 flex items-start gap-1 font-display text-base font-semibold hover:text-accent">
          <span className="min-w-0 break-words">{item.item.display_name}</span><ArrowUpRight size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden/>
        </Link>
        <VariantPicker item={item} selected={view} onChange={onVariant}/>
      </div>
    </div>
    <div className="mt-4"><MarketCells view={view} sourceKey={sourceKey}/></div>
    {source && <div className="mt-3 space-y-1"><Credit source={source}/>
      {latest?.rap && <p><FetchTime label="RAP fetched" time={latest.rap.fetched_at}/></p>}
      {latest?.exists && <p><FetchTime label="Exists fetched" time={latest.exists.fetched_at}/></p>}
      {community && <p><FetchTime label="Value effective" time={community.effective_at}/></p>}
    </div>}
  </article>;
}
