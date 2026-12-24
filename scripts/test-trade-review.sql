begin;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); t bigint; r bigint; k bigint; j jsonb;
begin
 insert into auth.users(id) values(a),(b),(c);
 insert into auth.identities(user_id,provider_id,provider,identity_data)
 select u,providerkey,'discord',jsonb_build_object('sub',providerkey) from (values(a,'123456789012345711'),(b,'123456789012345712'),(c,'123456789012345713')) x(u,providerkey);
 perform set_config('request.jwt.claim.sub',a::text,true);
 t:=public.post_trade_ad('0,12889.1~0','Trader123','[Upgrade]');
 begin perform public.reply_to_trade(t,'500~0,12889.1'); raise exception 'Self reply';exception when others then if sqlerrm<>'Ad unavailable' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',b::text,true);
 r:=public.reply_to_trade(t,'500~0,12889.1');
 if not public.trader_action(t,false,'spam') then raise exception 'report failed';end if;
 select case_id into k from ps99_internal.trader_reports where member=b and item=t;
 if public.can_review_trades() or has_function_privilege('anon','public.trade_report_queue(text,bigint)','execute') or has_table_privilege('authenticated','ps99_internal.trade_reviewers','insert') then raise exception 'permissions'; end if;
 begin perform public.trade_report_queue('open'); raise exception 'queue leak';exception when insufficient_privilege then null;end;
 begin perform public.review_trade_report(k,0,'resolved'); raise exception 'write leak';exception when insufficient_privilege then null;end;
 insert into ps99_internal.trade_reviewers values(b),(c);
 if public.review_trade_report(k,0,'resolved') then raise exception 'self-review';end if;
 perform set_config('request.jwt.claim.sub',c::text,true);
 j:=public.trade_report_queue('open',k+1);
 if j->'rows'->0->>'id' is distinct from k::text or j::text like '%'||b::text||'%' or j::text like '%12345678901234571%' then raise exception 'invalid summary';end if;
 if public.review_trade_report(k,0,'ban') then raise exception 'bad action';end if;
 if not public.review_trade_report(k,0,'dismissed') then raise exception 'dismiss';end if;
 if public.review_trade_report(k,0,'open') then raise exception 'stale revision';end if;
 if not public.review_trade_report(k,1,'open') then raise exception 'reopen';end if;
 if not public.review_trade_report(k,2,'resolved') then raise exception 'resolve';end if;
 if (select count(*) from ps99_internal.trade_review_log where report=k)<>3 then raise exception 'history';end if;
 delete from ps99_internal.trade_reviewers where member=c;
 if public.can_review_trades() then raise exception 'revocation';end if;
end $$;
select 'review tests passed' as result;
rollback;
