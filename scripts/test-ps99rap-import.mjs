// Offline test: pass path to a temporary @electric-sql/pglite@0.3.14 dist/index.js.
// Optional third argument is an authorized snapshot file (not committed or logged).
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const {PGlite}=await import(pathToFileURL(resolve(process.argv[2])).href);
const db = new PGlite();
const args=process.argv.slice(4);
const dirs=args.length?args:['supabase/migrations'];
const q=(sql,params)=>db.query(sql,params);
const exec=sql=>db.exec(sql);
const fixture={
 Synthetic_Cat:{config_id:'Synthetic Cat',category:'Pet',name:'Synthetic Cat',internal_category:'Huge',modifiers:{variant:0,shiny:false},rap:99999999999999999999n,exists:0},
 Rainbow_Synthetic_Cat:{config_id:'Synthetic Cat',category:'Pet',name:'Rainbow Synthetic Cat',internal_category:'Huge',modifiers:{variant:2,shiny:false},rap:10,exists:1},
 Shiny_Synthetic_Cat:{category:'Pet',name:'Shiny Synthetic Cat',internal_category:'Huge',modifiers:{variant:0,shiny:true},rap:null,exists:2},
 Synthetic_Box:{category:'Box',name:'Synthetic Box',internal_category:'Boxes',modifiers:{variant:0,shiny:false},rap:3,exists:20}
};
const raw=JSON.stringify(fixture,(_,v)=>typeof v==='bigint'?v.toString():v).replace('"99999999999999999999"','99999999999999999999');
try{
 await exec("create role anon noinherit; create role authenticated noinherit; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;");
 for(const dir of dirs)for(const f of readdirSync(dir).sort())if(f.endsWith('.sql')&&!f.includes('schedule_ps99rap')&&!f.includes('enable_ps99rap')&&!f.includes('register_ps99rap')) await exec(readFileSync(dir+'/'+f,'utf8'));
 await exec("insert into public.data_sources(source_key,display_name,base_url,permission_status,attribution_required,attribution_text,allowed_capabilities,reviewed_at,permission_notes) values ('ps99rap','PS99RAP','https://example.invalid','approved',true,'Fixture credit',array['metadata','rap','supply','history'],now(),'Test only');");
 const timestamp = new Date(Date.now()-1000).toISOString();
 const result=await q('select ps99_internal.import_ps99rap_snapshot($1::jsonb,$2::timestamptz) as result',[raw,timestamp]);
 assert.deepEqual(result.rows[0].result,{raw:4,variants:4,items:2,rap:3,exists:3,rejected:0});
 assert.equal((await q("select value_text from public.market_latest where value_text='99999999999999999999'")).rows.length,1);
 assert.equal((await q("select value_text from public.market_latest where value_text='0'")).rows.length,1);
 const archive=await q("select ps99_internal.archive_ps99rap_daily_snapshot() as result");
 assert.deepEqual(archive.rows[0].result,{rap:3,exists:3,capacity_guard:false});
 const twice=await q("select ps99_internal.archive_ps99rap_daily_snapshot() as result");
 assert.deepEqual(twice.rows[0].result,{rap:0,exists:0,capacity_guard:false});
 assert.equal((await q("select value_text from public.market_latest m join public.item_variants v on v.id=m.variant_id where v.variant_key='shiny' and m.metric='rap'")).rows.length,0);
 await exec('set role anon');
 assert.equal(Number((await q('select count(*) n from public.items')).rows[0].n),2);
 assert.equal(Number((await q('select count(value_text) n from public.market_latest')).rows[0].n),6);
 const rank=await q("select * from public.rank_public_catalogue()");
 assert.equal(rank.rows.length,2);
 assert.equal(Number(rank.rows[0].total_count),2);
 const shinies=await q("select * from public.rank_public_catalogue(p_variant=>'shiny')");
 assert.equal(shinies.rows.length,1);
 await assert.rejects(q("select * from public.rank_public_catalogue(p_limit=>61)"));
 await assert.rejects(q("select ps99_internal.import_ps99rap_snapshot('{}',now())"));
 await exec('reset role');
 const retry=await q('select ps99_internal.import_ps99rap_snapshot($1::jsonb,$2::timestamptz) as result',[raw,timestamp]);
 assert.equal(retry.rows[0].result.variants,4);
 assert.equal(Number((await q('select count(*) n from public.item_variants')).rows[0].n),4);
 const newer=raw.replace('99999999999999999999','null');
 const now=new Date().toISOString();
 await q('select ps99_internal.import_ps99rap_snapshot($1::jsonb,$2::timestamptz)',[newer,now]);
 assert.equal((await q("select is_published from public.market_latest where value_text='99999999999999999999'")).rows[0].is_published,false);
 await assert.rejects(q('select ps99_internal.import_ps99rap_snapshot($1::jsonb,$2::timestamptz)',[raw,timestamp]));
 const batch='33333333-3333-4333-8333-333333333333';
 const stageTime=new Date().toISOString();
 await q("insert into ps99_internal.ps99rap_snapshot_parts(snapshot_id,part_no,fetched_at,payload) values ($1,1,$2,$3::jsonb)",[batch,stageTime,newer]);
 await assert.rejects(q('select ps99_internal.finish_ps99rap_snapshot($1,2,4)',[batch]));
 const finished=await q('select ps99_internal.finish_ps99rap_snapshot($1,1,4) as result',[batch]);
 assert.equal(finished.rows[0].result.variants,4);
 assert.equal(Number((await q('select count(*) n from ps99_internal.ps99rap_snapshot_parts')).rows[0].n),0);
 await exec("update public.data_sources set permission_status='revoked',allowed_capabilities='{}' where source_key='ps99rap';");
 await assert.rejects(q('select ps99_internal.import_ps99rap_snapshot($1::jsonb,$2::timestamptz)',[raw,new Date().toISOString()]));
 await exec('set role anon');
 assert.equal(Number((await q('select count(*) n from public.items')).rows[0].n),0);
 await exec('reset role');
 console.log('PASS exact-value, explicit zero and missing RAP, stable variants, deduplication, freshness, ownership/permission and revocation checks');
 if(process.argv[3]&&process.argv[3]!=='-'){
   // This same disposable database also verifies the actual payload. The earlier
   // fixture has a deliberately smaller catalogue count than the real snapshot.
   await exec("update public.data_sources set permission_status='approved',allowed_capabilities=array['metadata','rap','supply'] where source_key='ps99rap';");
   const real=readFileSync(process.argv[3],'utf8');
   const report=await q('select ps99_internal.import_ps99rap_snapshot($1::jsonb,$2::timestamptz) as result',[real,new Date().toISOString()]);
   console.log('Real snapshot validation (disposable database, counts only):',report.rows[0].result);
 }
}finally{await db.close();}
