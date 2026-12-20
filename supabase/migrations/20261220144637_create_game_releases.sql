-- Phase 1C.3: game_releases only (official game release metadata).
-- Unpublished by default. Public clients can read a release only when it is published AND its
-- source is approved with the 'metadata' capability (existing private helper
-- ps99_internal.can_publish_source_metadata). Internal source_id and import_run_id stay private.
-- No client writes; the server role is read-only for now. Nothing is fetched or seeded.
-- Depends on: data_sources, import_runs, and the ps99_internal schema/helper created by the
-- items/item_variants migration.

-- Support source- and dataset-consistent provenance for releases and future market tables.
-- Existing import_runs access permissions and rows are unchanged.
alter table public.import_runs
  add constraint import_runs_id_source_dataset_key unique (id, source_id, dataset);

create table public.game_releases (
  id                    bigint generated always as identity primary key,
  source_id             bigint not null references public.data_sources (id) on delete restrict,
  release_key           text not null,   -- validated upstream release identifier
  title                 text not null,

  -- Official date, as reported by the upstream source. NULL = unknown; never inferred and
  -- never defaulted. Independent of when this website publishes the record.
  official_released_at  timestamptz,
  source_url            text,            -- HTTPS reference to the official release page/feed
  import_run_id         bigint,
  import_run_dataset    text generated always as ('releases'::text) stored,

  -- Website publication state (administrator-controlled), separate from the official date.
  is_published          boolean not null default false,
  published_at          timestamptz,

  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  constraint game_releases_source_release_key unique (source_id, release_key),
  -- Optional import provenance, but when present it must match the provider and release dataset.
  constraint game_releases_import_run_matches_source_dataset
    foreign key (import_run_id, source_id, import_run_dataset)
    references public.import_runs (id, source_id, dataset)
    on delete restrict on update restrict,
  constraint game_releases_release_key_clean
    check (release_key ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$'),
  constraint game_releases_title_clean
    check (btrim(title) <> '' and length(title) <= 300
           and title !~ '[[:cntrl:]]'),
  constraint game_releases_official_date_finite
    check (official_released_at is null or isfinite(official_released_at)),
  -- Stable public HTTPS source URL only. No embedded userinfo, port, query, fragment,
  -- escapes, whitespace or traversal segments. The importer must check the approved host
  -- and public provenance; syntax alone cannot prove a URL is official or credential-free.
  constraint game_releases_source_url_https
    check (source_url is null
           or (length(source_url) <= 2048
               and source_url ~ '^https://([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?[.])+[A-Za-z]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(/[A-Za-z0-9._~/-]*)?$'
               and source_url !~ '(^|/)[.]{1,2}(/|$)')),
  constraint game_releases_published_consistent
    check (is_published = (published_at is not null))
);

comment on table public.game_releases is
  'Official game releases per source. official_released_at is the upstream date; published_at is website publication. Unpublished by default; public reads require an approved metadata source.';
comment on column public.game_releases.official_released_at is
  'Official release date reported by the source. NULL when unknown; not the website publication date.';
comment on column public.game_releases.published_at is
  'When this record was published on the website; unrelated to the official release date.';
comment on column public.game_releases.import_run_dataset is
  'Private constant used to enforce release import provenance. Generated; cannot be supplied by clients.';
comment on column public.game_releases.source_url is
  'Stable public HTTPS release reference; the approved source hostname must be verified by the importer.';

-- Indexes (the unique constraint already indexes source_id + release_key).
create index game_releases_import_run_id_idx
  on public.game_releases (import_run_id);
create index game_releases_published_official_date_idx
  on public.game_releases (official_released_at desc) where is_published;

-- Keep updated_at current (private trigger function; not callable by any API role).
create function ps99_internal.game_releases_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $ps99$
begin
  new.updated_at := now();
  return new;
end;
$ps99$;

revoke all on function ps99_internal.game_releases_set_updated_at()
  from public, anon, authenticated, service_role;

create trigger game_releases_set_updated_at
  before update on public.game_releases
  for each row execute function ps99_internal.game_releases_set_updated_at();

-- Row Level Security: default-deny, then one read-only policy for approved, published releases.
alter table public.game_releases enable row level security;
alter table public.game_releases force row level security;

create policy "Public can read published releases from approved sources"
  on public.game_releases
  for select
  to anon, authenticated
  using (
    is_published
    and ps99_internal.can_publish_source_metadata(source_id)
  );

-- Explicit grants: remove everything first, then grant the minimum.
revoke all on table public.game_releases from public, anon, authenticated, service_role;
revoke all on sequence public.game_releases_id_seq from public, anon, authenticated, service_role;

-- Clients: read-only, specific columns (source_id, import_run_id, import_run_dataset and created_at stay private).
grant select (id, release_key, title, official_released_at, source_url,
              is_published, published_at, updated_at)
  on public.game_releases to anon, authenticated;

-- Backend is read-only for now.
grant select on public.game_releases to service_role;
