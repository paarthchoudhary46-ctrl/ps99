-- Phase 1B.1: items and item_variants with private source permission enforcement.
-- Public rows must be active, published, and backed by permitted metadata.
-- Catalogue writes and publication are administrator-only until a reviewed importer exists.
-- source_item_keys and game_releases are intentionally not part of this migration.

create table public.items (
  id             bigint generated always as identity primary key,
  canonical_key  text not null,           -- official category + stable config ID
  slug           text not null,
  display_name   text not null,
  game_category  text not null,           -- official source category, not a UI grouping
  rarity         text,
  tier           smallint,                -- item-level tier where applicable
  kind           text,
  tradeable      boolean,                 -- NULL = unknown, never inferred
  description    text,
  source_id      bigint not null references public.data_sources (id) on delete restrict,

  first_seen_at  timestamptz not null default now(),
  last_seen_at   timestamptz not null default now(),
  is_active      boolean not null default true,

  is_published   boolean not null default false,
  published_at   timestamptz,
  created_at     timestamptz not null default now(),

  constraint items_canonical_key_key unique (canonical_key),
  constraint items_slug_key unique (slug),
  constraint items_canonical_key_clean
    check (canonical_key = btrim(canonical_key) and canonical_key <> ''
           and length(canonical_key) <= 200),
  constraint items_slug_format
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 120),
  constraint items_display_name_not_blank
    check (btrim(display_name) <> ''),
  constraint items_game_category_not_blank
    check (btrim(game_category) <> ''),
  constraint items_rarity_not_blank
    check (rarity is null or btrim(rarity) <> ''),
  constraint items_kind_not_blank
    check (kind is null or btrim(kind) <> ''),
  constraint items_tier_nonnegative
    check (tier is null or tier >= 0),
  constraint items_seen_order
    check (last_seen_at >= first_seen_at),
  constraint items_published_consistent
    check (is_published = (published_at is not null))
);

create table public.item_variants (
  id             bigint generated always as identity primary key,
  item_id        bigint not null references public.items (id) on delete restrict,
  variant_key    text not null,           -- normalized from verified source modifiers only
  pet_type       text,                    -- NULL = not applicable
  shiny          boolean,                 -- NULL = not applicable
  tier           smallint,                -- variant tier where applicable
  modifiers      jsonb not null default '{}'::jsonb,
  source_id      bigint not null references public.data_sources (id) on delete restrict,

  first_seen_at  timestamptz not null default now(),
  last_seen_at   timestamptz not null default now(),
  is_active      boolean not null default true,

  is_published   boolean not null default false,
  published_at   timestamptz,
  created_at     timestamptz not null default now(),

  constraint item_variants_item_variant_key unique (item_id, variant_key),
  constraint item_variants_variant_key_clean
    check (variant_key = btrim(variant_key) and variant_key <> ''
           and length(variant_key) <= 200),
  constraint item_variants_pet_type_valid
    check (pet_type is null or pet_type in ('normal', 'golden', 'rainbow')),
  constraint item_variants_tier_nonnegative
    check (tier is null or tier >= 0),
  constraint item_variants_modifiers_object
    check (jsonb_typeof(modifiers) = 'object'),
  constraint item_variants_seen_order
    check (last_seen_at >= first_seen_at),
  constraint item_variants_published_consistent
    check (is_published = (published_at is not null))
);

comment on table public.items is
  'Canonical catalogue items. Unpublished by default; public clients read published rows only.';
comment on table public.item_variants is
  'Observed/official item variants. Visible publicly only when the variant and its item are both published.';

-- Indexes (unique constraints already index canonical_key, slug and item_id + variant_key).
create index items_published_category_active_idx
  on public.items (game_category, is_active) where is_published;
create index items_lower_display_name_idx
  on public.items (lower(display_name));
create index items_source_id_idx
  on public.items (source_id);
create index item_variants_source_id_idx
  on public.item_variants (source_id);

-- Private, non-Data-API helper. Return only an eligibility boolean; never expose
-- the registry, permission notes or any credentials. Fixed search_path and no dynamic SQL.
create schema ps99_internal;
revoke all on schema ps99_internal from public, anon, authenticated, service_role;
grant usage on schema ps99_internal to anon, authenticated;

create function ps99_internal.can_publish_source_metadata(p_source_id bigint)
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
      and 'metadata' = any(ds.allowed_capabilities)
  );
$ps99$;

revoke all on function ps99_internal.can_publish_source_metadata(bigint)
  from public, anon, authenticated, service_role;
grant execute on function ps99_internal.can_publish_source_metadata(bigint)
  to anon, authenticated;

-- Row Level Security: default-deny, then an active, published and permission-gated read policy.
alter table public.items enable row level security;
alter table public.items force row level security;
alter table public.item_variants enable row level security;
alter table public.item_variants force row level security;

create policy "Public can read published items"
  on public.items
  for select
  to anon, authenticated
  using (
    is_published and is_active
    and ps99_internal.can_publish_source_metadata(source_id)
  );

create policy "Public can read published variants of published items"
  on public.item_variants
  for select
  to anon, authenticated
  using (
    is_published and is_active
    and ps99_internal.can_publish_source_metadata(source_id)
    and exists (
      select 1 from public.items i
      where i.id = item_variants.item_id and i.is_published and i.is_active
    )
  );

-- Explicit grants: remove everything first, then grant the minimum.
revoke all on table public.items, public.item_variants
  from public, anon, authenticated, service_role;
revoke all on sequence public.items_id_seq, public.item_variants_id_seq
  from public, anon, authenticated, service_role;

-- Clients: read-only, specific columns (internal source_id and created_at stay private).
grant select (id, canonical_key, slug, display_name, game_category, rarity, tier, kind,
              tradeable, description, first_seen_at, last_seen_at, is_active,
              is_published, published_at)
  on public.items to anon, authenticated;
grant select (id, item_id, variant_key, pet_type, shiny, tier, modifiers,
              first_seen_at, last_seen_at, is_active, is_published, published_at)
  on public.item_variants to anon, authenticated;

-- Backend is read-only for now. Do not grant arbitrary catalogue writes until the
-- approved importer is built with source permission checks and a controlled publish workflow.
grant select on public.items, public.item_variants to service_role;
