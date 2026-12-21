-- Bounded manual snapshot handoff: admin uploads selected fields in small chunks.
-- No network extensions, credentials, public RPC, or scheduling. Complete assembly
-- and publication are atomic. The staged copy is removed after successful publication.
create table ps99_internal.ps99rap_snapshot_parts (
  snapshot_id uuid not null,
  part_no integer not null check(part_no between 1 and 32),
  fetched_at timestamptz not null check(isfinite(fetched_at)),
  payload jsonb not null check(jsonb_typeof(payload)='object' and pg_column_size(payload)<=600000),
  created_at timestamptz not null default now(),
  primary key(snapshot_id,part_no)
);
alter table ps99_internal.ps99rap_snapshot_parts enable row level security;
alter table ps99_internal.ps99rap_snapshot_parts force row level security;
revoke all on ps99_internal.ps99rap_snapshot_parts from public,anon,authenticated,service_role;
create function ps99_internal.finish_ps99rap_snapshot(p_snapshot_id uuid,p_parts integer,p_items integer)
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
  delete from ps99_internal.ps99rap_snapshot_parts where snapshot_id=p_snapshot_id;
  return report;
end;
$body$;
revoke all on function ps99_internal.finish_ps99rap_snapshot(uuid,integer,integer) from public,anon,authenticated,service_role;
