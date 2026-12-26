begin;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); t bigint; r bigint;
begin
 insert into auth.users(id) values(a),(b);
 insert into auth.identities(user_id,provider_id,provider,identity_data)
 select u,k,'discord',jsonb_build_object('sub',k) from (values(a,'123456789012345751'),(b,'123456789012345752')) x(u,k);
 perform set_config('request.jwt.claim.sub',a::text,true);
 begin perform public.staff_console('configure','{"slowmode_minutes":3}'); raise exception 'Unauthorized';exception when insufficient_privilege then null;end;
 insert into ps99_internal.trade_reviewers(member,level) values(a,'admin');
 perform public.staff_console('configure','{"slowmode_minutes":3}');
 if public.trade_slowmode()<>3 then raise exception 'bad value';end if;
 t:=public.post_trade_ad('0,6603.1~0','Tester123','[Upgrade]');
 begin perform public.post_trade_ad('0,3121.1~0','Tester123','');raise exception 'bypassed';exception when others then if sqlerrm not like 'Slowmode %' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',b::text,true);
 r:=public.reply_to_trade(t,'500~0,6603.1');
 if not exists(select from public.trade_inbox_with_time() where listing_id=r and sent_at is not null) then raise exception 'missing age';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.staff_console('configure','{"slowmode_minutes":0}');
 perform public.post_trade_ad('0,3121.1~0','Tester123','');
 begin perform public.post_trade_ad('0,3121.1~0','Tester123','');raise exception 'duplicate accepted';exception when others then if sqlerrm not like 'Duplicate%' then raise;end if;end;
end $$;
select public.trade_slowmode() as disabled_in_test;
rollback;
