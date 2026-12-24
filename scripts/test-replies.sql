begin;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); t bigint; r bigint;
begin
 insert into auth.users(id) values(a),(b),(c);
 insert into auth.identities(user_id,provider_id,provider,identity_data)
 select u,k,'discord',jsonb_build_object('sub',k) from (values(a,'123456789012345681'),(b,'123456789012345682'),(c,'123456789012345683')) x(u,k);
 perform set_config('request.jwt.claim.sub',a::text,true);
 t:=public.post_trade_ad('0,12889.1~0','Trader123','[Upgrade]');
 begin perform public.reply_to_trade(t,'500~0,12889.1'); raise exception 'Self reply';exception when others then if sqlerrm<>'Ad unavailable' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',b::text,true);
 r:=public.reply_to_trade(t,'500~0,12889.1');
 if not exists(select from public.trade_inbox() where listing_id=r and mine) or public.respond_trade_reply(r,'interested') then raise exception 'Sender rights';end if;
 perform set_config('request.jwt.claim.sub',c::text,true);
 if exists(select from public.trade_inbox()) or public.respond_trade_reply(r,'declined') then raise exception 'Private reply leaked';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 if not public.respond_trade_reply(r,'interested') then raise exception 'Owner rights';end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if not public.respond_trade_reply(r,'withdrawn') then raise exception 'Withdrawal';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.close_trade(t,false);
 if exists(select from public.trade_inbox()) or has_function_privilege('anon','public.trade_inbox(bigint)','execute') then raise exception 'visibility';end if;
end $$;
select 'passed' as result;
rollback;
