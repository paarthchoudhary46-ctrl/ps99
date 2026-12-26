-- Enable only after the web client has switched to market_page.
-- A hidden HMAC key keeps the counter index free of raw IP addresses and user IDs.
create table ps99_internal.read_salt(id boolean primary key check(id),salt bytea not null);
insert into ps99_internal.read_salt values(true,extensions.gen_random_bytes(32));
create unlogged table ps99_internal.read_windows (
 slot timestamptz not null, visitor bytea not null, hits int not null,
 primary key(slot,visitor)
);
alter table ps99_internal.read_windows enable row level security;
alter table ps99_internal.read_salt enable row level security;
revoke all on ps99_internal.read_windows,ps99_internal.read_salt from public,anon,authenticated,service_role;

create function public.guard_market_reads() returns void
language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare
 route text:=trim(both '/' from current_setting('request.path',true));
 headers jsonb;
 ip text; who text; visitor_hash bytea; used int;
 window_start timestamptz:=date_trunc('minute',statement_timestamp());
begin
 if current_setting('role',true) not in ('anon','authenticated') or route is null then return; end if;
 if route in ('items','item_variants','item_images','market_latest','game_releases') then
   raise sqlstate 'PT403' using message='Refresh the website to load current market data.';
 end if;
 if route not in ('rpc/market_page','rpc/get_market_history','rpc/get_current_community_values',
  'rpc/get_community_value_history','rpc/rank_complete_catalogue','rpc/rank_value_catalogue',
  'rpc/rank_public_catalogue','rpc/catalogue_prices','rpc/development_prices','rpc/variant_estimates',
  'rpc/live_market_pulse','rpc/browse_trade_ads','rpc/browse_trades','rpc/trader_page','rpc/community_board') then return; end if;
 if current_setting('request.method',true) is distinct from 'POST' then
   raise sqlstate 'PT405' using message='Use POST for market reads.';
 end if;
 headers:=current_setting('request.headers',true)::jsonb;
 ip:=coalesce(nullif(trim(headers->>'cf-connecting-ip'),''),nullif(trim(split_part(headers->>'x-forwarded-for',',',1)),''),'unknown');
 who:=coalesce('account:'||auth.uid()::text,'network:'||left(ip,64));
 select extensions.hmac(convert_to(who||':'||window_start::text,'UTF8'),salt,'sha256') into strict visitor_hash from ps99_internal.read_salt;
 insert into ps99_internal.read_windows as w values(window_start,visitor_hash,1)
 on conflict(slot,visitor) do update set hits=w.hits+1 returning hits into used;
 if used>120 then
   raise sqlstate 'PT429' using message='Too many market requests. Please wait a minute.';
 end if;
end $$;
revoke all on function public.guard_market_reads() from public;
grant execute on function public.guard_market_reads() to anon, authenticated,service_role;
do $$
declare fn regprocedure;
begin
 if exists(select from pg_db_role_setting s, unnest(s.setconfig) conf where conf like 'pgrst.db_pre_request%') then
  raise exception 'Review existing API hook before proceeding';
 end if;
 for fn in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
 and proname in ('get_market_history','get_current_community_values','get_community_value_history',
 'rank_complete_catalogue','rank_value_catalogue','rank_public_catalogue','catalogue_prices','development_prices',
 'variant_estimates','live_market_pulse','browse_trade_ads','browse_trades','trader_page','community_board')
 loop execute format('alter function %s volatile',fn); end loop;
end $$;
select cron.schedule('ps99-clean-read-windows','*/5 * * * *',$job$delete from ps99_internal.read_windows where slot < now()-interval '10 minutes'$job$);
alter role authenticator set pgrst.db_pre_request='public.guard_market_reads';
notify pgrst,'reload schema';
notify pgrst,'reload config';
