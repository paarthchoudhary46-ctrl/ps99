// Real Supabase SDK over mocked HTTP. No credentials or database access.
import assert from 'node:assert/strict';
import {readAccount,saveDisplayName,saveEntry,removeEntry} from '../lib/supabase/account-data';
const uid='11111111-1111-4111-8111-111111111111';
const other='22222222-2222-4222-8222-222222222222';
const entry={user_id:uid,variant_id:1,quantity:2};
const profile={user_id:uid,display_name:'Test'};
const calls:{url:URL;method:string;body:unknown}[]=[];
let badOwner=false, fail=false;
async function main(){
  Object.defineProperty(globalThis,'window',{configurable:true,value:{}});
  process.env.NEXT_PUBLIC_SUPABASE_URL='https://example.invalid';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='sb_publishable_mock_for_tests';
  const orig=globalThis.fetch;
  globalThis.fetch=async(input,init)=>{
    const u=new URL(input instanceof Request?input.url:input.toString());
    assert.equal(u.origin,'https://example.invalid');
    const method=init?.method??'GET', body=typeof init?.body==='string'?JSON.parse(init.body):null;
    calls.push({url:u,method,body});
    const table=u.pathname.split('/').at(-1);
    if(fail)return new Response(JSON.stringify({message:'mock private error'}),{status:403,headers:{'content-type':'application/json'}});
    let data:unknown;
    if(method==='GET'){
      assert.equal(u.searchParams.get('user_id'),'eq.'+uid);
      data=table==='account_profiles'?[profile]:table==='user_inventory'?[{...entry,user_id:badOwner?other:uid}]:[];
    }else if(table==='account_profiles')data={user_id:uid};
    else data=entry;
    return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});
  };
  try{
    const a=await readAccount(uid);
    assert.deepEqual(a,{displayName:'Test',inventory:[{variant_id:1,quantity:2}],wishlist:[]});
    badOwner=true;await assert.rejects(()=>readAccount(uid));badOwner=false;
    await saveDisplayName(uid,'New name',true);
    assert.deepEqual(calls.at(-1)?.body,{display_name:'New name'});
    await saveEntry(uid,'user_inventory',1,2,false);
    assert.deepEqual(calls.at(-1)?.body,{user_id:uid,variant_id:1,quantity:2});
    await saveEntry(uid,'user_inventory',1,2,true);
    assert.equal(calls.at(-1)?.method,'PATCH');
    assert.deepEqual(calls.at(-1)?.body,{quantity:2});
    assert.equal(calls.at(-1)?.url.searchParams.get('user_id'),'eq.'+uid);
    assert.equal(calls.at(-1)?.url.searchParams.get('variant_id'),'eq.1');
    await removeEntry(uid,'user_wishlist',1);
    assert.equal(calls.at(-1)?.method,'DELETE');
    assert.equal(calls.at(-1)?.url.searchParams.get('user_id'),'eq.'+uid);
    assert.equal(calls.at(-1)?.url.searchParams.get('variant_id'),'eq.1');
    const n=calls.length;
    await assert.rejects(()=>saveEntry(uid,'user_inventory',1,0,false));
    await assert.rejects(()=>saveEntry(uid,'user_inventory',1,1000001,false));
    await assert.rejects(()=>saveDisplayName(uid,' ',false));
    assert.equal(calls.length,n);
    fail=true;await assert.rejects(()=>readAccount(uid));await assert.rejects(()=>removeEntry(uid,'user_inventory',1));
    console.log('PASS owner-filtered private account adapters, bounded quantities and error handling');
  }finally{globalThis.fetch=orig;delete (globalThis as {window?:unknown}).window;}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
