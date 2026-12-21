-- Phase 6 foundation. Owner-only records; no public profile exposure, contact data, account
-- links to third-party services, permissions changes to existing tables, or auth-config changes.
create table public.account_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (display_name = btrim(display_name) and length(display_name) between 1 and 32 and display_name !~ '[[:cntrl:]]'),
  created_at timestamptz not null default now()
);
create table public.user_inventory (
  user_id uuid not null references auth.users(id) on delete cascade,
  variant_id bigint not null references public.item_variants(id) on delete restrict,
  quantity integer not null check (quantity between 1 and 1000000),
  created_at timestamptz not null default now(),
  primary key (user_id, variant_id)
);
create table public.user_wishlist (
  user_id uuid not null references auth.users(id) on delete cascade,
  variant_id bigint not null references public.item_variants(id) on delete restrict,
  quantity integer not null check (quantity between 1 and 1000000),
  created_at timestamptz not null default now(),
  primary key (user_id, variant_id)
);
create index user_inventory_variant_idx on public.user_inventory(variant_id);
create index user_wishlist_variant_idx on public.user_wishlist(variant_id);
comment on table public.account_profiles is 'Private account settings. Email stays in auth.users; no public profile disclosure.';
comment on table public.user_inventory is 'Private self-reported quantities, not proof of game ownership.';
comment on table public.user_wishlist is 'Private user wishlist, not a trading offer.';
alter table public.account_profiles enable row level security;
alter table public.account_profiles force row level security;
alter table public.user_inventory enable row level security;
alter table public.user_inventory force row level security;
alter table public.user_wishlist enable row level security;
alter table public.user_wishlist force row level security;
revoke all on public.account_profiles, public.user_inventory, public.user_wishlist from public, anon, authenticated, service_role;
grant select on public.account_profiles, public.user_inventory, public.user_wishlist to authenticated;
grant insert (user_id,display_name), update (display_name), delete on public.account_profiles to authenticated;
grant insert (user_id,variant_id,quantity), update (quantity), delete on public.user_inventory to authenticated;
grant insert (user_id,variant_id,quantity), update (quantity), delete on public.user_wishlist to authenticated;
create policy profile_self_read on public.account_profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy profile_self_insert on public.account_profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy profile_self_update on public.account_profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy profile_self_delete on public.account_profiles for delete to authenticated using ((select auth.uid()) = user_id);
create policy inventory_self_read on public.user_inventory for select to authenticated using ((select auth.uid()) = user_id);
create policy inventory_self_insert on public.user_inventory for insert to authenticated with check (
  (select auth.uid()) = user_id and exists (select 1 from public.item_variants v where v.id = variant_id)
);
create policy inventory_self_update on public.user_inventory for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy inventory_self_delete on public.user_inventory for delete to authenticated using ((select auth.uid()) = user_id);
create policy wishlist_self_read on public.user_wishlist for select to authenticated using ((select auth.uid()) = user_id);
create policy wishlist_self_insert on public.user_wishlist for insert to authenticated with check (
  (select auth.uid()) = user_id and exists (select 1 from public.item_variants v where v.id = variant_id)
);
create policy wishlist_self_update on public.user_wishlist for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy wishlist_self_delete on public.user_wishlist for delete to authenticated using ((select auth.uid()) = user_id);
-- Cap each list at 500 distinct variants per owner. Owner-only row access and a
-- per-owner/per-table transaction lock make concurrent inserts respect this cap.
-- Store quantities as integers rather than one record per item.
create function ps99_internal.limit_account_collection()
returns trigger language plpgsql security invoker set search_path = '' as $body$
declare n bigint;
begin
  if new.user_id is distinct from (select auth.uid()) then
    raise exception 'Account collection owner mismatch' using errcode = '42501';
  end if;
  -- Serialize per-user writes. The fixed per-table lock seeds keep inventory independent.
  if tg_table_name = 'user_inventory' then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text, 7161991));
    if exists (select 1 from public.user_inventory where user_id = new.user_id and variant_id = new.variant_id) then return new; end if;
    select count(*) into n from public.user_inventory where user_id = new.user_id;
  elsif tg_table_name = 'user_wishlist' then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text, 7161992));
    if exists (select 1 from public.user_wishlist where user_id = new.user_id and variant_id = new.variant_id) then return new; end if;
    select count(*) into n from public.user_wishlist where user_id = new.user_id;
  else
    raise exception 'Unsupported collection table';
  end if;
  if n >= 500 then raise exception 'Collection limit reached' using errcode = '23514'; end if;
  return new;
end;
$body$;
revoke all on function ps99_internal.limit_account_collection() from public, anon, authenticated, service_role;
create trigger inventory_insert_limit before insert on public.user_inventory for each row execute function ps99_internal.limit_account_collection();
create trigger wishlist_insert_limit before insert on public.user_wishlist for each row execute function ps99_internal.limit_account_collection();
