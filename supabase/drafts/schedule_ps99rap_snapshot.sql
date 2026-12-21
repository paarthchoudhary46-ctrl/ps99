-- Development-only provider fetch infrastructure. No credentials, no client-exposed network
-- function, no automatic scheduled job in this migration. Enable jobs after a successful
-- one-time test of the direct documented public endpoint.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;
-- These extensions were not previously enabled in this project. Only trusted SQL
-- administrators and the extension's own privileged roles may enqueue network jobs.
revoke all on schema net from public,anon,authenticated,service_role;
revoke execute on all functions in schema net from public,anon,authenticated,service_role;
revoke all on all tables in schema net from public,anon,authenticated,service_role;
revoke all on schema cron from public,anon,authenticated,service_role;

create table ps99_internal.ps99rap_fetch_state (
  singleton boolean primary key default true check(singleton),
  request_id bigint,
  requested_at timestamptz,
  processed_at timestamptz,
  status text not null default 'idle' check(status in ('idle','queued','succeeded','failed')),
  result jsonb,
  error_code text check(error_code in ('no_response','timeout','http_error','invalid_response','import_failed','source_unapproved','capacity')),
  check ((status='queued') = (request_id is not null and processed_at is null))
);
alter table ps99_internal.ps99rap_fetch_state enable row level security;
alter table ps99_internal.ps99rap_fetch_state force row level security;
revoke all on ps99_internal.ps99rap_fetch_state from public,anon,authenticated,service_role;
insert into ps99_internal.ps99rap_fetch_state(singleton) values(true);

create function ps99_internal.queue_ps99rap_snapshot()
returns bigint language plpgsql security invoker set search_path='' as $body$
declare s ps99_internal.ps99rap_fetch_state; rid bigint;
begin
  select * into s from ps99_internal.ps99rap_fetch_state where singleton for update;
  if not exists(select 1 from public.data_sources where source_key='ps99rap' and permission_status='approved'
    and array['metadata','rap','supply']::text[] <@ allowed_capabilities) then return null; end if;
  if pg_database_size(current_database())>350*1024*1024 then return null; end if;
  -- At most one request per hour, regardless of repeated manual calls. No overlapping fetches.
  if s.requested_at is not null and s.requested_at>clock_timestamp()-interval '1 hour' then return null; end if;
  select net.http_get('https://ps99rap.com/api/items',
    headers:='{"Accept":"application/json","User-Agent":"PS99Values development source importer"}'::jsonb,
    timeout_milliseconds:=25000) into rid;
  update ps99_internal.ps99rap_fetch_state set request_id=rid,requested_at=clock_timestamp(),processed_at=null,
    status='queued',result=null,error_code=null where singleton;
  return rid;
end;
$body$;

create function ps99_internal.process_ps99rap_snapshot()
returns jsonb language plpgsql security invoker set search_path='' as $body$
declare s ps99_internal.ps99rap_fetch_state; response_status integer; response_type text; payload text;
  response_at timestamptz; timed_out boolean; error_msg text; output jsonb; problem text;
begin
  select * into s from ps99_internal.ps99rap_fetch_state where singleton for update;
  if s.status<>'queued' then return jsonb_build_object('status',s.status); end if;
  select r.status_code,r.content_type,r.content,r.created,r.timed_out,r.error_msg
    into response_status,response_type,payload,response_at,timed_out,error_msg
    from net._http_response r where r.id=s.request_id;
  if not found then
    if s.requested_at>clock_timestamp()-interval '10 minutes' then return '{"status":"waiting"}'::jsonb; end if;
    problem:='no_response';
  elsif coalesce(timed_out,false) then problem:='timeout';
  elsif error_msg is not null or response_status is distinct from 200 then problem:='http_error';
  elsif payload is null or octet_length(payload)>25*1024*1024 or response_type is null
    or response_type not ilike 'application/json%' then problem:='invalid_response';
  elsif not exists(select 1 from public.data_sources where source_key='ps99rap' and permission_status='approved'
    and array['metadata','rap','supply']::text[] <@ allowed_capabilities) then problem:='source_unapproved';
  elsif pg_database_size(current_database())>350*1024*1024 then problem:='capacity';
  else
    begin
      output:=ps99_internal.import_ps99rap_snapshot(payload::jsonb,response_at);
    exception when others then
      -- Fail closed. The import's subtransaction (including publication) is rolled back.
      -- No raw upstream payload or database exception is written to the status table.
      problem:='import_failed';
    end;
  end if;
  update ps99_internal.ps99rap_fetch_state set processed_at=clock_timestamp(),
    status=case when problem is null then 'succeeded' else 'failed' end,
    result=output,error_code=problem where singleton;
  return jsonb_build_object('status',case when problem is null then 'succeeded' else 'failed' end,
    'result',output,'error_code',problem);
end;
$body$;
revoke all on function ps99_internal.queue_ps99rap_snapshot(),ps99_internal.process_ps99rap_snapshot() from public,anon,authenticated,service_role;
