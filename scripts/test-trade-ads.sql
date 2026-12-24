begin;
do $test$
declare u uuid:=gen_random_uuid(); v bigint:=12889; t bigint;
begin
 insert into auth.users(id) values(u);
 insert into auth.identities(user_id,provider_id,provider,identity_data) values(u,'123456789012345678','discord','{"sub":"123456789012345678"}');
 perform set_config('request.jwt.claim.sub',u::text,true);
 t:=public.post_trade_ad('0,'||v||'.1~0','Trader123','LF huges');
 if not exists(select from public.browse_trade_ads('offering',t,'Swirl Frog',true) where mine and description='LF huges') or exists(select from public.browse_trade_ads('requesting',t,'Swirl Frog')) or not exists(select from public.browse_trade_ads('requesting',t,'offers')) then raise exception 'Search failed';end if;
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 if public.close_trade(t,true) or exists(select from public.browse_trade_ads('all',t) where discord_id is not null) then raise exception 'Access leak';end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 if not public.close_trade(t,false) then raise exception 'Owner close failed';end if; if exists(select from public.browse_trade_ads('all',t)) then raise exception 'Close failed';end if;
end $test$;
set local role anon;
select has_function_privilege('anon','public.post_trade_ad(text,text,text)','execute'), count(*) from public.browse_trade_ads();
rollback;
