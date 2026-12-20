-- Phase 1C.2: item_images only (references to approved image assets; no image binaries).
-- Unpublished by default. Public clients can read a row only when ALL hold:
--   * the image is published and its own permission_status is 'approved'
--   * its source is approved with the 'images' capability (private helper below)
--   * its variant is visible to the same client (which itself requires a published, active
--     variant and item backed by an approved source with the 'metadata' capability)
-- No client writes; the server role is read-only for now. Depends on the existing
-- ps99_internal schema created by the items/item_variants migration.

create table public.item_images (
  id                 bigint generated always as identity primary key,
  variant_id         bigint not null references public.item_variants (id) on delete restrict,
  source_id          bigint not null references public.data_sources (id) on delete restrict,

  asset_id           text not null,     -- validated opaque asset ID or Roblox asset reference
  image_url          text not null,     -- HTTPS reference only; the image itself is never stored
  permission_status  text not null default 'unreviewed',
  permission_evidence text, -- private reference to the reviewed permission record, never credentials

  is_published       boolean not null default false,
  published_at       timestamptz,
  reviewed_at        timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  constraint item_images_variant_source_asset_key unique (variant_id, source_id, asset_id),
  constraint item_images_asset_id_clean
    check (asset_id ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$'
           or asset_id ~ '^rbxassetid://[0-9]{1,20}$'),
  -- Deliberately narrow public CDN URL syntax: DNS-style host, absolute clean path,
  -- no userinfo, ports, query, fragment, escapes, whitespace or traversal segments.
  -- Syntax alone cannot establish safety, licensing, or absence of path-based tokens.
  -- Future importer must validate approved hostnames and stable public references.
  constraint item_images_image_url_https
    check (length(image_url) <= 2048
           and image_url ~ '^https://([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?[.])+[A-Za-z]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?/[A-Za-z0-9._~/-]+$'
           and image_url !~ '(^|/)[.]{1,2}(/|$)'),
  constraint item_images_permission_status_valid
    check (permission_status in
      ('unreviewed', 'pending_review', 'approved', 'restricted', 'denied', 'revoked')),
  constraint item_images_approved_has_review
    check (permission_status <> 'approved'
           or (reviewed_at is not null and permission_evidence is not null)),
  constraint item_images_permission_evidence_clean
    check (permission_evidence is null
           or (btrim(permission_evidence) <> '' and length(permission_evidence) <= 1000)),
  constraint item_images_published_requires_approval
    check (not is_published or permission_status = 'approved'),
  constraint item_images_published_consistent
    check (is_published = (published_at is not null))
);

comment on table public.item_images is
  'Approved image references per item variant (no binaries). Unpublished by default; public reads require image, source and parent visibility.';
comment on column public.item_images.permission_evidence is
  'Private reference to the reviewed licence or grant of permission. No credentials or user data.';
comment on column public.item_images.image_url is
  'Stable public HTTPS asset reference only; importer must check approved domains and permission before publishing.';

-- Indexes (the unique constraint already indexes variant_id + source_id + asset_id).
create index item_images_source_id_idx
  on public.item_images (source_id);
create index item_images_published_variant_idx
  on public.item_images (variant_id) where is_published;

-- Private helper (reuses the non-Data-API ps99_internal schema). Returns only an eligibility
-- boolean; never exposes the registry, permission notes or credentials.
create function ps99_internal.can_publish_source_images(p_source_id bigint)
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
      and 'images' = any(ds.allowed_capabilities)
  );
$ps99$;

revoke all on function ps99_internal.can_publish_source_images(bigint)
  from public, anon, authenticated, service_role;
grant execute on function ps99_internal.can_publish_source_images(bigint)
  to anon, authenticated;

-- Keep updated_at current (private trigger function; not callable by any API role).
create function ps99_internal.item_images_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $ps99$
begin
  new.updated_at := now();
  return new;
end;
$ps99$;

revoke all on function ps99_internal.item_images_set_updated_at()
  from public, anon, authenticated, service_role;

create trigger item_images_set_updated_at
  before update on public.item_images
  for each row execute function ps99_internal.item_images_set_updated_at();

-- Row Level Security: default-deny, then one read-only policy for published, approved images.
alter table public.item_images enable row level security;
alter table public.item_images force row level security;

-- The variant subquery is evaluated under the caller's own RLS on item_variants (and items),
-- so an image is visible only while its variant and parent item are visible to that caller.
create policy "Public can read approved published images of visible variants"
  on public.item_images
  for select
  to anon, authenticated
  using (
    is_published
    and permission_status = 'approved'
    and ps99_internal.can_publish_source_images(source_id)
    and exists (
      select 1 from public.item_variants v
      where v.id = item_images.variant_id
    )
  );

-- Explicit grants: remove everything first, then grant the minimum.
revoke all on table public.item_images from public, anon, authenticated, service_role;
revoke all on sequence public.item_images_id_seq from public, anon, authenticated, service_role;

-- Clients: read-only, specific columns (source_id, permission_evidence, reviewed_at and created_at stay private).
grant select (id, variant_id, asset_id, image_url, permission_status,
              is_published, published_at, updated_at)
  on public.item_images to anon, authenticated;

-- Backend is read-only for now.
grant select on public.item_images to service_role;
