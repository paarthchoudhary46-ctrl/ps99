begin;
do $test$
declare u uuid:=gen_random_uuid(); v bigint; t bigint;
begin
 select id into strict v from public.item_variants where ps99_internal.listable_pet(id) is not null limit 1;
 insert into auth.users(id) values(u);
 insert into auth.identities(user_id,provider_id,provider,identity_data) values(u,'123456789012345678','discord','{"sub":"123456789012345678"}');
 perform set_config('request.jwt.claim.sub',u::text,true);
 t:=public.post_trade('0,'||v||'.1~500');
 if not exists(select from public.browse_trades('',true) where listing_id=t and mine) then raise exception 'Missing offer';end if;
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 if public.close_trade(t,true) or exists(select from public.browse_trades() where discord_id is not null) then raise exception 'Access leak';end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 if not public.close_trade(t,false) then raise exception 'Owner close failed';end if;
end $test$;
set local role anon;
select has_function_privilege('anon','public.post_trade(text)','execute'),count(*) from public.browse_trades();
rollback;
