-- Phase 1E verification fix: validate public RPC inputs before any visibility join.
-- SQL invoker wrappers could be optimized to skip the private reader on an empty
-- catalogue, returning [] for invalid inputs. PL/pgSQL wrappers guarantee validation
-- before the query while retaining caller RLS, private-reader checks and output bounds.

create or replace function public.get_current_community_values(p_variant_ids bigint[])
returns table (
  variant_id bigint, source_key text, value_text text,
  effective_at timestamptz, approved_at timestamptz
)
language plpgsql
stable
security invoker
set search_path = ''
as $ps99$
begin
  if p_variant_ids is null then
    raise exception using errcode = '22023', message = 'p_variant_ids is required.';
  end if;
  if coalesce(array_ndims(p_variant_ids), 1) <> 1 then
    raise exception using errcode = '22023', message = 'Variant ids must be a one-dimensional array.';
  end if;
  if cardinality(p_variant_ids) > 100 then
    raise exception using errcode = '22023', message = 'At most 100 variant ids per request.';
  end if;
  if array_position(p_variant_ids, null) is not null then
    raise exception using errcode = '22023', message = 'Variant ids must not contain nulls.';
  end if;
  return query
  select r.variant_id, r.source_key, r.value_text, r.effective_at, r.approved_at
  from ps99_internal.read_current_community_values(p_variant_ids) r
  where exists (select 1 from public.item_variants v where v.id = r.variant_id)
  order by r.variant_id, r.source_key;
end;
$ps99$;

create or replace function public.get_community_value_history(
  p_variant_id bigint, p_source_key text,
  p_before timestamptz default null, p_limit integer default 100
)
returns table (
  variant_id bigint, source_key text, value_text text,
  effective_at timestamptz, approved_at timestamptz
)
language plpgsql
stable
security invoker
set search_path = ''
as $ps99$
declare
  v_limit integer := coalesce(p_limit, 100);
begin
  if p_variant_id is null then
    raise exception using errcode = '22023', message = 'p_variant_id is required.';
  end if;
  if p_source_key is null or p_source_key !~ '^[a-z0-9]+(_[a-z0-9]+)*$' or char_length(p_source_key) > 100 then
    raise exception using errcode = '22023', message = 'p_source_key is required (1 to 100 characters).';
  end if;
  if v_limit < 1 or v_limit > 500 then
    raise exception using errcode = '22023', message = 'p_limit must be between 1 and 500.';
  end if;
  if p_before is not null and not isfinite(p_before) then
    raise exception using errcode = '22023', message = 'p_before must be a finite timestamp.';
  end if;
  return query
  select r.variant_id, r.source_key, r.value_text, r.effective_at, r.approved_at
  from ps99_internal.read_community_value_history(p_variant_id,p_source_key,p_before,v_limit) r
  where exists (select 1 from public.item_variants v where v.id = r.variant_id)
  order by r.effective_at desc;
end;
$ps99$;

revoke all on function public.get_current_community_values(bigint[])
  from public, anon, authenticated, service_role;
revoke all on function public.get_community_value_history(bigint,text,timestamptz,integer)
  from public, anon, authenticated, service_role;
grant execute on function public.get_current_community_values(bigint[]) to anon, authenticated;
grant execute on function public.get_community_value_history(bigint,text,timestamptz,integer) to anon, authenticated;
