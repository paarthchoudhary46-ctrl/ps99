-- Phase 1F.2: (1) bounded public source attribution RPC, (2) stricter market_latest read policy.
--
-- Part 1 exposes only what a public attribution line needs from APPROVED sources: key, display
-- name, whether attribution is required and, only when required, the attribution text. The full
-- registry (URLs, permission notes, capabilities, review and import timestamps, internal IDs)
-- stays private, and data_sources keeps its default-deny RLS and grants untouched.
--   ps99_internal.read_public_source_attribution  SECURITY DEFINER, validates and bounds input.
--   public.get_public_source_attribution          SECURITY INVOKER (PL/pgSQL) wrapper, validates
--                                                 again before any query. Both layers validate.
-- Part 2 replaces the market_latest public read policy so a row is also visible only when its
-- import run succeeded and carries valid completion timestamps. import_runs stays private; the
-- check runs in a private security-definer helper that returns only a boolean.
--
-- Depends on: data_sources (1A), market_latest and its policy (1D.1), import_runs.
-- Verified against the deployed import_runs schema: status = 'succeeded', started_at, finished_at (timestamptz).
-- No client writes, no provider approval, no data import, no table or column changes.

-- ---------------------------------------------------------------------------------------------
-- Part 1: public source attribution
-- ---------------------------------------------------------------------------------------------

create function ps99_internal.read_public_source_attribution(p_source_keys text[])
returns table (
  source_key           text,
  display_name         text,
  attribution_required boolean,
  attribution_text     text
)
language plpgsql
stable
security definer
set search_path = ''
as $ps99$
#variable_conflict use_column
begin
  if p_source_keys is null then
    raise exception using errcode = '22023', message = 'p_source_keys is required.';
  end if;
  if coalesce(array_ndims(p_source_keys), 1) <> 1 then
    raise exception using errcode = '22023', message = 'Source keys must be a one-dimensional array.';
  end if;
  if cardinality(p_source_keys) > 100 then
    raise exception using errcode = '22023', message = 'At most 100 source keys per request.';
  end if;
  if exists (select 1 from unnest(p_source_keys) k
             where k is null or char_length(k) > 100 or k !~ '^[a-z0-9]+(_[a-z0-9]+)*$') then
    raise exception using errcode = '22023', message = 'Source keys must be non-null lowercase slugs of at most 100 characters.';
  end if;

  return query
  select ds.source_key, ds.display_name, ds.attribution_required,
         case when ds.attribution_required then ds.attribution_text end
  from public.data_sources ds
  where ds.source_key = any (p_source_keys)
    and ds.permission_status = 'approved'
    and ds.attribution_required is not null
  order by ds.source_key;
end;
$ps99$;

create function public.get_public_source_attribution(p_source_keys text[])
returns table (
  source_key           text,
  display_name         text,
  attribution_required boolean,
  attribution_text     text
)
language plpgsql
stable
security invoker
set search_path = ''
as $ps99$
begin
  if p_source_keys is null then
    raise exception using errcode = '22023', message = 'p_source_keys is required.';
  end if;
  if coalesce(array_ndims(p_source_keys), 1) <> 1 then
    raise exception using errcode = '22023', message = 'Source keys must be a one-dimensional array.';
  end if;
  if cardinality(p_source_keys) > 100 then
    raise exception using errcode = '22023', message = 'At most 100 source keys per request.';
  end if;
  if exists (select 1 from unnest(p_source_keys) k
             where k is null or char_length(k) > 100 or k !~ '^[a-z0-9]+(_[a-z0-9]+)*$') then
    raise exception using errcode = '22023', message = 'Source keys must be non-null lowercase slugs of at most 100 characters.';
  end if;

  return query
  select r.source_key, r.display_name, r.attribution_required, r.attribution_text
  from ps99_internal.read_public_source_attribution(p_source_keys) r
  order by r.source_key;
end;
$ps99$;

comment on function public.get_public_source_attribution(text[]) is
  'Public attribution for up to 100 approved sources: key, display name, whether attribution is required and, when required, the text. Unknown or unapproved keys return no row. The registry itself stays private.';
comment on function ps99_internal.read_public_source_attribution(text[]) is
  'PRIVATE definer reader behind get_public_source_attribution. Validates input and returns approved sources only; never expose the ps99_internal schema through the API.';

revoke all on function ps99_internal.read_public_source_attribution(text[])
  from public, anon, authenticated, service_role;
revoke all on function public.get_public_source_attribution(text[])
  from public, anon, authenticated, service_role;
grant execute on function ps99_internal.read_public_source_attribution(text[])
  to anon, authenticated;
grant execute on function public.get_public_source_attribution(text[])
  to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Part 2: stricter market_latest read policy
-- ---------------------------------------------------------------------------------------------

-- Boolean-only helper. The run must exist, belong to the given source, have succeeded and have a
-- valid completion: finished_at present, finite, not before started_at and not in the future.
-- The observation must have been fetched no later than completion; cached observations may
-- predate the run start. Null arguments and unknown runs are false.
create function ps99_internal.is_import_run_successful(p_import_run_id bigint, p_source_id bigint, p_fetched_at timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $ps99$
  select exists (
    select 1
    from public.import_runs ir
    where ir.id = p_import_run_id
      and ir.source_id = p_source_id
      and ir.status = 'succeeded'
      and ir.started_at is not null
      and isfinite(ir.started_at)
      and ir.finished_at is not null
      and isfinite(ir.finished_at)
      and ir.finished_at >= ir.started_at
      and ir.finished_at <= now()
      and p_fetched_at is not null
      and isfinite(p_fetched_at)
      and p_fetched_at <= ir.finished_at
  );
$ps99$;

comment on function ps99_internal.is_import_run_successful(bigint, bigint, timestamptz) is
  'PRIVATE eligibility check: true only for a succeeded import run of the given source with valid started_at/finished_at and a finite fetch time no later than completion. Returns a boolean only.';

revoke all on function ps99_internal.is_import_run_successful(bigint, bigint, timestamptz)
  from public, anon, authenticated, service_role;
grant execute on function ps99_internal.is_import_run_successful(bigint, bigint, timestamptz)
  to anon, authenticated;

-- Alter the SELECT policy atomically (same name and role scope). Retain the existing checks,
-- require a valid non-future publication and a completed import. Variant visibility uses caller RLS.
alter policy "Public can read published observations of visible variants"
  on public.market_latest
  to anon, authenticated
  using (
    is_published
    and isfinite(published_at)
    and published_at >= fetched_at
    and published_at <= now()
    and ps99_internal.can_publish_source_metric(source_id, metric)
    and ps99_internal.is_import_run_successful(import_run_id, source_id, fetched_at)
    and exists (
      select 1 from public.item_variants v
      where v.id = market_latest.variant_id
    )
  );
