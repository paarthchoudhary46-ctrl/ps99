-- Phase 1D.1: market_latest only (latest RAP / supply observation per variant, source and metric).
-- Sources are never merged: one row per (variant, source, metric). Missing data is the absence
-- of a row, never zero; a value of 0 exists only when explicitly reported and stored.
-- Unpublished by default. Public clients read a row only when it is published, its variant is
-- visible to them, and its source is approved with the matching capability
-- (metric 'rap' -> 'rap', metric 'exists' -> 'supply'). Internal source_id and import_run_id
-- stay private. No client writes; the server role is read-only for now. Nothing is fetched.
-- Depends on: data_sources, item_variants, import_runs, the ps99_internal schema, and the
-- composite constraint import_runs_id_source_dataset_key (id, source_id, dataset) added by the
-- game_releases migration.

-- Bind the public provider slug to the private source ID. The registry remains private.
alter table public.data_sources
  add constraint data_sources_id_source_key_key unique (id, source_key);

create table public.market_latest (
  id                    bigint generated always as identity primary key,
  variant_id            bigint not null references public.item_variants (id) on delete restrict,
  source_id             bigint not null,
  source_key            text not null, -- stable, publicly reviewed provider slug; no credentials
  metric                text not null,

  -- Exact whole number, 0 to 99,999,999,999,999,999,999 (20 digits). Plain numeric with checks,
  -- NOT numeric(20,0): a scale-0 column would silently round 1.5 to 2, whereas this rejects it.
  -- No default: a value must always be supplied explicitly.
  value                 numeric not null,
  -- Exact decimal string for JavaScript (numbers above 2^53 lose precision as JSON numbers).
  value_text            text generated always as (trim_scale(value)::text) stored,

  provider_observed_at  timestamptz,           -- NULL = provider did not report an observation time
  fetched_at            timestamptz not null,  -- when we fetched it; no default, never substituted
  import_run_id         bigint not null,
  -- The run must belong to the same source and the dataset matching the metric.
  import_run_dataset    text generated always as (
    case metric when 'rap' then 'rap' when 'exists' then 'exists' end
  ) stored,

  is_published          boolean not null default false,
  published_at          timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  constraint market_latest_variant_source_metric_key unique (variant_id, source_id, metric),
  constraint market_latest_source_key_matches_id
    foreign key (source_id, source_key) references public.data_sources (id, source_key)
    on delete restrict on update restrict,
  constraint market_latest_metric_valid
    check (metric in ('rap', 'exists')),
  constraint market_latest_value_whole_nonnegative
    check (value >= 0
           and value < 100000000000000000000::numeric
           and value = trunc(value)),
  constraint market_latest_provider_observed_at_finite
    check (provider_observed_at is null or isfinite(provider_observed_at)),
  constraint market_latest_fetched_at_finite
    check (isfinite(fetched_at)),
  constraint market_latest_observed_before_fetch
    check (provider_observed_at is null or provider_observed_at <= fetched_at),
  constraint market_latest_import_run_matches_source_dataset
    foreign key (import_run_id, source_id, import_run_dataset)
    references public.import_runs (id, source_id, dataset)
    on delete restrict on update restrict,
  constraint market_latest_published_consistent
    check (is_published = (published_at is not null))
);

comment on table public.market_latest is
  'Latest RAP/supply observation per variant, source and metric. Sources are kept separate; missing data is no row, never zero. Unpublished by default.';
comment on column public.market_latest.value is
  'Exact whole number up to 20 digits. Server-side use only; clients read value_text to avoid JavaScript precision loss.';
comment on column public.market_latest.value_text is
  'Exact decimal string of value (no exponent or fractional digits), safe for JavaScript.';
comment on column public.market_latest.provider_observed_at is
  'Observation time reported by the provider; NULL when not reported. Distinct from fetched_at.';
comment on column public.market_latest.source_key is
  'Public provider slug matched to the private registry ID. Full provider attribution and canonical-source selection are separate later work; do not publish actual observations before those are reviewed.';
comment on column public.market_latest.import_run_dataset is
  'Generated from metric to enforce that the import run used the matching dataset.';

-- Indexes (the unique constraint already indexes variant_id + source_id + metric).
create index market_latest_source_metric_idx
  on public.market_latest (source_id, metric);
create index market_latest_import_run_id_idx
  on public.market_latest (import_run_id);

-- Private helper: returns only an eligibility boolean for a metric. Unknown metrics are false.
create function ps99_internal.can_publish_source_metric(p_source_id bigint, p_metric text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $ps99$
  select exists (
    select 1
    from public.data_sources ds
    where ds.id = p_source_id
      and ds.permission_status = 'approved'
      and (case p_metric
             when 'rap' then 'rap'
             when 'exists' then 'supply'
           end) = any(ds.allowed_capabilities)
  );
$ps99$;

revoke all on function ps99_internal.can_publish_source_metric(bigint, text)
  from public, anon, authenticated, service_role;
grant execute on function ps99_internal.can_publish_source_metric(bigint, text)
  to anon, authenticated;

-- Block regressions and identity changes on updates, including importer upserts.
-- Known observation time must not regress or be silently replaced with an unknown time.
-- When provider time is unavailable, fetched_at is the only ordering signal, not proof of freshness.
-- Same-fetch conflicting values must be investigated rather than silently overwritten.
create function ps99_internal.market_latest_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $ps99$
begin
  if (new.id, new.variant_id, new.source_id, new.source_key, new.metric)
     is distinct from (old.id, old.variant_id, old.source_id, old.source_key, old.metric) then
    raise exception using errcode = '23514', constraint = 'market_latest_identity_guard',
      message = 'Latest observation identity cannot be changed.';
  end if;
  if new.fetched_at < old.fetched_at
     or (old.provider_observed_at is not null
         and (new.provider_observed_at is null
              or new.provider_observed_at < old.provider_observed_at))
     or (new.fetched_at = old.fetched_at
         and (new.value is distinct from old.value
              or new.provider_observed_at is distinct from old.provider_observed_at)) then
    raise exception using errcode = '23514', constraint = 'market_latest_freshness_guard',
      message = 'Older or conflicting latest observation rejected.';
  end if;
  new.updated_at := now();
  return new;
end;
$ps99$;

revoke all on function ps99_internal.market_latest_set_updated_at()
  from public, anon, authenticated, service_role;

create trigger market_latest_set_updated_at
  before update on public.market_latest
  for each row execute function ps99_internal.market_latest_set_updated_at();

-- Row Level Security: default-deny, then one read-only policy for published, permitted rows.
alter table public.market_latest enable row level security;
alter table public.market_latest force row level security;

-- The variant subquery runs under the caller's own RLS on item_variants (and items), so a row
-- is visible only while its variant and parent item are visible to that caller.
create policy "Public can read published observations of visible variants"
  on public.market_latest
  for select
  to anon, authenticated
  using (
    is_published
    and ps99_internal.can_publish_source_metric(source_id, metric)
    and exists (
      select 1 from public.item_variants v
      where v.id = market_latest.variant_id
    )
  );

-- Explicit grants: remove everything first, then grant the minimum.
revoke all on table public.market_latest from public, anon, authenticated, service_role;
revoke all on sequence public.market_latest_id_seq from public, anon, authenticated, service_role;

-- Clients: read-only, specific columns. They get value_text (exact string), not the numeric
-- value; source_id, import_run_id, import_run_dataset and created_at stay private.
grant select (id, variant_id, source_key, metric, value_text, provider_observed_at, fetched_at,
              is_published, published_at, updated_at)
  on public.market_latest to anon, authenticated;

-- Backend is read-only for now.
grant select on public.market_latest to service_role;
