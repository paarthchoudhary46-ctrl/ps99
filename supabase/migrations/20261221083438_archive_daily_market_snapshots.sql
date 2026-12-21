-- Preserve our own previously collected current observations (no historical backfill).
-- One observation per variant/metric/UTC day; the first successful collection is retained.
-- Stop growing history well before the free database ceiling. No deletions or scheduler.
update public.data_sources
set allowed_capabilities=array_append(allowed_capabilities,'history'),
    permission_notes=permission_notes || ' Daily history may consist solely of already approved current collection snapshots; no historical API backfill, images, or commercial use.'
where source_key='ps99rap' and permission_status='approved' and not ('history'=any(allowed_capabilities));

create function ps99_internal.archive_ps99rap_daily_snapshot()
returns jsonb language plpgsql security invoker set search_path='' as $body$
declare r integer; e integer;
begin
  perform pg_advisory_xact_lock(1789715530);
  if pg_database_size(current_database())>=300*1024*1024 then
    return jsonb_build_object('rap',0,'exists',0,'capacity_guard',true);
  end if;
  insert into public.rap_history(variant_id,source_id,source_key,value,observed_at,observed_at_basis,fetched_at,import_run_id,import_run_dataset,is_published,published_at)
  select m.variant_id,m.source_id,m.source_key,m.value,m.fetched_at,'collected_snapshot',m.fetched_at,m.import_run_id,'rap',true,now()
  from public.market_latest m join public.data_sources ds on ds.id=m.source_id
  join public.import_runs ir on ir.id=m.import_run_id
  where m.source_key='ps99rap' and m.metric='rap' and m.is_published
    and ds.permission_status='approved' and 'history'=any(ds.allowed_capabilities) and 'rap'=any(ds.allowed_capabilities)
    and ir.dataset='rap' and ps99_internal.is_import_run_successful(m.import_run_id,m.source_id,m.fetched_at)
    and not exists(select 1 from public.rap_history h where h.variant_id=m.variant_id and h.source_id=m.source_id
      and h.observed_at>=date_trunc('day',m.fetched_at,'UTC') and h.observed_at<date_trunc('day',m.fetched_at,'UTC')+interval '1 day')
  on conflict(variant_id,source_id,observed_at) do nothing;
  get diagnostics r=row_count;
  insert into public.exists_history(variant_id,source_id,source_key,value,observed_at,observed_at_basis,fetched_at,import_run_id,import_run_dataset,is_published,published_at)
  select m.variant_id,m.source_id,m.source_key,m.value,m.fetched_at,'collected_snapshot',m.fetched_at,m.import_run_id,'exists',true,now()
  from public.market_latest m join public.data_sources ds on ds.id=m.source_id
  join public.import_runs ir on ir.id=m.import_run_id
  where m.source_key='ps99rap' and m.metric='exists' and m.is_published
    and ds.permission_status='approved' and 'history'=any(ds.allowed_capabilities) and 'supply'=any(ds.allowed_capabilities)
    and ir.dataset='exists' and ps99_internal.is_import_run_successful(m.import_run_id,m.source_id,m.fetched_at)
    and not exists(select 1 from public.exists_history h where h.variant_id=m.variant_id and h.source_id=m.source_id
      and h.observed_at>=date_trunc('day',m.fetched_at,'UTC') and h.observed_at<date_trunc('day',m.fetched_at,'UTC')+interval '1 day')
  on conflict(variant_id,source_id,observed_at) do nothing;
  get diagnostics e=row_count;
  return jsonb_build_object('rap',r,'exists',e,'capacity_guard',false);
end;
$body$;
revoke all on function ps99_internal.archive_ps99rap_daily_snapshot() from public,anon,authenticated,service_role;
select ps99_internal.archive_ps99rap_daily_snapshot();

create or replace function ps99_internal.finish_ps99rap_snapshot(p_snapshot_id uuid,p_parts integer,p_items integer)
returns jsonb language plpgsql security invoker set search_path='' as $body$
declare snap jsonb; stamp timestamptz; n integer; n_distinct integer; report jsonb;
begin
  if p_snapshot_id is null or p_parts is null or p_parts not between 1 and 32 or p_items is null or p_items not between 1 and 30000
    then raise exception 'Invalid snapshot manifest'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_snapshot_id::text,67151));
  select count(*),min(fetched_at) into n,stamp from ps99_internal.ps99rap_snapshot_parts where snapshot_id=p_snapshot_id;
  if n<>p_parts or exists(select 1 from ps99_internal.ps99rap_snapshot_parts where snapshot_id=p_snapshot_id
      and (part_no>p_parts or fetched_at<>stamp)) then raise exception 'Snapshot parts are incomplete or inconsistent'; end if;
  select count(*),count(distinct e.key),jsonb_object_agg(e.key,e.value) into n,n_distinct,snap
    from ps99_internal.ps99rap_snapshot_parts p cross join lateral jsonb_each(p.payload)e where p.snapshot_id=p_snapshot_id;
  if n<>p_items or n_distinct<>p_items then raise exception 'Snapshot count mismatch or duplicate keys'; end if;
  report:=ps99_internal.import_ps99rap_snapshot(snap,stamp);
  report:=report || jsonb_build_object('daily_history',ps99_internal.archive_ps99rap_daily_snapshot());
  delete from ps99_internal.ps99rap_snapshot_parts where snapshot_id=p_snapshot_id;
  return report;
end;
$body$;
revoke all on function ps99_internal.finish_ps99rap_snapshot(uuid,integer,integer) from public,anon,authenticated,service_role;
