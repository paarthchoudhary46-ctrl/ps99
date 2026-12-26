import { useState } from 'react';
import { Tag, TrendingUp } from 'lucide-react';
import { GameArt } from '@/components/ui/GameArt';
import type { ReactNode } from 'react';
import { variantLabel, variantValue, type VariantView } from '@/lib/supabase/catalogue-view';
import { ItemArt, compactValue } from './Shared';
import { demandOf, priceOf, type Estimate } from './PriceInfo';
import styles from './TradeCard.module.css';

type Props = {
  name: string;
  category?: string;
  variant?: VariantView;
  estimate?: Estimate;
  loading?: boolean;
  quantity: number;
  remove?: ReactNode;
  children?: ReactNode;
};

// Card prices are per item. The panel totals include quantities and gems.
export function TradeCard({name,category,variant,estimate,loading,quantity,remove,children}: Props) {
  const value = variant && priceOf(estimate);
  const rap = variantValue(variant,'ps99rap','rap');
  const demand = demandOf(estimate);
  const label = variant ? variantLabel(variant.variant) : 'Unavailable';

  const [open,setOpen]=useState(false);
  const amount=loading?'…':estimate?.status??compactValue(value==='0'?null:value);
  const recent=variant?.zeroRap?'Unpriced':compactValue(rap);
  const showRap=amount==='—' && !!rap;
  const title=['Normal','Base'].includes(label)?name:label+' '+name;
  return (
    <div className={'catalogue-card '+styles.card} data-variant={variant?.variant.variant_key}>
      <div className={styles.face} role="button" tabIndex={0} data-open={open}
        aria-label={title+' · Value '+amount+' · RAP '+recent+' · Demand '+demand+' · Show details'}
        aria-expanded={open} onClick={()=>setOpen(!open)} onBlur={()=>setOpen(false)}
        onKeyDown={e=>{
          if(e.key==='Enter'||e.key===' '){e.preventDefault();setOpen(!open);}
          if(e.key==='Escape')setOpen(false);
        }}>
        <div className={styles.art}>
          <ItemArt large image={variant?.image} category={category} itemName={name} variant={variant?.variant.variant_key}/>
        </div>
        <h4 className={styles.name}>{title}</h4>
        <div className={styles.stats}>
          {showRap ? <span className={styles.rap}>RAP {recent}</span> :
            <span className={styles.value} title="Value"><Tag fill="currentColor"/>{amount}</span>}
          <span title="Demand"><TrendingUp/>{loading?'…':demand}</span>
        </div>
        <div className={styles.details} aria-hidden="true">
          <b>{name}</b><span>{label}{quantity>1?' · Each':''}</span>
          <dl>
            <div><dt>Value</dt><dd>{amount}</dd></div>
            <div><dt>RAP</dt><dd>{recent}</dd></div>
            <div><dt>Demand</dt><dd>{loading?'…':demand}</dd></div>
          </dl>
        </div>
      </div>
      {(remove || quantity>1) && <div className={styles.corner}>{remove || '×'+quantity.toLocaleString()}</div>}
      {children && <div className={styles.controls}>{children}</div>}
    </div>
  );
}

export type RequestKind = 'Upgrade'|'Downgrade'|'Adds'|'Offers';
export function RequestArt({kind}:{kind:RequestKind}) {
  return <>
    <GameArt name={kind==='Upgrade'?'giant':kind==='Downgrade'?'huge':kind==='Adds'?'gem':'block'}/>
    {kind==='Downgrade' && <><GameArt name="cat" className={styles.pair}/><GameArt name="titanic" className={styles.pair}/></>}
    {kind==='Adds' && <><GameArt name="gem" className={styles.pair}/><GameArt name="gem" className={styles.pair}/></>}
    <b>{kind}</b>
  </>;
}
