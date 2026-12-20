-- Phase 1C.1: private operational import run log.
-- No providers or runs are seeded; no importer is enabled.
-- Store metadata only, never raw payloads, credentials, request URLs or user data.
create table public.import_runs (
  id                bigint generated always as identity primary key,
  run_id            uuid not null default gen_random_uuid(),
  source_id         bigint not null references public.data_sources (id) on delete restrict,
  dataset           text not null,
  status            text not null default 'running',
  started_at        timestamptz not null default now(),
  finished_at       timestamptz,

  -- All counts refer to candidate records, including any normalized fan-out,
  -- not raw upstream objects or HTTP calls. Outcomes are mutually exclusive.
  records_fetched   bigint not null default 0,
  records_inserted  bigint not null default 0,
  records_updated   bigint not null default 0,
  records_rejected  bigint not null default 0,
  records_skipped   bigint not null default 0,

  checksum          text, -- SHA-256 hex digest of normalized data, never the data itself.
  -- Only typed checkpoints; never store opaque upstream tokens or arbitrary URLs.
  checkpoint_page   bigint,
  checkpoint_at     timestamptz,
  error_code        text,
  -- Fixed messages, not freeform upstream error details or stack traces.
  error_summary     text generated always as (
    case error_code
      when 'network_timeout' then 'Network request timed out.'
      when 'rate_limited' then 'Provider rate limit reached.'
      when 'http_error' then 'Provider returned an HTTP error.'
      when 'invalid_response' then 'Provider response was invalid.'
      when 'validation_failed' then 'Record validation failed.'
      when 'source_not_approved' then 'Source or dataset not approved.'
      when 'database_error' then 'Database operation failed.'
      when 'interrupted' then 'Import was interrupted.'
      when 'cancelled' then 'Import was cancelled.'
      when 'unknown' then 'Import did not complete successfully.'
    end
  ) stored,

  constraint import_runs_run_id_key unique (run_id),
  constraint import_runs_dataset_valid
    check (dataset in ('catalogue', 'rap', 'exists', 'releases', 'images',
                       'rap_history', 'exists_history', 'community_values')),
  constraint import_runs_status_valid
    check (status in ('running', 'succeeded', 'failed', 'partial', 'cancelled', 'abandoned')),
  constraint import_runs_counts_nonnegative
    check (records_fetched >= 0 and records_inserted >= 0
           and records_updated >= 0 and records_rejected >= 0 and records_skipped >= 0),
  -- Cast before addition to avoid overflow even for invalid large inputs.
  constraint import_runs_counts_consistent
    check (records_inserted::numeric + records_updated + records_rejected
           + records_skipped <= records_fetched),
  constraint import_runs_finished_matches_status
    check ((status = 'running') = (finished_at is null)),
  constraint import_runs_finish_after_start
    check (finished_at is null or finished_at >= started_at),
  constraint import_runs_checksum_sha256
    check (checksum is null or checksum ~ '^[0-9a-f]{64}$'),
  constraint import_runs_checkpoint_page_valid
    check (checkpoint_page is null or checkpoint_page >= 0),
  constraint import_runs_error_code_valid
    check (error_code is null or error_code in
      ('network_timeout', 'rate_limited', 'http_error', 'invalid_response',
       'validation_failed', 'source_not_approved', 'database_error',
       'interrupted', 'cancelled', 'unknown')),
  constraint import_runs_error_matches_status
    check ((status in ('failed', 'partial', 'cancelled', 'abandoned')) = (error_code is not null)),
  constraint import_runs_abandoned_reason
    check (status <> 'abandoned' or error_code = 'interrupted'),
  constraint import_runs_cancelled_reason
    check (status <> 'cancelled' or error_code = 'cancelled')
);

comment on table public.import_runs is
  'Private import run log (metadata only). No credentials, raw API responses or user data.';
comment on column public.import_runs.records_fetched is
  'Count of candidate records considered, including normalized fan-out. All outcome counts use the same unit.';
comment on column public.import_runs.checkpoint_page is
  'Optional numeric resume page. Opaque upstream cursors are intentionally not stored.';
comment on column public.import_runs.checkpoint_at is
  'Optional timestamp watermark for time-based resumption.';
comment on column public.import_runs.error_summary is
  'Generated generic message from a fixed error code; never raw error details.';

-- An administrator may mark an interrupted run abandoned to release its slot.
-- No automatic stale-run handling, scheduling, or importer writes are enabled yet.
create unique index import_runs_one_running_per_dataset_idx
  on public.import_runs (source_id, dataset) where status = 'running';
create index import_runs_source_dataset_started_idx
  on public.import_runs (source_id, dataset, started_at desc);
create index import_runs_last_success_idx
  on public.import_runs (source_id, dataset, finished_at desc) where status = 'succeeded';

alter table public.import_runs enable row level security;
alter table public.import_runs force row level security;
revoke all on table public.import_runs from public, anon, authenticated, service_role;
revoke all on sequence public.import_runs_id_seq from public, anon, authenticated, service_role;
grant select on table public.import_runs to service_role;
