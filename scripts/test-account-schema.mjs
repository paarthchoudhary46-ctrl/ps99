// Run with an isolated installation of @electric-sql/pglite. No hosted DB or credentials.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const {PGlite}= await import(pathToFileURL(resolve(process.argv[2])).href);
import {readdirSync, readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const roots=process.argv.slice(3);
if (!roots.length) roots.push('supabase/migrations');
const u1='11111111-1111-4111-8111-111111111111',u2='22222222-2222-4222-8222-222222222222';
const exec=sql=>db.exec(sql);
const rows=async sql=>(await db.query(sql)).rows;
const role=async (r,u='')=>{await exec('reset role;');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[u]);await exec('set role '+r)};
const denied=async sql=>{let err;try{await exec(sql)}catch(e){err=e;}assert.ok(err,'expected SQL denied');return err.code};
try {
 await exec(`create role anon noinherit; create role authenticated noinherit; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`);
 for(const dir of roots) for(const f of readdirSync(dir).sort()) if(f.endsWith('.sql')) {
  try{await exec(readFileSync(dir+'/'+f,'utf8'))}catch(e){throw new Error(f+': '+e.message,{cause:e})}
 }
 console.log('All existing and draft migrations loaded');
 await exec(`insert into auth.users values ('${u1}'),('${u2}');
 insert into public.data_sources(source_key,display_name,base_url,permission_status,attribution_required,attribution_text,allowed_capabilities,reviewed_at,permission_notes)
 values ('fixture','Synthetic source','https://example.invalid','approved',true,'Fixture credit',array['metadata','images'],now(),'Local test only'),('other','Other','https://example.invalid','approved',false,null,array['images'],now(),'Local test only');
 insert into public.items(canonical_key,slug,display_name,game_category,source_id,is_published,published_at) values ('Pets:Fixture','fixture','Fixture Pet','Pets',1,true,now());
 insert into public.item_variants(item_id,variant_key,source_id,is_published,published_at) select 1,'variant-'||n,1,true,now() from generate_series(1,501) n;
 insert into public.item_variants(item_id,variant_key,source_id) values (1,'private',1);
 insert into public.item_images(variant_id,source_id,source_key,asset_id,image_url,permission_status,permission_evidence,is_published,published_at,reviewed_at) values (1,1,'fixture','asset1','https://example.invalid/asset1.png','approved','Synthetic only',true,now(),now());`);
 assert.equal(await denied("insert into public.item_images(variant_id,source_id,source_key,asset_id,image_url) values (1,1,'other','asset2','https://example.invalid/a.png')"),'23503');
 await role('anon');
 assert.deepEqual(await rows('select source_key from public.item_images'),[{source_key:'fixture'}]);
 assert.equal(await denied('select source_id from public.item_images'),'42501');
 assert.equal(await denied('select * from public.user_inventory'),'42501');
 await role('authenticated',u1);
 await exec(`insert into public.account_profiles(user_id,display_name) values ('${u1}','Test one'); insert into public.user_inventory(user_id,variant_id,quantity) values ('${u1}',1,5); insert into public.user_wishlist(user_id,variant_id,quantity) values ('${u1}',1,2);`);
 assert.equal(await denied(`insert into public.user_wishlist(user_id,variant_id,quantity) values ('${u2}',1,1)`),'42501');
 assert.equal(await denied(`insert into public.user_inventory(user_id,variant_id,quantity) values ('${u1}',502,1)`),'42501');
 assert.equal(await denied("update public.user_inventory set user_id='"+u2+"'"),'42501');
 await exec('update public.user_inventory set quantity=7 where variant_id=1');
 assert.deepEqual(await rows('select quantity from public.user_inventory'),[{quantity:7}]);
 await role('authenticated',u2);
 assert.deepEqual(await rows('select * from public.user_inventory'),[]);
 assert.deepEqual(await rows('select * from public.account_profiles'),[]);
 await exec(`update public.user_inventory set quantity=9 where user_id='${u1}'; delete from public.user_wishlist where user_id='${u1}'; insert into public.user_inventory(user_id,variant_id,quantity) values ('${u2}',1,1);`);
 assert.deepEqual(await rows('select quantity from public.user_inventory'),[{quantity:1}]);
 await role('authenticated',u1);
 assert.deepEqual(await rows('select quantity from public.user_inventory'),[{quantity:7}]);
 assert.deepEqual(await rows('select quantity from public.user_wishlist'),[{quantity:2}]);
 await exec(`insert into public.user_inventory(user_id,variant_id,quantity) select '${u1}',n,1 from generate_series(2,500)n;`);
 assert.equal(await denied(`insert into public.user_inventory(user_id,variant_id,quantity) values ('${u1}',501,1)`),'23514');
 await exec(`insert into public.user_inventory(user_id,variant_id,quantity) values ('${u1}',1,8) on conflict (user_id,variant_id) do update set quantity=excluded.quantity;`);
 assert.deepEqual(await rows('select quantity from public.user_inventory where variant_id=1'),[{quantity:8}]);
 assert.equal(await denied('update public.user_inventory set quantity=1000001 where variant_id=1'),'23514');
 await exec('reset role;');
 await exec("update public.data_sources set permission_status='revoked',allowed_capabilities='{}' where source_key='fixture'");
 await role('anon');
 assert.deepEqual(await rows('select source_key from public.item_images'),[]);
 await exec('reset role;');
 await exec(`delete from auth.users where id='${u1}'`);
 assert.equal(Number((await rows('select count(*) n from public.user_inventory'))[0].n),1);
 console.log('PASS: image FK/source visibility, anon denial, cross-account RLS, unpublished variant denial, immutable owner, quota limit, update, cascade deletion and source revocation.');
} finally {await db.close();}
