-- Phase 1B.2: source_item_keys only (private provider identifier -> canonical variant map).
-- Fully private: RLS enabled and forced, no policies, no client grants. The server role is
-- read-only for now; mappings are created and reviewed by an administrator.
-- Matching uses verified provider identifiers and applicable variant modifiers, not display names.
-- Provider-specific canonicalization must be deterministic and validated by the future importer.

create table public.source_item_keys (
  id                  bigint generated always as identity primary key,
  source_id           bigint not null references public.data_sources (id) on delete restrict,
  provider_category   text not null,   -- provider's own category, stored exactly as supplied
  provider_item_key   text not null,   -- unique external variant key; include verified modifiers
                                       -- deterministically when the provider supplies only a base ID
  provider_modifiers  jsonb not null default '{}'::jsonb,  -- raw provider modifiers (e.g. pt, sh, tn)
  variant_id          bigint references public.item_variants (id) on delete restrict,

  match_status        text not null default 'unresolved',
  match_basis         text,            -- evidence for a match; NULL unless matched
  match_notes         text,            -- optional reviewer notes (private)

  created_at          timestamptz not null default now(),
  last_seen_at        timestamptz not null default now(),
  matched_at          timestamptz,
  reviewed_at         timestamptz,

  constraint source_item_keys_provider_key
    unique (source_id, provider_category, provider_item_key),
  constraint source_item_keys_provider_category_clean
    check (provider_category = btrim(provider_category) and provider_category <> ''
           and length(provider_category) <= 200),
  constraint source_item_keys_provider_item_key_clean
    check (provider_item_key = btrim(provider_item_key) and provider_item_key <> ''
           and length(provider_item_key) <= 300),
  constraint source_item_keys_provider_modifiers_object
    check (jsonb_typeof(provider_modifiers) = 'object'),
  constraint source_item_keys_match_status_valid
    check (match_status in ('unresolved', 'matched', 'conflicting', 'rejected')),
  constraint source_item_keys_match_basis_valid
    check (match_basis is null
           or match_basis in ('provider_identifier', 'verified_modifiers', 'manual_review')),
  constraint source_item_keys_match_notes_clean
    check (match_notes is null
           or (btrim(match_notes) <> '' and length(match_notes) <= 2000)),
  constraint source_item_keys_seen_order
    check (last_seen_at >= created_at),
  -- Only a confirmed match may point at a canonical variant. Disputed, rejected and
  -- unresolved identifiers must not be usable as canonical mappings.
  constraint source_item_keys_match_variant_consistent
    check ((match_status = 'matched') = (variant_id is not null)),
  -- Evidence and timestamps exist exactly when a mapping is matched.
  constraint source_item_keys_matched_has_basis
    check ((match_status = 'matched') = (match_basis is not null)),
  constraint source_item_keys_matched_has_matched_at
    check ((match_status = 'matched') = (matched_at is not null)),
  -- Modifier-based and manual matches need their evidence; rejections need a review.
  constraint source_item_keys_modifiers_basis_needs_modifiers
    check (match_basis is distinct from 'verified_modifiers'
           or provider_modifiers <> '{}'::jsonb),
  constraint source_item_keys_manual_needs_review
    check (match_basis is distinct from 'manual_review' or reviewed_at is not null),
  constraint source_item_keys_rejected_needs_review
    check (match_status <> 'rejected' or reviewed_at is not null)
);

comment on table public.source_item_keys is
  'Private identifier-to-variant map. Only confirmed matches reference canonical variants; verified aliases are allowed.';

-- Indexes (the unique constraint already indexes source_id + provider_category + provider_item_key).
-- Multiple verified provider aliases may reference the same variant. The provider-key
-- unique constraint above still prevents one external identifier from mapping twice.
create index source_item_keys_matched_variant_idx
  on public.source_item_keys (source_id, provider_category, variant_id)
  where match_status = 'matched';
create index source_item_keys_variant_id_idx
  on public.source_item_keys (variant_id);
create index source_item_keys_source_status_idx
  on public.source_item_keys (source_id, match_status);

-- Row Level Security: default-deny, no policies at all.
alter table public.source_item_keys enable row level security;
alter table public.source_item_keys force row level security;

revoke all on table public.source_item_keys from public, anon, authenticated, service_role;
revoke all on sequence public.source_item_keys_id_seq from public, anon, authenticated, service_role;

-- Server role: read-only for now.
grant select on table public.source_item_keys to service_role;
