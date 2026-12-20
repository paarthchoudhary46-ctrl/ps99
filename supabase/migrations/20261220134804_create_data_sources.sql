-- Phase 1A: private source registry (data_sources only).
-- Default-deny: RLS enabled, no policies, no client grants. No provider is seeded
-- and nothing defaults to approved. A public attribution projection is a later batch.
create table public.data_sources (
  id                      bigint generated always as identity primary key,
  source_key              text not null,
  display_name            text not null,
  base_url                text not null,
  docs_url                text,
  terms_url               text,

  -- Attribution (no secrets or credentials belong in this table).
  attribution_required    boolean, -- NULL = not yet reviewed
  attribution_text        text,

  -- Permission gates: nothing is approved or commercially allowed by default.
  permission_status       text not null default 'unreviewed',
  commercial_use_status   text not null default 'unknown',
  allowed_capabilities    text[] not null default '{}',
  permission_notes        text,

  -- Review and import timestamps (UTC, timestamptz).
  reviewed_at             timestamptz,
  last_success_at         timestamptz,
  created_at              timestamptz not null default now(),

  constraint data_sources_source_key_key unique (source_key),
  constraint data_sources_source_key_format
    check (source_key ~ '^[a-z0-9]+(_[a-z0-9]+)*$'),
  constraint data_sources_display_name_not_blank
    check (btrim(display_name) <> ''),
  constraint data_sources_base_url_https
    check (base_url ~* '^https://[^[:space:]]+$'),
  constraint data_sources_docs_url_https
    check (docs_url is null or docs_url ~* '^https://[^[:space:]]+$'),
  constraint data_sources_terms_url_https
    check (terms_url is null or terms_url ~* '^https://[^[:space:]]+$'),
  constraint data_sources_attribution_text_required
    check (attribution_required is distinct from true
           or (attribution_text is not null and btrim(attribution_text) <> '')),
  constraint data_sources_permission_status_valid
    check (permission_status in
      ('unreviewed', 'pending_review', 'approved', 'restricted', 'denied', 'revoked')),
  constraint data_sources_commercial_use_status_valid
    check (commercial_use_status in
      ('unknown', 'pending_review', 'allowed', 'not_allowed')),
  constraint data_sources_allowed_capabilities_valid
    check (array_position(allowed_capabilities, null) is null
      and allowed_capabilities <@ array[
      'metadata', 'rap', 'supply', 'history', 'images', 'community_values'
    ]::text[]),
  -- Capabilities and commercial use can only be granted to an approved source.
  constraint data_sources_capabilities_require_approval
    check (permission_status = 'approved' or cardinality(allowed_capabilities) = 0),
  constraint data_sources_commercial_requires_approval
    check (permission_status = 'approved' or commercial_use_status <> 'allowed'),
  -- Approval requires a scoped review, known attribution and recorded permission evidence.
  constraint data_sources_approval_requires_review
    check (permission_status <> 'approved'
           or (reviewed_at is not null
               and attribution_required is not null
               and cardinality(allowed_capabilities) > 0
               and (terms_url is not null
                    or (permission_notes is not null and btrim(permission_notes) <> ''))))
);

comment on table public.data_sources is
  'Private registry of external data providers and their recorded permissions. Server-only access.';

alter table public.data_sources enable row level security;
alter table public.data_sources force row level security;

-- No policies are created for anon or authenticated, so client access is denied.
revoke all on table public.data_sources from public, anon, authenticated, service_role;
revoke all on sequence public.data_sources_id_seq from public, anon, authenticated, service_role;

-- The trusted server may read the registry and record the last successful import.
-- Source registration, permission review and approval stay with the database administrator.
grant select on table public.data_sources to service_role;
grant update (last_success_at) on table public.data_sources to service_role;
