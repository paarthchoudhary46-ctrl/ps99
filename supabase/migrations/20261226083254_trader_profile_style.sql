alter table ps99_internal.public_traders add column mascot text not null default 'cat', add column intent text not null default 'Open to offers';
create function public.set_trader_style(avatar text, preference text) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=ps99_internal.trader();
begin
 if u is null or ps99_internal.restricted(u) then raise insufficient_privilege;end if;
 if avatar is null or preference is null or avatar not in ('cat','huge','titanic','egg','gem','booth') or preference not in ('Open to offers','Upgrading','Downgrading','Looking for gems','Collecting pets') then raise invalid_parameter_value;end if;
 update ps99_internal.public_traders set mascot=avatar,intent=preference where member=u;
 return found;
end $$;
revoke all on function public.set_trader_style from public,anon;
grant execute on function public.set_trader_style to authenticated;
CREATE OR REPLACE FUNCTION public.trader_page(profile uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object('mascot',t.mascot,'intent',t.intent,'alias','Trader_'||left(t.token::text,8),
 'positive',(select count(*) from ps99_internal.trader_feedback where peer=t.member and positive),
 'negative',(select count(*) from ps99_internal.trader_feedback where peer=t.member and not positive),
 'ads',coalesce((select jsonb_agg(x) from (select id::text,description,created_at+interval '24 hours' expires from ps99_internal.trade_offers where owner_id=t.member and state='open' and created_at>now()-interval '24 hours' order by id desc limit 3)x),'[]'))
 from ps99_internal.public_traders t where t.token=profile and not ps99_internal.restricted(t.member) and not ps99_internal.blocked(auth.uid(),t.member)
$function$
;
