-- Phase 1E.1 + 1E.2: community_values (private, moderated, append-style) and bounded public read functions.
--
-- 1E.1  public.community_values: PS99 Values' own moderated valuations per variant and source.
--       PRIVATE table: RLS enabled and forced, NO client policies or client grants. The server role
--       is read-only for now. Values are independent of RAP: never derived from, defaulted from or
--       joined to RAP. Missing data is the absence of a row, never zero. Sources are never merged.
--       Records are append-style: value, variant, source, effective time and import provenance are
--       immutable; a changed valuation is a NEW row with a later effective_at. Moderation state
--       moves only pending -> approved | rejected and approved -> revoked.
--       Approval evidence and internal review/revocation timestamps are private. Approved-at is public.
-- 1E.2  Two bounded read functions in the public schema (callable as RPC by anon/authenticated).
--       They expose only: approved, already-effective valuations, from sources that are approved
--       with the matching capabilities, for variants visible to the caller, and (for imported
--       rows) only when the import run succeeded. They never return moderation evidence, review
--       timestamps (other than approved_at), internal source IDs or import run IDs, and they never accept writes.
--
-- Depends on: item_variants (and its RLS), data_sources, import_runs, the ps99_internal schema,
-- data_sources_id_source_key_key (id, source_key) from the market_latest migration, and
-- import_runs_id_source_dataset_key (id, source_id, dataset) from the game_releases migration.
--
-- Assumed vocabulary (verify against the earlier migrations before applying; this migration does
-- not alter their constraints):
--   * data_sources.allowed_capabilities may contain 'community_values' (and 'history').
--   * import_runs.dataset may be 'community_values' for imported community values.
--   * import_runs.status = 'succeeded' means a successful run.
-- Nothing is fetched, seeded or approved here. No fake values.

-- ---------------------------------------------------------------------------------------------
-- 1E.1  community_values
-- ---------------------------------------------------------------------------------------------

create table public.community_values (
  id                    bigint generated always as identity primary key,
  variant_id            bigint not null references public.item_variants (id) on delete restrict,
  source_id             bigint not null,
  source_key            text not null,   -- stable, publicly reviewed provider slug; no credentials

  -- Exact whole number, 0 to 99,999,999,999,999,999,999 (20 digits). Plain numeric with checks,
  -- NOT numeric(20,0): a scale-0 column would silently round 1.5 to 2, whereas this rejects it.
  -- No default: a value must always be supplied explicitly (missing is never stored as zero).
  value                 numeric not null,
  -- Exact decimal string for JavaScript (numbers above 2^53 lose precision as JSON numbers).
  value_text            text generated always as (trim_scale(value)::text) stored,

  -- When this valuation takes effect. Independent of RAP observation times. A future time is
  -- allowed (scheduled valuation) but is never exposed until it has passed.
  effective_at          timestamptz not null,

  -- Moderation. Only 'approved' rows can ever be exposed, and only while the source is permitted.
  moderation_status     text not null default 'pending',
  approved_at           timestamptz,
  reviewed_at           timestamptz,
  revoked_at            timestamptz,
  -- PRIVATE. Why/how the valuation was approved (internal review reference). Never store credentials.
  approval_evidence     text,

  -- Optional import provenance. NULL for manually moderated values. When set, the run must belong
  -- to the same source and have dataset 'community_values' (composite FK below).
  import_run_id         bigint,
  import_run_dataset    text generated always as (
    case when import_run_id is not null then 'community_values' end
  ) stored,

  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  constraint community_values_public_source_key_valid
    check (length(source_key) <= 100 and source_key ~ '^[a-z0-9]+(_[a-z0-9]+)*$'),
  constraint community_values_source_key_matches_id
    foreign key (source_id, source_key) references public.data_sources (id, source_key)
    on delete restrict on update restrict,
  -- MATCH SIMPLE: skipped while import_run_id (and so import_run_dataset) is NULL.
  constraint community_values_import_run_matches_source_dataset
    foreign key (import_run_id, source_id, import_run_dataset)
    references public.import_runs (id, source_id, dataset)
    on delete restrict on update restrict,
  constraint community_values_value_whole_nonnegative
    check (value >= 0
           and value < 100000000000000000000::numeric
           and value = trunc(value)),
  constraint community_values_moderation_status_valid
    check (moderation_status in ('pending', 'approved', 'rejected', 'revoked')),
  constraint community_values_times_finite
    check (isfinite(effective_at)
           and isfinite(created_at) and isfinite(updated_at)
           and (approved_at is null or isfinite(approved_at))
           and (reviewed_at is null or isfinite(reviewed_at))
           and (revoked_at is null or isfinite(revoked_at))),
  -- Effective times may be historical or scheduled. Moderation times are actual record times.
  constraint community_values_review_times_ordered
    check (updated_at >= created_at
           and (reviewed_at is null or reviewed_at between created_at and updated_at)
           and (approved_at is null or approved_at between reviewed_at and updated_at)
           and (revoked_at is null or revoked_at between approved_at and updated_at)),
  -- Each moderation state has exactly the review fields it should have. Evidence is approval
  -- evidence: required once approved (and kept when revoked), absent while pending or rejected.
  constraint community_values_moderation_consistent
    check (
      case moderation_status
        when 'pending'  then approved_at is null and reviewed_at is null and revoked_at is null
                             and approval_evidence is null
        when 'approved' then approved_at is not null and reviewed_at is not null and revoked_at is null
                             and approval_evidence is not null
        when 'rejected' then approved_at is null and reviewed_at is not null and revoked_at is null
                             and approval_evidence is null
        when 'revoked'  then approved_at is not null and reviewed_at is not null
                             and revoked_at is not null and revoked_at >= approved_at
                             and approval_evidence is not null
        else false
      end),
  constraint community_values_approval_evidence_valid
    check (approval_evidence is null
           or (btrim(approval_evidence) <> '' and char_length(approval_evidence) <= 4000))
);

comment on table public.community_values is
  'PRIVATE moderated community valuations per variant and source, append-style and independent of RAP. Only approved, effective rows from permitted sources are readable, and only through the bounded get_* functions. Missing data is no row, never zero.';
comment on column public.community_values.value is
  'Exact whole number up to 20 digits. Server-side use only; read value_text for JavaScript-safe output.';
comment on column public.community_values.value_text is
  'Exact decimal string of value (no exponent or fractional digits), safe for JavaScript.';
comment on column public.community_values.effective_at is
  'When the valuation takes effect. Independent of RAP timestamps. Future-dated rows stay hidden until effective.';
comment on column public.community_values.moderation_status is
  'pending -> approved | rejected; approved -> revoked. rejected and revoked are terminal.';
comment on column public.community_values.approval_evidence is
  'PRIVATE internal approval evidence. Never exposed to clients.';
comment on column public.community_values.import_run_id is
  'Optional provenance. When set, the run must belong to the same source with dataset community_values, and public reads additionally require that run to have succeeded.';
comment on column public.community_values.import_run_dataset is
  'Generated: community_values when import_run_id is set, else NULL. Lets the composite FK prove the run dataset.';

-- Duplicate prevention: at most one live (pending or approved) valuation per variant, source and
-- effective time. Rejected and revoked rows do not block a corrected resubmission. This partial
-- index also serves the approved-only range scans used by the read functions.
create unique index community_values_live_variant_source_effective_key
  on public.community_values (variant_id, source_id, effective_at)
  where moderation_status in ('pending', 'approved');

-- Multiple distinct effective times may come from the same history import run.
-- The live observation unique index already prevents duplicate observations across runs.
-- Index all referenced import runs, including rejected/revoked rows, for FK maintenance.
create index community_values_import_run_id_idx
  on public.community_values (import_run_id) where import_run_id is not null;

-- Moderation queue. Small by design: only pending rows.
create index community_values_pending_queue_idx
  on public.community_values (created_at)
  where moderation_status = 'pending';

-- Supports source RESTRICT foreign keys, including terminal states. The partial unique index
-- serves live valuation lookups; a full variant-only index can be added if measured need arises.
create index community_values_source_id_idx
  on public.community_values (source_id);

-- Append-style guard. Updates may only advance moderation state; the valuation itself is
-- immutable (a changed value is a new row). Rows that were ever approved cannot be deleted.
create function ps99_internal.community_values_guard()
returns trigger
language plpgsql
set search_path = ''
as $ps99$
begin
  if tg_op = 'INSERT' then
    if new.moderation_status <> 'pending' then
      raise exception using errcode = '23514', constraint = 'community_values_initial_state_guard',
        message = 'New valuations must enter moderation as pending.';
    end if;
    new.updated_at := now();
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.approved_at is not null then
      raise exception using errcode = '23514', constraint = 'community_values_history_guard',
        message = 'Approved or revoked community values are history and cannot be deleted.';
    end if;
    return old;
  end if;

  if (new.id, new.variant_id, new.source_id, new.source_key, new.value, new.effective_at,
      new.import_run_id, new.created_at)
     is distinct from
     (old.id, old.variant_id, old.source_id, old.source_key, old.value, old.effective_at,
      old.import_run_id, old.created_at) then
    raise exception using errcode = '23514', constraint = 'community_values_identity_guard',
      message = 'Community value identity, value, effective time and provenance cannot be changed; insert a new row instead.';
  end if;

  if new.moderation_status is distinct from old.moderation_status then
    if not ((old.moderation_status = 'pending' and new.moderation_status in ('approved', 'rejected'))
         or (old.moderation_status = 'approved' and new.moderation_status = 'revoked')) then
      raise exception using errcode = '23514', constraint = 'community_values_transition_guard',
        message = 'Invalid moderation transition.';
    end if;
    if old.approved_at is not null
       and (new.approved_at is distinct from old.approved_at
            or new.reviewed_at is distinct from old.reviewed_at
            or new.approval_evidence is distinct from old.approval_evidence) then
      raise exception using errcode = '23514', constraint = 'community_values_transition_guard',
        message = 'The original approval record cannot be altered when revoking.';
    end if;
  elsif (new.approved_at, new.reviewed_at, new.revoked_at, new.approval_evidence)
        is distinct from
        (old.approved_at, old.reviewed_at, old.revoked_at, old.approval_evidence) then
    raise exception using errcode = '23514', constraint = 'community_values_transition_guard',
      message = 'Review fields change only together with a moderation transition.';
  end if;

  new.updated_at := now();
  return new;
end;
$ps99$;

revoke all on function ps99_internal.community_values_guard()
  from public, anon, authenticated, service_role;

create trigger community_values_guard
  before insert or update or delete on public.community_values
  for each row execute function ps99_internal.community_values_guard();

-- Row Level Security: default-deny with NO policies, so no client role can read or write.
alter table public.community_values enable row level security;
alter table public.community_values force row level security;

-- Explicit grants: remove everything, then give the server role read-only access.
revoke all on table public.community_values from public, anon, authenticated, service_role;
revoke all on sequence public.community_values_id_seq from public, anon, authenticated, service_role;
grant select on table public.community_values to service_role;

-- ---------------------------------------------------------------------------------------------
-- 1E.2  Bounded public reads
--
-- Two layers, because the raw table has no client access but variant visibility must follow the
-- CALLER's RLS on item_variants (and its parent item) while the private reader independently
-- enforces the same public visibility conditions:
--   ps99_internal.read_*  SECURITY DEFINER: reads the private table, applies every eligibility
--                         rule, validates and bounds inputs, returns only public columns.
--                         Lives in the private schema, which must never be API-exposed.
--                         Independently checks both variant and item visibility using exactly the
--                         publication and source-metadata predicates of the existing RLS policies.
--   public.get_*          SECURITY INVOKER wrapper: the only API surface. Keeps a row only while
--                         its variant is visible to the caller under the caller's own RLS.
-- Eligibility (applied before choosing the current row, so a revoked or ineligible newer row
-- falls back to the previous eligible one):
--   approved; effective_at <= now(); approved_at <= now(); source permission 'approved' with capability
--   'community_values' (history additionally requires 'history'); if imported, the run succeeded.
-- ---------------------------------------------------------------------------------------------

-- Current community value per source for up to 100 variants, at most 500 results.
-- Reject rather than truncate an oversized result. One row per (variant, source);
-- sources are never merged and no canonical source is chosen here.
create function ps99_internal.read_current_community_values(p_variant_ids bigint[])
returns table (
  variant_id   bigint,
  source_key   text,
  value_text   text,
  effective_at timestamptz,
  approved_at  timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $ps99$
#variable_conflict use_column
declare
  v_rows bigint;
begin
  if p_variant_ids is null then
    raise exception using errcode = '22023', message = 'p_variant_ids is required.';
  end if;
  if coalesce(array_ndims(p_variant_ids), 1) <> 1 then
    raise exception using errcode = '22023', message = 'Variant ids must be a one-dimensional array.';
  end if;
  if array_position(p_variant_ids, null) is not null then
    raise exception using errcode = '22023', message = 'Variant ids must not contain nulls.';
  end if;
  if cardinality(p_variant_ids) > 100 then
    raise exception using errcode = '22023', message = 'At most 100 variant ids per request.';
  end if;

  return query
  select distinct on (cv.variant_id, cv.source_id)
         cv.variant_id, cv.source_key, cv.value_text, cv.effective_at, cv.approved_at
  from public.community_values cv
  join public.data_sources ds on ds.id = cv.source_id
  join public.item_variants v on v.id = cv.variant_id
  join public.items i on i.id = v.item_id
  where cv.variant_id = any (p_variant_ids)
    and cv.moderation_status = 'approved'
    and cv.effective_at <= now()
    and cv.approved_at <= now()
    and v.is_active and v.is_published
    and i.is_active and i.is_published
    and ps99_internal.can_publish_source_metadata(v.source_id)
    and ps99_internal.can_publish_source_metadata(i.source_id)
    and ds.permission_status = 'approved'
    and 'community_values' = any (ds.allowed_capabilities)
    and (cv.import_run_id is null
         or exists (select 1 from public.import_runs ir
                    where ir.id = cv.import_run_id and ir.status = 'succeeded'))
  order by cv.variant_id, cv.source_id, cv.effective_at desc
  limit 501;
  get diagnostics v_rows = row_count;
  if v_rows > 500 then
    raise exception using errcode = '22023', message = 'Too many current valuations; request fewer variant ids.';
  end if;
end;
$ps99$;

-- Value history for ONE variant and ONE source, newest first, at most 500 rows per call.
-- p_before is an exclusive upper bound on effective_at and doubles as the paging cursor: pass the
-- last effective_at of the previous page. Approved effective times are unique per variant and
-- source, so paging is exact.
create function ps99_internal.read_community_value_history(
  p_variant_id bigint,
  p_source_key text,
  p_before     timestamptz,
  p_limit      integer
)
returns table (
  variant_id   bigint,
  source_key   text,
  value_text   text,
  effective_at timestamptz,
  approved_at  timestamptz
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
  if v_limit < 1 or v_limit > 500 then
    raise exception using errcode = '22023', message = 'p_limit must be between 1 and 500.';
  end if;
  if p_before is not null and not isfinite(p_before) then
    raise exception using errcode = '22023', message = 'p_before must be a finite timestamp.';
  end if;

  return query
  select cv.variant_id, cv.source_key, cv.value_text, cv.effective_at, cv.approved_at
  from public.community_values cv
  join public.data_sources ds on ds.id = cv.source_id
  join public.item_variants v on v.id = cv.variant_id
  join public.items i on i.id = v.item_id
  where cv.variant_id = p_variant_id
    and ds.source_key = p_source_key
    and cv.moderation_status = 'approved'
    and cv.effective_at <= now()
    and cv.approved_at <= now()
    and v.is_active and v.is_published
    and i.is_active and i.is_published
    and ps99_internal.can_publish_source_metadata(v.source_id)
    and ps99_internal.can_publish_source_metadata(i.source_id)
    and (p_before is null or cv.effective_at < p_before)
    and ds.permission_status = 'approved'
    and 'community_values' = any (ds.allowed_capabilities)
    and 'history' = any (ds.allowed_capabilities)
    and (cv.import_run_id is null
         or exists (select 1 from public.import_runs ir
                    where ir.id = cv.import_run_id and ir.status = 'succeeded'))
  order by cv.effective_at desc
  limit v_limit;
end;
$ps99$;

-- Public API wrappers (SECURITY INVOKER: variant visibility follows the caller's own RLS).
create function public.get_current_community_values(p_variant_ids bigint[])
returns table (
  variant_id   bigint,
  source_key   text,
  value_text   text,
  effective_at timestamptz,
  approved_at  timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $ps99$
  select r.variant_id, r.source_key, r.value_text, r.effective_at, r.approved_at
  from ps99_internal.read_current_community_values(p_variant_ids) r
  where exists (select 1 from public.item_variants v where v.id = r.variant_id)
  order by r.variant_id, r.source_key;
$ps99$;

create function public.get_community_value_history(
  p_variant_id bigint,
  p_source_key text,
  p_before     timestamptz default null,
  p_limit      integer default 100
)
returns table (
  variant_id   bigint,
  source_key   text,
  value_text   text,
  effective_at timestamptz,
  approved_at  timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $ps99$
  select r.variant_id, r.source_key, r.value_text, r.effective_at, r.approved_at
  from ps99_internal.read_community_value_history(p_variant_id, p_source_key, p_before, p_limit) r
  where exists (select 1 from public.item_variants v where v.id = r.variant_id)
  order by r.effective_at desc;
$ps99$;

comment on function public.get_current_community_values(bigint[]) is
  'Current approved, effective community value per source for up to 100 visible variants and at most 500 results. One row per variant and source (sources are never merged). Returns public variant ID, source slug, exact value and effective/approval times only.';
comment on function public.get_community_value_history(bigint, text, timestamptz, integer) is
  'Approved community value history for one visible variant and one source, newest first. p_limit 1-500 (default 100); p_before is an exclusive effective_at cursor. Returns public variant ID, source slug, exact value and effective/approval times only.';
comment on function ps99_internal.read_current_community_values(bigint[]) is
  'PRIVATE definer reader behind get_current_community_values. Enforces item and variant visibility independently; never expose the ps99_internal schema through the API.';
comment on function ps99_internal.read_community_value_history(bigint, text, timestamptz, integer) is
  'PRIVATE definer reader behind get_community_value_history. Enforces item and variant visibility independently; never expose the ps99_internal schema through the API.';

-- Explicit function grants: remove everything first (new functions default to PUBLIC execute),
-- then grant the minimum. The internal readers need EXECUTE for the invoker wrappers to call them.
revoke all on function ps99_internal.read_current_community_values(bigint[])
  from public, anon, authenticated, service_role;
revoke all on function ps99_internal.read_community_value_history(bigint, text, timestamptz, integer)
  from public, anon, authenticated, service_role;
revoke all on function public.get_current_community_values(bigint[])
  from public, anon, authenticated, service_role;
revoke all on function public.get_community_value_history(bigint, text, timestamptz, integer)
  from public, anon, authenticated, service_role;

grant execute on function ps99_internal.read_current_community_values(bigint[])
  to anon, authenticated;
grant execute on function ps99_internal.read_community_value_history(bigint, text, timestamptz, integer)
  to anon, authenticated;
grant execute on function public.get_current_community_values(bigint[])
  to anon, authenticated;
grant execute on function public.get_community_value_history(bigint, text, timestamptz, integer)
  to anon, authenticated;
