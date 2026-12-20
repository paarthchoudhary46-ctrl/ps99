-- Phase 1D.3: exists_history only (append-style Exists (supply) count history, one row per variant, source and time).
-- PRIVATE table: RLS is enabled and forced and there are NO client policies or client grants.
-- A bounded public chart endpoint (a later, separate migration) will read published rows;
-- this raw table is never exposed directly. The server role is read-only for now. Nothing is
-- fetched or seeded, and Exists counts from different sources are never merged.
-- A future bounded read endpoint must require successful import runs, explicit publication,
-- approved source capabilities (supply AND history), and active/published variant and item metadata.
-- Keep history rows append-style; no automatic deletion or retention policy in this migration.
-- Depends on: item_variants; data_sources_id_source_key_key (id, source_key) from the
-- market_latest migration; import_runs_id_source_dataset_key (id, source_id, dataset) from the
-- game_releases migration.

create table public.exists_history (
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

  -- When the Exists count applies to, and what that time means:
  --   provider_reported  = the provider supplied this observation time (observed_at <= fetched_at)
  --   collected_snapshot = no provider time; we recorded it when we fetched it (observed_at = fetched_at)
  observed_at           timestamptz not null,
  observed_at_basis     text not null,
  fetched_at            timestamptz not null,  -- when we fetched it; no default, never substituted

  import_run_id         bigint not null,
  -- Dataset of the referenced import run; the composite FK proves the run really has it.
  import_run_dataset    text not null,

  is_published          boolean not null default false,
  published_at          timestamptz,
  created_at            timestamptz not null default now(),

  constraint exists_history_variant_source_observed_key unique (variant_id, source_id, observed_at),
  constraint exists_history_source_key_matches_id
    foreign key (source_id, source_key) references public.data_sources (id, source_key)
    on delete restrict on update restrict,
  constraint exists_history_import_run_matches_source_dataset
    foreign key (import_run_id, source_id, import_run_dataset)
    references public.import_runs (id, source_id, dataset)
    on delete restrict on update restrict,
  constraint exists_history_import_run_dataset_valid
    check (import_run_dataset in ('exists', 'exists_history')),
  constraint exists_history_value_whole_nonnegative
    check (value >= 0
           and value < 100000000000000000000::numeric
           and value = trunc(value)),
  constraint exists_history_observed_at_basis_valid
    check (observed_at_basis in ('provider_reported', 'collected_snapshot')),
  constraint exists_history_times_finite
    check (isfinite(observed_at) and isfinite(fetched_at)),
  constraint exists_history_observed_not_after_fetch
    check (observed_at <= fetched_at),
  -- A collected snapshot may only be stamped with our own fetch time, never a made-up time.
  constraint exists_history_snapshot_time_is_fetch_time
    check (observed_at_basis <> 'collected_snapshot' or observed_at = fetched_at),
  -- Undated historical backfill records must not be presented as current snapshots.
  constraint exists_history_snapshot_requires_collection_run
    check (observed_at_basis <> 'collected_snapshot' or import_run_dataset = 'exists'),
  constraint exists_history_published_consistent
    check (is_published = (published_at is not null)),
  constraint exists_history_publication_time_valid
    check (published_at is null or (isfinite(published_at) and published_at >= fetched_at))
);

comment on table public.exists_history is
  'Private Exists (supply) count history per variant, source and observation time. Sources are never merged; missing data is no row, never zero. Unpublished by default; public access only via a separate bounded endpoint.';
comment on column public.exists_history.value is
  'Exact whole number up to 20 digits. Use value_text for JavaScript-safe output.';
comment on column public.exists_history.value_text is
  'Exact decimal string of value (no exponent or fractional digits), safe for JavaScript.';
comment on column public.exists_history.observed_at is
  'Time the Exists count applies to. See observed_at_basis for whether the provider reported it or we collected a snapshot.';
comment on column public.exists_history.observed_at_basis is
  'provider_reported: provider-supplied observation time. collected_snapshot: fetch time from an exists collection run, not a historical backfill.';
comment on column public.exists_history.is_published is
  'Candidate for later bounded public reads; does not grant access by itself. Future endpoint must independently verify succeeded run, permissions and visible parent metadata.';

-- Indexes. The unique constraint indexes (variant_id, source_id, observed_at) and already serves
-- ascending or descending chart range scans per variant/source.
-- Defer a separate published-only covering index until measured query plans justify its space.
-- A source-only index is likewise deferred; normal chart queries specify variant and source.
create index exists_history_import_run_id_idx
  on public.exists_history (import_run_id);

-- Row Level Security: default-deny with NO policies, so no client role can read or write.
alter table public.exists_history enable row level security;
alter table public.exists_history force row level security;

-- Explicit grants: remove everything, then give the server role read-only access.
revoke all on table public.exists_history from public, anon, authenticated, service_role;
revoke all on sequence public.exists_history_id_seq from public, anon, authenticated, service_role;
grant select on table public.exists_history to service_role;
