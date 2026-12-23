-- Opt-in administrator migration. Never run in the browser or at website build time.
-- Only for a project with neither extension installed. The HTTP functions stay private.
create schema if not exists ps99_fetch;
revoke all on schema ps99_fetch from public, anon, authenticated, service_role;
create extension http with schema ps99_fetch;
revoke execute on all functions in schema ps99_fetch from public, anon, authenticated, service_role;
create extension pg_cron;

create function ps99_internal.refresh_ps99rap()
returns jsonb language plpgsql security invoker set search_path='' as $job$
declare
  response ps99_fetch.http_response;
  body jsonb;
  report jsonb;
  fetched timestamptz;
  previous integer;
  positives integer;
begin
  if not pg_try_advisory_xact_lock(1789715530) then
    raise exception 'Another market import is active';
  end if;
  if pg_database_size(current_database()) >= 340*1024*1024 then
    raise exception 'Catalogue capacity guard';
  end if;
  if not exists(select from public.data_sources where source_key='ps99rap'
    and permission_status='approved' and allowed_capabilities @> array['metadata','rap','supply']::text[]) then
    raise exception 'Feed not approved';
  end if;
  if exists(select from public.market_latest where source_key='ps99rap' and metric='rap'
    and fetched_at > clock_timestamp()-interval '5 hours') then
    return jsonb_build_object('skipped','recent import');
  end if;
  perform ps99_fetch.http_set_curlopt('CURLOPT_TIMEOUT_MS','23000');
  perform ps99_fetch.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS','5000');
  response := ps99_fetch.http_get('https://ps99rap.com/api/items'::varchar);
  fetched := clock_timestamp();
  if response.status is distinct from 200 or response.content is null
    or lower(coalesce(response.content_type,'')) not like 'application/json%'
    or octet_length(response.content) > 25*1024*1024 then
    raise exception 'Unexpected feed response';
  end if;
  body := response.content::jsonb;
  if jsonb_typeof(body) is distinct from 'object' then raise exception 'Unexpected feed format'; end if;
  select count(*) into previous from public.market_latest
    where source_key='ps99rap' and metric='rap' and is_published and value>0;
  select count(*) into positives from jsonb_each(body) e
    where jsonb_typeof(e.value->'rap')='number' and (e.value->>'rap') ~ '^[1-9][0-9]{0,19}$';
  if positives < greatest(10000,previous*0.9) then raise exception 'Incomplete price coverage'; end if;
  -- Capture the prior day's latest observations before replacing them.
  perform ps99_internal.archive_ps99rap_daily_snapshot();
  report := ps99_internal.import_ps99rap_snapshot(body,fetched);
  if (report->>'exists')::integer < 15000 or (report->>'rap')::integer < 14000 then
    raise exception 'Insufficient published observations';
  end if;
  return report || jsonb_build_object('daily_history',ps99_internal.archive_ps99rap_daily_snapshot());
end;
$job$;
revoke all on function ps99_internal.refresh_ps99rap() from public,anon,authenticated,service_role;

-- Test once before creating the schedule. A failed test rolls back the migration.
select ps99_internal.refresh_ps99rap();
select cron.schedule('ps99-market-six-hourly','17 */6 * * *',
  'select ps99_internal.refresh_ps99rap()');
-- To pause as the owner: select cron.unschedule('ps99-market-six-hourly');
