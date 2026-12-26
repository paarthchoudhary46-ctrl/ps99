-- Retire ratings without deleting old records or changing reports and blocks.
CREATE OR REPLACE FUNCTION public.trader_action(p_item bigint, p_inbox boolean, p_action text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=ps99_internal.trader(); v uuid;
begin
 if u is null or p_inbox is null then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,8429));
 v:=ps99_internal.trade_peer(u,p_item,p_inbox);
 if v is null or v=u then return false;end if;
 if p_action='block' then
 if (select count(*) from ps99_internal.trader_blocks where member=u)>=500 then return false;end if;
 insert into ps99_internal.trader_blocks(member,peer) values(u,v) on conflict do nothing;
 elsif p_action in ('spam','scam','abuse','impersonation') then
 if (select count(*) from ps99_internal.trader_reports where member=u and created>now()-interval '24 hours')>=20 then return false;end if;
 insert into ps99_internal.trader_reports(member,peer,inbox,item,reason) values(u,v,p_inbox,p_item,p_action) on conflict do nothing;
 else return false;end if;
 return found;
end $function$
;
CREATE OR REPLACE FUNCTION public.trader_cards(p_ids bigint[], p_inbox boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=ps99_internal.trader(); k bigint; v uuid; result jsonb:='{}'; info jsonb;
begin
 if u is null or cardinality(p_ids)>8 or p_ids is null then return result;end if;
 foreach k in array p_ids loop
 v:=ps99_internal.trade_peer(u,k,p_inbox);
 if v is null then continue;end if;
 select ps99_internal.display_card(v,p.show_name,p.show_avatar) into info from ps99_internal.trader_preferences p where member=v;
 result:=result||jsonb_build_object(k,coalesce(info,'{}')||jsonb_build_object(
 'profile',(select token from ps99_internal.public_traders where member=v),'reported',exists(select from ps99_internal.trader_reports where member=u and inbox=p_inbox and item=k)));
 end loop;
 return result;
end $function$
;
CREATE OR REPLACE FUNCTION public.trader_page(profile uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object('mascot',t.mascot,'intent',t.intent,'alias','Trader_'||left(t.token::text,8),
 'ads',coalesce((select jsonb_agg(x) from (select id::text,description,created_at+interval '24 hours' expires from ps99_internal.trade_offers where owner_id=t.member and state='open' and created_at>now()-interval '24 hours' order by id desc limit 3)x),'[]'))
 from ps99_internal.public_traders t where t.token=profile and not ps99_internal.restricted(t.member) and not ps99_internal.blocked(auth.uid(),t.member)
$function$
;
do $patch$
declare body text:=pg_get_functiondef('public.staff_console(text,jsonb)'::regprocedure);
fields text:=$fields$(select count(*) from ps99_internal.trader_feedback where peer=b.id and positive) positive,(select count(*) from ps99_internal.trader_feedback where peer=b.id and not positive) negative,$fields$;
begin
 if strpos(body,fields)=0 then raise exception 'Unexpected staff fields'; end if;
 execute replace(body,fields,'');
end $patch$;
