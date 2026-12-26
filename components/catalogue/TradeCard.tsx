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
  return (
    <div className={'catalogue-card rounded-2xl border border-border '+styles.card}
      data-variant={variant?.variant.variant_key}>
      <div className={'catalogue-art '+styles.art}>
        <ItemArt large image={variant?.image} category={category} itemName={name} variant={variant?.variant.variant_key}/>
      </div>
      {(remove || quantity>1) && <div className={styles.corner}>{remove || '×'+quantity.toLocaleString()}</div>}
      <div className="grow">
        <h4 className={styles.name}>{name}</h4>
        <p className="catalogue-variant text-[10px] font-bold uppercase tracking-wider">{label}{quantity>1?' · Each':''}</p>
      </div>
      <dl className={styles.stats}>
        <div><dt>Value</dt><dd className={styles.value} title={value??''}>{loading?'…':estimate?.status??compactValue(value==='0'?null:value)}</dd></div>
        <div><dt>RAP</dt><dd className="text-accent" title={rap??''}>{variant?.zeroRap?'Unpriced':compactValue(rap)}</dd></div>
        <div><dt>Demand</dt><dd className={parseFloat(demand)>=7?'text-success':demand==='—'?'text-muted':'text-warning'}>{loading?'…':demand}</dd></div>
      </dl>
      {children && <div className={styles.controls}>{children}</div>}
    </div>
  );
}
