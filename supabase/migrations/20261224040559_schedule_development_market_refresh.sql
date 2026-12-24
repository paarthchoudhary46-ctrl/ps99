create extension http with schema extensions;
do $privileges$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p
    join pg_depend d on d.classid='pg_proc'::regclass and d.objid=p.oid and d.deptype='e'
    join pg_extension e on d.refclassid='pg_extension'::regclass and d.refobjid=e.oid where e.extname='http'
  loop
    execute format('revoke all on function %s from public,anon,authenticated,service_role',f);
  end loop;
end
$privileges$;
-- Development project only. No client HTTP access, secrets or history backfills.
create extension if not exists pg_cron;

create function ps99_internal.refresh_market() returns jsonb
language plpgsql security invoker set search_path=''
as $$
declare response extensions.http_response; collected timestamptz; payload jsonb; report jsonb;
begin
  if not pg_try_advisory_xact_lock(1789715529) then raise exception 'Import already running'; end if;
  if pg_database_size(current_database())>=350*1024*1024 then raise exception 'Storage limit reached'; end if;
  if not exists (select 1 from public.data_sources where source_key='ps99rap' and permission_status='approved'
     and array['metadata','rap','supply','history']::text[] <@ allowed_capabilities)
    then raise exception 'Source unavailable'; end if;
  if exists(select 1 from public.market_latest where source_key='ps99rap' and fetched_at>now()-interval '3 hours')
    then return jsonb_build_object('skipped','recent import'); end if;
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','20000');
  response:=extensions.http_get('https://ps99rap.com/api/items');
  collected:=clock_timestamp();
  if response.status is distinct from 200 or coalesce(response.content_type,'') !~* '^application/json(;|$)'
     or coalesce(octet_length(response.content),0) not between 1 and 26214400 then
    raise exception 'Rejected response HTTP %, type %',response.status,response.content_type; end if;
  if exists(select from json_each(response.content::json) group by key having count(*)>1)
    then raise exception 'Duplicate item'; end if;
  payload:=response.content::jsonb;
  if exists(select from jsonb_each(payload) where jsonb_typeof(value)<>'object' or
    coalesce(value->>'rap','0') !~ '^[0-9]{1,20}$' or coalesce(value->>'exists','0') !~ '^[0-9]{1,20}$')
    then raise exception 'Invalid upstream item'; end if;
  report:=ps99_internal.import_ps99rap_snapshot(payload,collected);
  if (select count(*) from public.market_latest where source_key='ps99rap' and metric='rap' and fetched_at=collected and value>0)<14000
    or (select count(*) from public.market_latest where source_key='ps99rap' and metric='exists' and fetched_at=collected)<16000
    then raise exception 'Incomplete market coverage'; end if;
  return report;
end;
$$;
revoke all on function ps99_internal.refresh_market() from public,anon,authenticated,service_role;

-- Preserve the last actual observation before replacing it. No gap filling.
select ps99_internal.archive_ps99rap_daily_snapshot();
-- Run the archive separately so the provenance check can see committed results.
select cron.schedule('ps99-dev-current','12 */4 * * *','select ps99_internal.refresh_market()');
select cron.schedule('ps99-dev-history','32 */4 * * *','select ps99_internal.archive_ps99rap_daily_snapshot()');
