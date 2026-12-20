-- Phase 1F.1: public get_market_history RPC for RAP and Exists history.
--
-- Reads the PRIVATE tables rap_history and exists_history through the same two-layer design as
-- the community value readers:
--   ps99_internal.read_market_history   SECURITY DEFINER: validates inputs, reads the private
--                                       tables, and independently enforces every eligibility and
--                                       visibility rule. Private schema; never expose it through
--                                       the API.
--   public.get_market_history           SECURITY INVOKER (PL/pgSQL): validates inputs BEFORE any
--                                       query (so invalid input can never silently return an empty
--                                       set), then keeps a row only while its variant is visible to
--                                       the caller under the caller's own RLS.
-- Both layers validate and both enforce visibility; neither relies on the other.
--
-- One variant, one source and one metric per call. Sources are never merged. Newest first, at most
-- 500 rows per call. p_before is an exclusive observed_at cursor: pass the last observed_at of the
-- previous page. (variant, source, observed_at) is unique in both tables, so paging is exact.
--
-- A row is returned only when ALL hold:
--   * published (is_published, published_at already passed) and observed_at not in the future;
--   * its import run has status 'succeeded', finished by now and not before the record was fetched
--     (the run's source and dataset are proven by the
--     tables' composite foreign keys);
--   * the source is approved and allows BOTH the metric capability ('rap' for metric 'rap',
--     'supply' for metric 'exists') AND 'history';
--   * the variant and its item are active and published, and their metadata sources are
--     publishable (same predicates as the community value readers).
-- Never returned: internal source or import run IDs, import run dataset, creation times,
-- publication internals, or the numeric value (only the exact value_text).
--
-- Depends on: rap_history, exists_history, data_sources, import_runs, items, item_variants,
-- ps99_internal.can_publish_source_metadata(bigint), and the 'history' / 'supply' capability
-- vocabulary used by the earlier migrations. Read-only: no writes, no data, no table changes.

create function ps99_internal.read_market_history(
  p_variant_id bigint,
  p_source_key text,
  p_metric     text,
  p_before     timestamptz,
  p_limit      integer
)
returns table (
  variant_id        bigint,
  source_key        text,
  metric            text,
  value_text        text,
  observed_at       timestamptz,
  observed_at_basis text,
  fetched_at        timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $ps99$
#variable_conflict use_column
declare
  v_limit integer := coalesce(p_limit, 100);
begin
  if p_variant_id is null then
    raise exception using errcode = '22023', message = 'p_variant_id is required.';
  end if;
  if p_source_key is null or p_source_key !~ '^[a-z0-9]+(_[a-z0-9]+)*$' or char_length(p_source_key) > 100 then
    raise exception using errcode = '22023', message = 'p_source_key is required (1 to 100 characters).';
  end if;
  if p_metric is null or p_metric not in ('rap', 'exists') then
    raise exception using errcode = '22023', message = 'p_metric must be rap or exists.';
  end if;
  if v_limit < 1 or v_limit > 500 then
    raise exception using errcode = '22023', message = 'p_limit must be between 1 and 500.';
  end if;
  if p_before is not null and not isfinite(p_before) then
    raise exception using errcode = '22023', message = 'p_before must be a finite timestamp.';
  end if;

  if p_metric = 'rap' then
    return query
    select h.variant_id, h.source_key, 'rap'::text, h.value_text,
           h.observed_at, h.observed_at_basis, h.fetched_at
    from public.rap_history h
    join public.data_sources ds on ds.id = h.source_id
    join public.import_runs ir on ir.id = h.import_run_id
    join public.item_variants v on v.id = h.variant_id
    join public.items i on i.id = v.item_id
    where h.variant_id = p_variant_id
      and ds.source_key = p_source_key
      and h.is_published
      and h.published_at <= now()
      and h.observed_at <= now()
      and (p_before is null or h.observed_at < p_before)
      and ir.status = 'succeeded'
      and ir.finished_at <= now()
      and h.fetched_at <= ir.finished_at
      and ds.permission_status = 'approved'
      and 'rap' = any (ds.allowed_capabilities)
      and 'history' = any (ds.allowed_capabilities)
      and v.is_active and v.is_published
      and i.is_active and i.is_published
      and ps99_internal.can_publish_source_metadata(v.source_id)
      and ps99_internal.can_publish_source_metadata(i.source_id)
    order by h.observed_at desc
    limit v_limit;
  else
    return query
    select h.variant_id, h.source_key, 'exists'::text, h.value_text,
           h.observed_at, h.observed_at_basis, h.fetched_at
    from public.exists_history h
    join public.data_sources ds on ds.id = h.source_id
    join public.import_runs ir on ir.id = h.import_run_id
    join public.item_variants v on v.id = h.variant_id
    join public.items i on i.id = v.item_id
    where h.variant_id = p_variant_id
      and ds.source_key = p_source_key
      and h.is_published
      and h.published_at <= now()
      and h.observed_at <= now()
      and (p_before is null or h.observed_at < p_before)
      and ir.status = 'succeeded'
      and ir.finished_at <= now()
      and h.fetched_at <= ir.finished_at
      and ds.permission_status = 'approved'
      and 'supply' = any (ds.allowed_capabilities)
      and 'history' = any (ds.allowed_capabilities)
      and v.is_active and v.is_published
      and i.is_active and i.is_published
      and ps99_internal.can_publish_source_metadata(v.source_id)
      and ps99_internal.can_publish_source_metadata(i.source_id)
    order by h.observed_at desc
    limit v_limit;
  end if;
end;
$ps99$;

create function public.get_market_history(
  p_variant_id bigint,
  p_source_key text,
  p_metric     text,
  p_before     timestamptz default null,
  p_limit      integer default 100
)
returns table (
  variant_id        bigint,
  source_key        text,
  metric            text,
  value_text        text,
  observed_at       timestamptz,
  observed_at_basis text,
  fetched_at        timestamptz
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
  if p_metric is null or p_metric not in ('rap', 'exists') then
    raise exception using errcode = '22023', message = 'p_metric must be rap or exists.';
  end if;
  if v_limit < 1 or v_limit > 500 then
    raise exception using errcode = '22023', message = 'p_limit must be between 1 and 500.';
  end if;
  if p_before is not null and not isfinite(p_before) then
    raise exception using errcode = '22023', message = 'p_before must be a finite timestamp.';
  end if;

  return query
  select r.variant_id, r.source_key, r.metric, r.value_text,
         r.observed_at, r.observed_at_basis, r.fetched_at
  from ps99_internal.read_market_history(p_variant_id, p_source_key, p_metric, p_before, v_limit) r
  where exists (select 1 from public.item_variants v where v.id = r.variant_id)
  order by r.observed_at desc;
end;
$ps99$;

comment on function public.get_market_history(bigint, text, text, timestamptz, integer) is
  'Published RAP or Exists (metric rap|exists) history for one visible variant and one source, newest first. p_limit 1-500 (default 100); p_before is an exclusive observed_at cursor. Returns public variant ID, source key, metric, exact value_text, observation time/basis and fetch time; no private IDs.';
comment on function ps99_internal.read_market_history(bigint, text, text, timestamptz, integer) is
  'PRIVATE definer reader behind get_market_history. Validates inputs and enforces publication, import run, source capability and item/variant visibility independently; never expose the ps99_internal schema through the API.';

-- Explicit function grants: remove everything first (new functions default to PUBLIC execute),
-- then grant the minimum. The internal reader needs EXECUTE for the invoker wrapper to call it.
revoke all on function ps99_internal.read_market_history(bigint, text, text, timestamptz, integer)
  from public, anon, authenticated, service_role;
revoke all on function public.get_market_history(bigint, text, text, timestamptz, integer)
  from public, anon, authenticated, service_role;

grant execute on function ps99_internal.read_market_history(bigint, text, text, timestamptz, integer)
  to anon, authenticated;
grant execute on function public.get_market_history(bigint, text, text, timestamptz, integer)
  to anon, authenticated;
