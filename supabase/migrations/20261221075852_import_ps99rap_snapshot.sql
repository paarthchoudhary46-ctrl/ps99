-- Source-scoped administrator-only importer. No user data, credentials or arbitrary network URL.
-- Approved scope: provider item metadata, live RAP and pet supply; no artwork, commercial use,
-- provider history backfill or community values. Keep external IDs namespaced.
create function ps99_internal.import_ps99rap_snapshot(p_snapshot jsonb, p_fetched_at timestamptz)
returns jsonb language plpgsql security invoker set search_path = '' as $body$
declare
  sid bigint;
  n_raw integer;
  n_valid integer;
  n_items integer;
  n_rap integer;
  n_exists integer;
  catalogue_run bigint;
  rap_run bigint;
  exists_run bigint;
  n_new_variants integer;
  n_new_rap integer;
  n_new_exists integer;
  n_rap_updates integer;
  n_exists_updates integer;
  stamp timestamptz := clock_timestamp();
begin
  if p_snapshot is null or jsonb_typeof(p_snapshot) <> 'object'
     or p_fetched_at is null or not isfinite(p_fetched_at) or p_fetched_at > stamp
     or p_fetched_at < stamp - interval '1 day'
     or pg_column_size(p_snapshot) > 25 * 1024 * 1024 then
    raise exception 'Invalid PS99RAP snapshot';
  end if;
  if pg_database_size(current_database()) > 350 * 1024 * 1024 then
    raise exception 'PS99RAP import paused: database capacity safeguard';
  end if;
  select ds.id into sid from public.data_sources ds
    where ds.source_key='ps99rap' and ds.permission_status='approved'
      and array['metadata','rap','supply']::text[] <@ ds.allowed_capabilities
      and ds.attribution_required and length(btrim(ds.attribution_text))>0
    for update;
  if sid is null then raise exception 'PS99RAP source is not approved'; end if;

  select count(*) into n_raw from jsonb_each(p_snapshot);
  if n_raw < 1 or n_raw > 30000 then raise exception 'Invalid snapshot size'; end if;
  -- The upstream payload uses an object keyed by stable provider item IDs. Variant
  -- prefixes are checked against the explicit modifiers and an exact base ID+category.
  create temporary table ps99rap_raw on commit drop as
  select e.key as provider_key, e.value->>'category' as category,
    e.value->>'name' as display_name, nullif(btrim(e.value->>'internal_category'),'') as kind,
    nullif(e.value->>'config_id','') as config_id,
    e.value->'modifiers' as mods,
    e.value->'modifiers'->>'variant' as variant_code,
    e.value->'modifiers'->>'shiny' = 'true' as shiny,
    case when jsonb_typeof(e.value->'rap')='number' then (e.value->>'rap')::numeric end as rap,
    case when jsonb_typeof(e.value->'exists')='number' then (e.value->>'exists')::numeric end as supply
  from jsonb_each(p_snapshot) e
  where jsonb_typeof(e.value)='object'
    and length(e.key) between 1 and 140 and btrim(e.key)=e.key and e.key !~ '[[:cntrl:]]'
    and jsonb_typeof(e.value->'name')='string'
    and length(btrim(e.value->>'name')) between 1 and 150 and e.value->>'name' !~ '[[:cntrl:]]'
    and (nullif(btrim(e.value->>'internal_category'),'') is null or
         (length(e.value->>'internal_category')<=150 and e.value->>'internal_category' !~ '[[:cntrl:]]'))
    and e.value->>'category' in ('Pet','Egg','Booth','Hoverboard','Enchant','Potion','XPPotion','Charm','Misc','Lootbox','Ultimate','Fruit','Seed','Box')
    and jsonb_typeof(e.value->'modifiers')='object'
    and ((e.value->'modifiers') - 'variant'::text - 'shiny'::text)='{}'::jsonb
    and jsonb_typeof(e.value->'modifiers'->'variant')='number'
    and e.value->'modifiers'->>'variant' in ('0','1','2')
    and jsonb_typeof(e.value->'modifiers'->'shiny')='boolean'
    and (e.value->>'category'='Pet' or e.value->'modifiers'->>'variant'='0')
    and (e.value->'rap' is null or e.value->'rap'='null'::jsonb or
         case when jsonb_typeof(e.value->'rap')='number' then
           (e.value->>'rap')::numeric >= 0 and (e.value->>'rap')::numeric < 100000000000000000000::numeric
           and trunc((e.value->>'rap')::numeric)=(e.value->>'rap')::numeric else false end)
    and (e.value->'exists' is null or e.value->'exists'='null'::jsonb or
         case when jsonb_typeof(e.value->'exists')='number' then
           (e.value->>'exists')::numeric >= 0 and (e.value->>'exists')::numeric < 100000000000000000000::numeric
           and trunc((e.value->>'exists')::numeric)=(e.value->>'exists')::numeric else false end);
  create unique index on pg_temp.ps99rap_raw(provider_key);

  create temporary table ps99rap_rows on commit drop as
  with prefixed as (
    select r.*, (case when r.shiny then 'Shiny_' else '' end ||
      case r.variant_code when '1' then 'Golden_' when '2' then 'Rainbow_' else '' end) as prefix
    from pg_temp.ps99rap_raw r
  )
  select p.provider_key, p.category, p.mods,
    'ps99rap:' || b.category || ':' || b.provider_key as canonical_key,
    'rap-' || left(trim(both '-' from regexp_replace(lower(b.provider_key),'[^a-z0-9]+','-','g')),87)
      || '-' || left(md5(b.category || ':' || b.provider_key),16) as slug,
    btrim(b.display_name) as display_name, b.kind,
    case b.category when 'Pet' then 'Pets' when 'Egg' then 'Eggs' when 'Booth' then 'Booths'
      when 'Hoverboard' then 'Hoverboards' when 'Enchant' then 'Enchants' when 'Potion' then 'Potions'
      when 'XPPotion' then 'XPPotions' when 'Charm' then 'Charms' when 'Misc' then 'MiscItems'
      when 'Lootbox' then 'Lootboxes' when 'Ultimate' then 'Ultimates' when 'Fruit' then 'Fruits'
      when 'Seed' then 'Seeds' when 'Box' then 'Boxes' end as game_category,
    case p.variant_code when '1' then case when p.shiny then 'golden-shiny' else 'golden' end
      when '2' then case when p.shiny then 'rainbow-shiny' else 'rainbow' end
      else case when p.shiny then 'shiny' when p.category='Pet' then 'normal' else 'base' end end as variant_key,
    case when p.category='Pet' then case p.variant_code when '1' then 'golden' when '2' then 'rainbow' else 'normal' end end as pet_type,
    p.shiny, p.rap, case when p.category='Pet' then p.supply end as supply
  from prefixed p
  join pg_temp.ps99rap_raw b on b.provider_key=substr(p.provider_key,length(p.prefix)+1)
    and b.category=p.category and b.kind is not distinct from p.kind
    and b.variant_code='0' and not b.shiny
    and (b.config_id is null or p.config_id is null or b.config_id=p.config_id)
  where left(p.provider_key,length(p.prefix))=p.prefix
    and trim(both '-' from regexp_replace(lower(b.provider_key),'[^a-z0-9]+','-','g'))<>'';
  create unique index on pg_temp.ps99rap_rows(canonical_key,variant_key);
  create unique index on pg_temp.ps99rap_rows(provider_key);
  select count(*), count(distinct canonical_key), count(rap), count(supply)
    into n_valid,n_items,n_rap,n_exists from pg_temp.ps99rap_rows;
  if n_valid=0 or n_valid < n_raw * 0.99 or n_rap=0 or n_exists=0 then
    raise exception 'PS99RAP response failed completeness validation';
  end if;
  -- A suspiciously small future snapshot must not overwrite or erase the catalogue.
  if exists(select 1 from public.import_runs where source_id=sid and dataset='catalogue'
    and status='succeeded' and records_fetched>n_raw*1.2) then
    raise exception 'PS99RAP snapshot unexpectedly shrank';
  end if;
  if exists(select 1 from pg_temp.ps99rap_rows r join public.items i on i.canonical_key=r.canonical_key
    where i.source_id<>sid or i.slug<>r.slug) then raise exception 'Catalogue identity conflict'; end if;
  if exists(select 1 from pg_temp.ps99rap_rows r join public.items i on i.canonical_key=r.canonical_key
      join public.item_variants v on v.item_id=i.id and v.variant_key=r.variant_key
      where v.source_id<>sid or v.pet_type is distinct from r.pet_type or v.shiny is distinct from r.shiny
      or v.modifiers is distinct from r.mods) then raise exception 'Variant identity conflict'; end if;
  if exists(select 1 from public.market_latest where source_id=sid and fetched_at>p_fetched_at) then
    raise exception 'Stale PS99RAP snapshot';
  end if;
  select count(*) into n_new_variants from pg_temp.ps99rap_rows r
    where not exists(select 1 from public.items i join public.item_variants v on v.item_id=i.id
      where i.canonical_key=r.canonical_key and v.variant_key=r.variant_key);
  insert into public.import_runs(source_id,dataset,status,records_fetched,records_rejected)
    values(sid,'catalogue','running',n_raw,n_raw-n_valid) returning id into catalogue_run;

  insert into public.items(canonical_key,slug,display_name,game_category,kind,source_id,first_seen_at,last_seen_at,is_published,published_at)
  select distinct canonical_key,slug,display_name,game_category,kind,sid,p_fetched_at,p_fetched_at,true,stamp from pg_temp.ps99rap_rows
  on conflict(canonical_key) do update set display_name=excluded.display_name,kind=excluded.kind,
    last_seen_at=greatest(items.last_seen_at,excluded.last_seen_at),
    is_published=true,published_at=coalesce(items.published_at,excluded.published_at)
  where items.source_id=sid and items.last_seen_at<=excluded.last_seen_at;

  insert into public.item_variants(item_id,variant_key,pet_type,shiny,modifiers,source_id,first_seen_at,last_seen_at,is_published,published_at)
  select i.id,r.variant_key,r.pet_type,r.shiny,r.mods,sid,p_fetched_at,p_fetched_at,true,stamp
  from pg_temp.ps99rap_rows r join public.items i on i.canonical_key=r.canonical_key
  on conflict(item_id,variant_key) do update set last_seen_at=greatest(item_variants.last_seen_at,excluded.last_seen_at),
    is_published=true,published_at=coalesce(item_variants.published_at,excluded.published_at)
  where item_variants.source_id=sid and item_variants.last_seen_at<=excluded.last_seen_at;

  create temporary table ps99rap_linked on commit drop as
  select r.*,v.id as vid from pg_temp.ps99rap_rows r join public.items i on i.canonical_key=r.canonical_key
  join public.item_variants v on v.item_id=i.id and v.variant_key=r.variant_key;
  if exists(select 1 from pg_temp.ps99rap_linked r join public.source_item_keys s
    on s.source_id=sid and s.provider_category=r.category and s.provider_item_key=r.provider_key
    where s.match_status<>'matched' or s.variant_id<>r.vid or s.provider_modifiers<>r.mods) then
    raise exception 'Provider identity conflict';
  end if;
  insert into public.source_item_keys(source_id,provider_category,provider_item_key,provider_modifiers,variant_id,match_status,match_basis,matched_at,last_seen_at,created_at)
  select sid,category,provider_key,mods,vid,'matched','verified_modifiers',stamp,stamp,stamp from pg_temp.ps99rap_linked
  on conflict(source_id,provider_category,provider_item_key) do update set last_seen_at=greatest(source_item_keys.last_seen_at,excluded.last_seen_at);

  update public.import_runs set status='succeeded',finished_at=clock_timestamp(),records_inserted=n_new_variants,
    records_updated=n_valid-n_new_variants where id=catalogue_run;

  insert into public.import_runs(source_id,dataset,records_fetched) values(sid,'rap',n_rap) returning id into rap_run;
  insert into public.import_runs(source_id,dataset,records_fetched) values(sid,'exists',n_exists) returning id into exists_run;

  select count(*) into n_new_rap from pg_temp.ps99rap_linked r where r.rap is not null and not exists
    (select 1 from public.market_latest m where m.variant_id=r.vid and m.source_id=sid and m.metric='rap');
  select count(*) into n_new_exists from pg_temp.ps99rap_linked r where r.supply is not null and not exists
    (select 1 from public.market_latest m where m.variant_id=r.vid and m.source_id=sid and m.metric='exists');

  -- Same-fetch conflicting observations are rejected, older observations are blocked
  -- by the existing trigger; missing values explicitly unpublish prior observations.
  if exists(select 1 from public.market_latest m join pg_temp.ps99rap_linked r on r.vid=m.variant_id
     where m.source_id=sid and m.fetched_at=p_fetched_at
       and m.value is distinct from case m.metric when 'rap' then r.rap else r.supply end) then
    raise exception 'Conflicting same-fetch PS99RAP values';
  end if;
  insert into public.market_latest(variant_id,source_id,source_key,metric,value,fetched_at,import_run_id,is_published,published_at)
  select vid,sid,'ps99rap','rap',rap,p_fetched_at,rap_run,true,stamp from pg_temp.ps99rap_linked where rap is not null
  on conflict(variant_id,source_id,metric) do update set value=excluded.value,fetched_at=excluded.fetched_at,
    import_run_id=excluded.import_run_id,is_published=true,published_at=excluded.published_at
  where market_latest.fetched_at<excluded.fetched_at;
  get diagnostics n_rap_updates=row_count;
  insert into public.market_latest(variant_id,source_id,source_key,metric,value,fetched_at,import_run_id,is_published,published_at)
  select vid,sid,'ps99rap','exists',supply,p_fetched_at,exists_run,true,stamp from pg_temp.ps99rap_linked where supply is not null
  on conflict(variant_id,source_id,metric) do update set value=excluded.value,fetched_at=excluded.fetched_at,
    import_run_id=excluded.import_run_id,is_published=true,published_at=excluded.published_at
  where market_latest.fetched_at<excluded.fetched_at;
  get diagnostics n_exists_updates=row_count;
  update public.market_latest m set is_published=false,published_at=null from pg_temp.ps99rap_linked r
    where m.source_id=sid and m.variant_id=r.vid and m.fetched_at<p_fetched_at and m.is_published
      and case m.metric when 'rap' then r.rap is null else r.supply is null end;
  update public.import_runs set status='succeeded',finished_at=clock_timestamp(),records_inserted=n_new_rap,
    records_updated=n_rap_updates-n_new_rap,records_skipped=n_rap-n_rap_updates where id=rap_run;
  update public.import_runs set status='succeeded',finished_at=clock_timestamp(),records_inserted=n_new_exists,
    records_updated=n_exists_updates-n_new_exists,records_skipped=n_exists-n_exists_updates where id=exists_run;
  update public.data_sources set last_success_at=clock_timestamp() where id=sid;
  return jsonb_build_object('raw',n_raw,'variants',n_valid,'items',n_items,'rap',n_rap,'exists',n_exists,'rejected',n_raw-n_valid);
end;
$body$;
revoke all on function ps99_internal.import_ps99rap_snapshot(jsonb,timestamptz) from public,anon,authenticated,service_role;
comment on function ps99_internal.import_ps99rap_snapshot(jsonb,timestamptz) is 'Admin-only source scoped exact-number publisher. Validates explicit provider modifiers and exact provider IDs. No secrets or public writes.';
