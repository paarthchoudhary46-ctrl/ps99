begin;
do $test$ declare a uuid:=gen_random_uuid();begin
insert into auth.users(id) values(a);
insert into auth.identities(user_id,provider_id,provider,identity_data) values(a,'123456789012345751','discord','{"sub":"123456789012345751"}');
perform set_config('request.jwt.claim.sub',a::text,true);
if public.can_upload_catalogue_art() then raise exception 'user allowed';end if;
insert into ps99_internal.trade_reviewers(member,level) values(a,'admin');
perform public.staff_console('add','{"category":"Pets","name":"Trial temporary huge","pet_kind":"Huge","published":true,"amount":"123","demand":"High","trend":"Stable"}');
if jsonb_array_length(public.staff_console('catalogue','{"q":"trial temporary huge"}'))<>6 then raise exception 'variants';end if;
perform public.my_trader_page(true);
if not public.set_trader_style('egg','Upgrading') then raise exception 'style update';end if;
if (public.trader_page(public.my_trader_page())->>'intent') is distinct from 'Upgrading' then raise exception 'style read %',public.trader_page(public.my_trader_page());end if;
perform public.my_trader_page(false);
if public.my_trader_page() is not null then raise exception 'link';end if;
end $test$;
rollback;
