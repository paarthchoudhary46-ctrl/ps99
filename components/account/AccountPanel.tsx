'use client';
import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import type {Session} from '@supabase/supabase-js';
import {Button} from '@/components/ui/Button';
import {DataNotice,VariantPicker,Credit,inputClass} from '@/components/catalogue/Shared';
import {getSupabaseClient} from '@/lib/supabase/client';
import {readAccount,saveDisplayName,saveEntry,removeEntry,type PrivateAccount,type CollectionKind} from '@/lib/supabase/account-data';
import {loadCatalogue,loadCatalogueByVariantIds,variantLabel,variantValue,type CataloguePage} from '@/lib/supabase/catalogue-view';
import {MAX_QUANTITY,validQuantity,totalInventory,formatGems} from '@/lib/supabase/trade-math';

const ENABLED=process.env.NEXT_PUBLIC_PS99_ACCOUNTS_ENABLED==='true';
const panel='rounded-2xl border border-border bg-surface p-5';
const field='block text-sm text-muted';
function Field({label,children}:{label:string;children:ReactNode}){return <label className={field}>{label}<span className="mt-1 block">{children}</span></label>;}
function AccountAuth(){
  const [session,setSession]=useState<Session|null>(null);
  const [ready,setReady]=useState(false);
  const [recover,setRecover]=useState(false);
  const [mode,setMode]=useState<'login'|'signup'|'reset'>('login');
  const [email,setEmail]=useState(''),[password,setPassword]=useState('');
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[problem,setProblem]=useState('');
  useEffect(()=>{
    const client=getSupabaseClient();
    if(!client){setProblem('The account connection is unavailable.');setReady(true);return;}
    let active=true, observed=false;
    const {data:{subscription}}=client.auth.onAuthStateChange((event,next)=>{
      if(!active)return;
      observed=true;setSession(next);setReady(true);
      if(event==='PASSWORD_RECOVERY')setRecover(true);
      if(event==='SIGNED_OUT'){setRecover(false);setPassword('');setEmail('');}
    });
    client.auth.getSession().then(({data,error})=>{if(active&&!observed){setSession(data.session);setReady(true);if(error)setProblem('Could not restore your session.');}});
    return ()=>{active=false;subscription.unsubscribe();};
  },[]);
  async function submit(e:FormEvent){
    e.preventDefault(); const c=getSupabaseClient();if(!c||busy)return;
    setBusy(true);setProblem('');setMessage('');
    try{
      const redirect=window.location.origin+'/account/';
      if(recover){
        const {error}=await c.auth.updateUser({password});
        if(error)throw error; setRecover(false);setMessage('Password updated.');
      }else if(mode==='login'){
        const {error}=await c.auth.signInWithPassword({email:email.trim(),password});
        if(error)throw error;
      }else if(mode==='signup'){
        const {error}=await c.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:redirect}});
        if(error)throw error;setMessage('If confirmation is required, check your email for the next step.');
      }else{
        const {error}=await c.auth.resetPasswordForEmail(email.trim(),{redirectTo:redirect});
        if(error)throw error;setMessage('If the address is eligible, a password-reset email will be sent.');
      }
    }catch{setProblem('The request could not be completed. Check your details and try again later.');}
    finally{setPassword('');setBusy(false);}
  }
  async function logout(){const c=getSupabaseClient();if(!c||busy)return;setBusy(true);setProblem('');try{const {error}=await c.auth.signOut({scope:'local'});if(error)throw error;setSession(null);setMessage('Signed out.');}catch{setProblem('Sign out failed. Please try again.');}finally{setBusy(false);}}
  if(!ready)return <p role="status">Loading your session…</p>;
  return <div className="space-y-4">
    {problem&&<DataNotice title="Account request unavailable" text={problem} error/>}
    {message&&<p role="status" className="text-sm text-muted">{message}</p>}
    {!session||recover?<form className={panel+' max-w-lg space-y-4'} onSubmit={submit}>
      <h2 className="text-xl font-bold">{recover?'Choose a new password':mode==='login'?'Sign in':mode==='signup'?'Create account':'Reset password'}</h2>
      {!recover&&<Field label="Email"><input className={inputClass} type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></Field>}
      {(recover||mode!=='reset')&&<Field label="Password"><input className={inputClass} type="password" autoComplete={recover||mode==='signup'?'new-password':'current-password'} required minLength={recover||mode==='signup'?8:1} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/></Field>}
      <Button type="submit" loading={busy}>{recover?'Update password':mode==='login'?'Sign in':mode==='signup'?'Create account':'Send reset email'}</Button>
      {!recover&&<div className="flex flex-wrap gap-2">{(['login','signup','reset'] as const).filter(m=>m!==mode).map(m=><Button key={m} type="button" size="sm" variant="ghost" disabled={busy} onClick={()=>{setMode(m);setPassword('');setProblem('');setMessage('');}}>{m==='login'?'Sign in':m==='signup'?'Create account':'Forgot password?'}</Button>)}</div>}
      {recover&&<Button type="button" variant="ghost" onClick={logout} disabled={busy}>Cancel and sign out</Button>}
    </form>:<><div className="flex justify-end"><Button variant="secondary" onClick={logout} loading={busy}>Sign out</Button></div><PrivateDashboard key={session.user.id} userId={session.user.id}/></>}
  </div>;
}
function PrivateDashboard({userId}:{userId:string}){
  const [account,setAccount]=useState<PrivateAccount|null>(null);
  const [catalogue,setCatalogue]=useState<CataloguePage|null>(null);
  const [tab,setTab]=useState<'inventory'|'wishlist'>('inventory');
  const [name,setName]=useState('');
  const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[reload,setReload]=useState(0);
  const [error,setError]=useState(''),[priceError,setPriceError]=useState(''),[message,setMessage]=useState('');
  const [source,setSource]=useState(''),[metric,setMetric]=useState<'rap'|'community'>('rap');
  const [term,setTerm]=useState(''),[results,setResults]=useState<CataloguePage|null>(null),[searchBusy,setSearchBusy]=useState(false),[searchError,setSearchError]=useState('');
  const [selected,setSelected]=useState<Record<number,number>>({}),[drafts,setDrafts]=useState<Record<number,string>>({});
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  useEffect(()=>{
    let alive=true;setLoading(true);setError('');setPriceError('');setCatalogue(null);setAccount(null);
    (async()=>{
      try{
        const a=await readAccount(userId);
        if(!alive)return;
        setAccount(a);setName(a.displayName??'');setDrafts({});
        // Load only selected list: each private collection has a maximum of 500 variants.
        try{const c=await loadCatalogueByVariantIds(a[tab].map(r=>r.variant_id));if(alive)setCatalogue(c);}
        catch{if(alive)setPriceError('Published item details could not be loaded. Your quantities are still available.');}
      }catch{if(alive)setError('Could not load your private lists. Please try again.');}
      finally{if(alive)setLoading(false);}
    })();return()=>{alive=false;};
  },[userId,tab,reload]);
  const list=account?.[tab]??[],table:CollectionKind=tab==='inventory'?'user_inventory':'user_wishlist';
  const variants=new Map((catalogue?.items??[]).flatMap(item=>item.variants.map(v=>[v.variant.id,{item,v}] as const)));
  const sources=[...(catalogue?.sources.values()??[])], sourceKey=sources.some(s=>s.source_key===source)?source:sources[0]?.source_key??'';
  const amount=account?totalInventory(list.map(r=>({quantity:r.quantity,unit:variantValue(variants.get(r.variant_id)?.v,sourceKey,metric)}))):null;
  async function mutate(action:()=>Promise<void>,success:string){
    if(busy||loading)return;setBusy(true);setError('');setMessage('');
    try{await action();if(mounted.current){setMessage(success);setReload(r=>r+1);}}
    catch{if(mounted.current)setError('Could not save the change. Refresh your collection and try again.');}
    finally{if(mounted.current)setBusy(false);}
  }
  async function search(e:FormEvent){
    e.preventDefault();if(searchBusy)return;setSearchBusy(true);setSearchError('');setResults(null);
    try{const p=await loadCatalogue({...(term.trim()?{search:term.trim()}:{}),limit:12});if(mounted.current){setResults(p);setSelected({});}}
    catch{if(mounted.current)setSearchError('Could not search the published catalogue.');}
    finally{if(mounted.current)setSearchBusy(false);}
  }
  return <div className="space-y-5">
    <p className="text-sm text-muted">Your lists are private, self-reported and not synced to Roblox. An estimate does not verify ownership or include items you have not entered.</p>
    {error&&<DataNotice title="Account data unavailable" text={error} error/>}
    {message&&<p role="status" className="text-sm text-muted">{message}</p>}
    <form className={panel+' flex flex-wrap items-end gap-3'} onSubmit={e=>{e.preventDefault();if(account)void mutate(()=>saveDisplayName(userId,name.trim(),account.displayName!==null),'Display name saved.');}}>
      <div className="min-w-[180px] flex-1"><Field label="Private display name"><input className={inputClass} value={name} maxLength={32} required onChange={e=>setName(e.target.value)} disabled={loading||busy}/></Field></div><Button type="submit" disabled={!account||loading||busy}>Save name</Button>
    </form>
    <div className="flex flex-wrap gap-2"><Button variant={tab==='inventory'?'primary':'secondary'} disabled={loading||busy} onClick={()=>setTab('inventory')}>Inventory</Button><Button variant={tab==='wishlist'?'primary':'secondary'} disabled={loading||busy} onClick={()=>setTab('wishlist')}>Wishlist</Button><Button variant="ghost" disabled={loading||busy} onClick={()=>setReload(r=>r+1)}>Refresh</Button></div>
    <section className={panel}>
      <h2 className="text-xl font-bold">{tab==='inventory'?'Your inventory':'Your wishlist'}</h2>
      {loading?<p role="status" className="mt-3 text-sm text-muted">Loading collection…</p>:account&&<>
        {priceError&&<p role="alert" className="mt-2 text-sm text-warning">{priceError}</p>}
        {tab==='inventory'&&amount&&<div className="my-4 space-y-3 rounded-xl border border-border p-4">
          <div className="grid gap-2 sm:grid-cols-2"><Field label="Metric"><select className={inputClass} value={metric} onChange={e=>setMetric(e.target.value as 'rap'|'community')}><option value="rap">RAP</option><option value="community">Community value</option></select></Field><Field label="Source"><select className={inputClass} value={sourceKey} onChange={e=>setSource(e.target.value)} disabled={!sources.length}>{!sources.length?<option value="">No published source</option>:sources.map(s=><option key={s.source_key} value={s.source_key}>{s.display_name}</option>)}</select></Field></div>
          <p className="text-sm text-muted">Estimated total (gems)</p><p className="break-all font-display text-3xl font-bold">{priceError?'Unavailable':formatGems(amount.value)}</p>
          {amount.missing>0&&<p className="text-sm text-warning">{amount.missing} variant(s) have no selected published value. Known subtotal: {formatGems(amount.known)} gems.</p>}
          {sourceKey&&catalogue?.sources.get(sourceKey)&&<Credit source={catalogue.sources.get(sourceKey)!}/>}
        </div>}
        <p className="my-3 text-sm text-muted">{list.length}/500 distinct variants</p>
        {!list.length?<p className="text-sm text-muted">Your {tab} is empty. Search published items below to add them.</p>:<ul className="divide-y divide-border">{list.map(r=>{
          const found=variants.get(r.variant_id),value=variantValue(found?.v,sourceKey,metric);
          const qty=Number(drafts[r.variant_id]??r.quantity);
          return <li key={r.variant_id} className="flex flex-wrap items-end gap-3 py-3"><div className="min-w-[130px] flex-1"><p className="font-medium">{found?.item.item.display_name??'Unavailable variant #'+r.variant_id}</p><p className="text-xs text-muted">{found?variantLabel(found.v.variant):'Not currently visible'}{tab==='inventory'?' · '+(value===null?'Value unavailable':formatGems(BigInt(value))+' gems each'):''}</p></div><Field label="Quantity"><input className={inputClass+' w-24'} type="number" min={1} max={MAX_QUANTITY} value={drafts[r.variant_id]??r.quantity} disabled={busy} onChange={e=>setDrafts(d=>({...d,[r.variant_id]:e.target.value}))}/></Field><Button size="sm" variant="secondary" disabled={busy||!validQuantity(qty)||qty===r.quantity} onClick={()=>void mutate(()=>saveEntry(userId,table,r.variant_id,qty,true),'Quantity saved.')}>Save</Button><Button size="sm" variant="ghost" disabled={busy} onClick={()=>void mutate(()=>removeEntry(userId,table,r.variant_id),'Item removed.')}>Remove</Button></li>;
        })}</ul>}
      </>}
    </section>
    <section className={panel}><h2 className="mb-3 text-lg font-bold">Add to {tab}</h2><form onSubmit={search} className="flex gap-2"><label className="min-w-0 flex-1"><span className="sr-only">Search published items</span><input className={inputClass} placeholder="Search published items…" value={term} maxLength={80} onChange={e=>setTerm(e.target.value)}/></label><Button type="submit" loading={searchBusy}>Search</Button></form>
      {searchError&&<p role="alert" className="mt-3 text-sm text-warning">{searchError}</p>}
      {results&&!results.items.length&&<p className="mt-3 text-sm text-muted">No matching published items.</p>}
      {results&&<ul className="mt-3 divide-y divide-border">{results.items.map(item=>{
        const v=item.variants.find(x=>x.variant.id===selected[item.item.id])??item.variants[0];
        const entry=list.find(r=>r.variant_id===v?.variant.id);
        return <li key={item.item.id} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-[140px] flex-1"><p className="font-medium">{item.item.display_name}</p><VariantPicker item={item} selected={v} onChange={id=>setSelected(s=>({...s,[item.item.id]:id}))}/></div><Button size="sm" variant="secondary" disabled={!account||!v||busy||loading||Boolean(entry&&entry.quantity>=MAX_QUANTITY)||(!entry&&list.length>=500)} onClick={()=>v&&void mutate(()=>saveEntry(userId,table,v.variant.id,(entry?.quantity??0)+1,Boolean(entry)),'Item added.')}>Add one</Button></li>;
      })}</ul>}
      {results?.nextCursor!==null&&results&&<p className="mt-3 text-xs text-muted">Narrow your search for more matching items.</p>}
    </section>
  </div>;
}
export function AccountPanel(){return ENABLED?<AccountAuth/>:<DataNotice title="Accounts are not enabled yet" text="Private inventory and wishlist functionality is prepared. Sign-in will be enabled after the database and email settings are verified."/>;}
