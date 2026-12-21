// Owner-scoped browser reads and writes. Database RLS is the actual security boundary.
import { getSupabaseClient } from './client';
import { validQuantity } from './trade-math';
export type CollectionKind = 'user_inventory' | 'user_wishlist';
export type CollectionEntry = {variant_id:number; quantity:number};
export type PrivateAccount = {displayName:string|null; inventory:CollectionEntry[]; wishlist:CollectionEntry[]};

function client() {
  const c = getSupabaseClient();
  if (!c) throw new Error('Account connection unavailable');
  return c;
}
function checkId(id:number) {
  if (!Number.isSafeInteger(id)||id<=0) throw new Error('Invalid variant');
}
function checkedCollection(table:CollectionKind): CollectionKind {
  if (table!=='user_inventory'&&table!=='user_wishlist') throw new Error('Invalid collection');
  return table;
}
function checkName(name:string) {
  if(name!==name.trim()||[...name].length<1||[...name].length>32||/[\u0000-\u001f\u007f-\u009f]/u.test(name)) throw new Error('Use a display name of 1–32 characters.');
}
export async function readAccount(userId:string):Promise<PrivateAccount> {
  const c=client();
  const [profile, inventory, wishlist]=await Promise.all([
    c.from('account_profiles').select('user_id,display_name').eq('user_id',userId).maybeSingle(),
    c.from('user_inventory').select('user_id,variant_id,quantity').eq('user_id',userId).order('variant_id').limit(501),
    c.from('user_wishlist').select('user_id,variant_id,quantity').eq('user_id',userId).order('variant_id').limit(501),
  ]);
  if(profile.error||inventory.error||wishlist.error) throw new Error('Account data unavailable');
  if(profile.data&&(profile.data.user_id!==userId||typeof profile.data.display_name!=='string')) throw new Error('Unexpected account response');
  const parse=(rows:unknown):CollectionEntry[]=>{
    if(!Array.isArray(rows)||rows.length>500) throw new Error('Unexpected collection response');
    const ids=new Set<number>();
    return rows.map(r=>{
      if(!r||r.user_id!==userId||!Number.isSafeInteger(r.variant_id)||r.variant_id<=0||!validQuantity(r.quantity)||ids.has(r.variant_id)) throw new Error('Unexpected collection response');
      ids.add(r.variant_id);return {variant_id:r.variant_id,quantity:r.quantity};
    });
  };
  return {displayName:profile.data?.display_name??null,inventory:parse(inventory.data),wishlist:parse(wishlist.data)};
}
export async function saveDisplayName(userId:string,name:string,exists:boolean) {
  checkName(name);
  const c=client();
  const result=exists?await c.from('account_profiles').update({display_name:name}).eq('user_id',userId).select('user_id').single()
    :await c.from('account_profiles').insert({user_id:userId,display_name:name}).select('user_id').single();
  if(result.error||result.data?.user_id!==userId) throw new Error('Display name could not be saved');
}
export async function saveEntry(userId:string,table:CollectionKind,variantId:number,qty:number,exists:boolean) {
  checkId(variantId);
  if(!validQuantity(qty)) throw new Error('Invalid quantity');
  const query=client().from(checkedCollection(table));
  // Separate insert and update: do not attempt to update immutable owner or variant keys.
  const response=exists?await query.update({quantity:qty}).eq('user_id',userId).eq('variant_id',variantId).select('user_id,variant_id,quantity').single()
    :await query.insert({user_id:userId,variant_id:variantId,quantity:qty}).select('user_id,variant_id,quantity').single();
  if(response.error||response.data?.user_id!==userId||response.data.variant_id!==variantId||response.data.quantity!==qty) throw new Error('Collection change could not be saved');
}
export async function removeEntry(userId:string,table:CollectionKind,variantId:number) {
  checkId(variantId);
  const result=await client().from(checkedCollection(table)).delete().eq('user_id',userId).eq('variant_id',variantId).select('user_id,variant_id').single();
  if(result.error||result.data?.user_id!==userId||result.data.variant_id!==variantId) throw new Error('Collection change could not be saved');
}
