-- Independent development estimates, version 1. No writes to RAP, supply or staff values.
create table ps99_internal.price_model(
 variant bigint primary key references public.item_variants on delete cascade,
 sampled timestamptz not null, rap numeric, suggested numeric, median7 numeric, median30 numeric,
 days7 int, days30 int, flag text, confidence text, trend text, interest text, supply numeric);
create table ps99_internal.price_days(
 variant bigint references public.item_variants on delete cascade,day date,sampled timestamptz not null,
 amount numeric not null,confidence text not null,primary key(variant,day));
-- Release applies only to this exact staff decision. Any new decision locks by default.
create table ps99_internal.price_releases(entry bigint primary key references public.community_values on delete cascade);
alter table ps99_internal.price_model enable row level security;
revoke all on ps99_internal.price_model from public,anon,authenticated,service_role;
alter table ps99_internal.price_days enable row level security;
revoke all on ps99_internal.price_days from public,anon,authenticated,service_role;
alter table ps99_internal.price_releases enable row level security;
revoke all on ps99_internal.price_releases from public,anon,authenticated,service_role;

create function ps99_internal.midpoint(a numeric[]) returns numeric language sql immutable strict set search_path='' as $$
select (a[(cardinality(a)+1)/2]+a[(cardinality(a)+2)/2])/2
$$;
create function ps99_internal.reprice() returns void language plpgsql security definer set search_path='' as $$
declare stamp timestamptz; today date;
begin
 if not pg_try_advisory_xact_lock(723446) then return;end if;
 if not exists(select from public.data_sources where source_key='ps99rap' and permission_status='approved' and allowed_capabilities @> array['rap','history','supply']) then return;end if;
 select max(m.fetched_at) into stamp from public.market_latest m join public.import_runs ir on ir.id=m.import_run_id and ir.status='succeeded'
 where m.metric='rap' and m.source_key='ps99rap' and m.is_published and m.fetched_at<=now();
 if stamp is null or stamp<now()-interval '6 hours' then return;end if;
 today:=(stamp at time zone 'UTC')::date;
 with current_prices as materialized (
 select v.id, m.value rap,s.value supply from public.item_variants v join public.items i on i.id=v.item_id
 join public.market_latest m on m.variant_id=v.id and m.metric='rap' and m.source_key='ps99rap' and m.is_published and m.fetched_at=stamp and m.value>0
 join public.import_runs run on run.id=m.import_run_id and run.status='succeeded'
 left join public.market_latest s on s.variant_id=v.id and s.metric='exists' and s.source_id=m.source_id and s.is_published and s.fetched_at=stamp and exists(select from public.import_runs sr where sr.id=s.import_run_id and sr.status='succeeded')
 where v.is_active and v.is_published and i.is_active and i.is_published
 ), readings as (
 select distinct on (h.variant_id,(h.observed_at at time zone 'UTC')::date) h.variant_id id,(h.observed_at at time zone 'UTC')::date d,h.value price
 from public.rap_history h join public.import_runs r on r.id=h.import_run_id and r.status='succeeded'
 where h.source_key='ps99rap' and h.is_published and h.value>0 and h.observed_at>=((today-29)::timestamp at time zone 'UTC') and h.observed_at<(today::timestamp at time zone 'UTC')
 order by h.variant_id,(h.observed_at at time zone 'UTC')::date,h.observed_at desc
 ), stats as (
 select id,count(*)::int n,count(*) filter(where d>today-7)::int n7,
 ps99_internal.midpoint(array_agg(price order by price)) m30,
 ps99_internal.midpoint(array_agg(price order by price) filter(where d>today-7)) m7,
 ps99_internal.midpoint(array_agg(price order by price) filter(where d<today and d>today-7)) baseline,
 ps99_internal.midpoint(array_agg(price order by price) filter(where d<=today-7 and d>today-14)) older,
 count(*) filter(where d<=today-7 and d>today-14) old_n,
 percentile_disc(0.75) within group(order by price) filter(where d>today-7) hi,
 percentile_disc(0.25) within group(order by price) filter(where d>today-7) lo
 from (select * from readings union all select id,today,rap from current_prices) r group by id
 ), requests as (
 select split_part(line,'.',1)::bigint id,count(distinct t.owner_id) seekers
 from ps99_internal.trade_offers t cross join lateral unnest((string_to_array(split_part(t.offer,'~',2),','))[2:]) line
 where t.state='open' and t.created_at>now()-interval '24 hours' and not ps99_internal.restricted(t.owner_id) and line ~ '^[0-9]{1,15}[.]'
 group by 1
 ), scored as (
 select c.*,s.n,s.n7,s.m7,s.m30,s.older,s.old_n,r.seekers,
 case when s.n7<3 then 'Insufficient history'
 when c.supply<=100 then 'Scarce supply'
 when c.rap>=s.baseline*1.5 then 'Price spike'
 when c.rap<=s.baseline*0.5 then 'Price drop'
 when s.hi>s.lo*1.5 then 'Volatile prices'
 when s.n>=14 and (s.m7>s.m30*1.8 or s.m7<s.m30*0.55) then 'Large shift' end flag
 from current_prices c join stats s using(id) left join requests r using(id)
 )
 insert into ps99_internal.price_model(variant,sampled,rap,suggested,median7,median30,days7,days30,flag,confidence,trend,interest,supply)
 select id,stamp,rap,
 case when flag is null then round(case when n>=14 then (m7*6+m30*3+rap)/10 else (m7*9+rap)/10 end) end,
 m7,m30,n7,n,flag,
 case when flag is not null then 'Review' when n7<5 then 'Provisional' when n>=21 and n7>=6 and supply>100 then 'High coverage' else 'Moderate coverage' end,
 case when old_n<4 or n7<4 or flag is not null then 'Unknown' when m7>older*1.05 then 'Rising' when m7<older*0.95 then 'Falling' else 'Stable' end,
 case when seekers>=20 then '20+ seekers' when seekers>=10 then '10–19 seekers' when seekers>=5 then '5–9 seekers' else 'Unknown' end,supply
 from scored
 on conflict(variant) do update set (sampled,rap,suggested,median7,median30,days7,days30,flag,confidence,trend,interest,supply)=
 (excluded.sampled,excluded.rap,excluded.suggested,excluded.median7,excluded.median30,excluded.days7,excluded.days30,excluded.flag,excluded.confidence,excluded.trend,excluded.interest,excluded.supply);
 delete from ps99_internal.price_model where sampled<>stamp or not exists(select from public.market_latest m where m.variant_id=variant and m.source_key='ps99rap' and m.metric='rap' and m.is_published and m.value>0 and m.fetched_at=stamp);
 if pg_database_size(current_database())<300*1024*1024 then
 insert into ps99_internal.price_days select variant,today,sampled,suggested,confidence from ps99_internal.price_model where suggested is not null
 on conflict(variant,day) do nothing;
 end if;
end$$;
revoke all on function ps99_internal.reprice(),ps99_internal.midpoint(numeric[]) from public,anon,authenticated,service_role;
select ps99_internal.reprice();

create function public.variant_estimates(ids bigint[],with_history boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; allowed boolean; manual boolean;
begin
 if ids is null or cardinality(ids)>60 or (with_history and cardinality(ids)>1) then raise invalid_parameter_value; end if;
 select exists(select from public.data_sources where source_key='ps99rap' and permission_status='approved' and allowed_capabilities @> array['rap','history','supply']) into allowed;
 select exists(select from public.data_sources where source_key='staff_values' and permission_status='approved' and 'community_values'=any(allowed_capabilities)) into manual;
 select jsonb_object_agg(v.id,jsonb_build_object(
 'suggested',case when m.sampled>=now()-interval '6 hours' then m.suggested::text end,
 'flag',case when m.sampled is null then 'No priced RAP' when m.sampled<now()-interval '6 hours' then 'Stale data' else m.flag end,
 'confidence',m.confidence,'sampled',m.sampled,'days7',m.days7,'days30',m.days30,
 'median7',m.median7::text,'median30',m.median30::text,'supply',m.supply::text,'rap',m.rap::text,
 'interest',m.interest,'trend',m.trend,'staff',c.value_text,'updated',c.effective_at,
 'locked',c.id is not null and l.entry is null,'staffTrend',n.trend,'demand',n.demand,
 'history',case when allowed and with_history then (select jsonb_agg(x) from (select sampled,amount::text,confidence from ps99_internal.price_days where variant=v.id order by day desc limit 90)x) end
 )) into result from public.item_variants v join public.items i on v.item_id=i.id
 left join ps99_internal.price_model m on allowed and m.variant=v.id and exists(select from public.market_latest ml where ml.variant_id=v.id and ml.source_key='ps99rap' and ml.metric='rap' and ml.fetched_at=m.sampled and ml.value=m.rap and ml.is_published)
 left join lateral(select * from public.community_values where variant_id=v.id and source_key='staff_values' and moderation_status='approved' and effective_at<=now() and approved_at<=now() order by effective_at desc,id desc limit 1)c on manual
 left join ps99_internal.price_releases l on l.entry=c.id
 left join ps99_internal.value_notes n on n.entry=c.id
 where v.id=any(ids) and i.is_published and i.is_active and v.is_published and v.is_active and ps99_internal.can_publish_source_metadata(i.source_id) and ps99_internal.can_publish_source_metadata(v.source_id);
 return coalesce(result,'{}');
end$$;

create function public.set_value_lock(variant_id_input bigint,entry_input bigint,locked boolean) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=ps99_internal.trader();
begin
 perform pg_advisory_xact_lock(8421001);
 if u is null or ps99_internal.rank_of(u) not in ('admin','owner') then raise insufficient_privilege;end if;
 if locked is null or entry_input is null or entry_input is distinct from (select max(id) from public.community_values where variant_id=variant_id_input and source_key='staff_values' and moderation_status='approved') then return false;end if;
 if locked then delete from ps99_internal.price_releases where entry=entry_input;
 else insert into ps99_internal.price_releases values(entry_input) on conflict do nothing;end if;
 insert into ps99_internal.staff_log(actor,action,subject,detail) values(u,case when locked then 'Lock staff value' else 'Use automatic estimate' end,variant_id_input::text,entry_input::text);
 return true;
end$$;
revoke all on function public.variant_estimates(bigint[],boolean),public.set_value_lock(bigint,bigint,boolean) from public,anon,authenticated,service_role;
grant execute on function public.variant_estimates(bigint[],boolean) to anon,authenticated;
grant execute on function public.set_value_lock(bigint,bigint,boolean) to authenticated;
CREATE OR REPLACE FUNCTION public.community_board(p_query text DEFAULT ''::text, p_page integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select coalesce(jsonb_agg(x),'[]') from (select i.display_name as name,v.variant_key as variant,c.value::text as amount,n.demand,n.trend,c.effective_at as updated,
 (select h.value::text from public.community_values h where h.variant_id=v.id and h.source_key='staff_values' and h.moderation_status='approved' and h.id<c.id order by h.id desc limit 1) previous
 from public.items i join public.item_variants v on i.id=v.item_id join lateral (select * from public.community_values where variant_id=v.id and source_key='staff_values' and moderation_status='approved' order by id desc limit 1)c on true
 join ps99_internal.value_notes n on n.entry=c.id where not exists(select from ps99_internal.price_releases where entry=c.id) and i.is_active and i.is_published and v.is_published and v.is_active and strpos(lower(i.display_name),lower(left(p_query,80)))>0
 order by c.id desc limit 21 offset least(10000,greatest(0,p_page))*20)x$function$
;
CREATE OR REPLACE FUNCTION public.staff_console(op text, p jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=ps99_internal.trader(); lvl text; v uuid; target text; k bigint:=(p->>'id')::bigint; a text:=p->>'action'; msg text:=btrim(coalesce(p->>'text','')); q text:=lower(left(coalesce(p->>'q',''),80)); skip int:=least(10000,greatest(0,(p->>'page')::int))*20; res jsonb; rec ps99_internal.trader_reports; src bigint; z bigint; keyname text; cat text; nm text:=btrim(p->>'name'); link text:=nullif(p->>'video',''); ref bigint:=(p->>'ticket')::bigint;
begin
if u is null or op is null or length(p::text)>8000 then raise insufficient_privilege;end if;
if op not in ('users','staff','overview','ads','history','penalties','tickets','mine','catalogue','settings','events','logs') then perform pg_advisory_xact_lock(8421001);end if;
lvl:=ps99_internal.rank_of(u);
if lvl='user' and op not in ('mine','evidence','appeal','my_penalties') then raise insufficient_privilege;end if;
if op in ('users','staff','role','catalogue','history','value','add','edit','events','event','end','settings','configure','logs','transfer') and lvl not in ('admin','owner') then raise insufficient_privilege;end if;
if op='overview' then
return jsonb_build_object('Users',(select count(*) from auth.users where deleted_at is null),'Active now',(select count(*) from ps99_internal.presence where seen>now()-interval '5 minutes'),'New today',(select count(*) from auth.users where created_at>=date_trunc('day',now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'),'Open reports',(select count(*) from ps99_internal.trader_reports where outcome='open'),'Live ads',(select count(*) from ps99_internal.trade_offers where state='open' and created_at>now()-interval '24 hours'),'Appeals',(select count(*) from ps99_internal.penalties where appeal is not null and decision is null));
elsif op in ('users','staff') then
select jsonb_agg(x) into res from (select b.id,b.created_at joined,b.last_sign_in_at login,d.provider_id discord,d.identity_data->>'name' username,d.identity_data->>'full_name' display,ps99_internal.display_card(b.id,false,true)->>'avatar' avatar,ps99_internal.rank_of(b.id) role,h.seen,h.seen>now()-interval '5 minutes' online,
(select count(*) from ps99_internal.trade_offers where owner_id=b.id) ads,(select count(*) from ps99_internal.trader_reports where peer=b.id) reports,(select count(*) from ps99_internal.trader_feedback where peer=b.id and positive) positive,(select count(*) from ps99_internal.trader_feedback where peer=b.id and not positive) negative,ps99_internal.restricted(b.id) banned
from auth.users b left join auth.identities d on d.user_id=b.id and d.provider='discord' left join ps99_internal.presence h on h.member=b.id
where b.deleted_at is null and (op='users' or ps99_internal.rank_of(b.id)<>'user') and strpos(lower(concat_ws(' ',d.provider_id,d.identity_data->>'name',d.identity_data->>'full_name',b.id)),q)>0 order by b.created_at desc,b.id limit 21 offset skip)x;
elsif op='logs' then
select jsonb_agg(x) into res from (select l.*,i.identity_data->>'name' staff from ps99_internal.staff_log l left join auth.identities i on l.actor=i.user_id and i.provider='discord' order by l.id desc limit 21 offset skip)x;
elsif op in ('tickets','mine') then
select jsonb_agg(x) into res from (select t.case_id::text id,t.created,t.outcome,t.reason,t.stage,t.revision,t.item::text item,t.inbox,
case when op='tickets' and t.member<>u and t.peer<>u then t.peer end subject,
case when op='tickets' then 'Trader_'||left(t.peer::text,8) end trader,
case when op='tickets' then t.assigned=u end claimed,t.assigned is not null assigned,
case when t.inbox then r.ad else t.item end as ad,
(select jsonb_agg(y order by y.created) from (select kind,body,video,created from ps99_internal.ticket_posts where ticket=t.case_id and (kind<>'note' or op='tickets') order by id desc limit 50)y) posts,
(select jsonb_agg(name) from storage.objects where bucket_id='ticket-proof' and name like t.case_id::text||'/%') files
from ps99_internal.trader_reports t left join ps99_internal.trade_replies r on t.inbox and r.id=t.item where (op='mine' and t.member=u or op='tickets' and t.member<>u and t.peer<>u and t.outcome=coalesce(p->>'filter','open')) and (q='' or t.case_id::text=q) order by t.case_id desc limit 21 offset skip)x;
elsif op in ('penalties','my_penalties') then
select jsonb_agg(x) into res from (select l.id::text id,l.kind,l.reason,l.created,l.ends,l.lifted,l.appeal,l.decision,l.case_ref,case when op='penalties' then l.member end subject,case when op='penalties' then 'Trader_'||left(l.member::text,8) end trader from ps99_internal.penalties l where (op='penalties' and (q='' or l.member::text=q) or op='my_penalties' and l.member=u) order by (l.appeal is not null and l.decision is null) desc,l.id desc limit 21 offset skip)x;
elsif op='ads' then
select jsonb_agg(x) into res from (select id::text,owner_id subject,alias,description,created_at created,offer from ps99_internal.trade_offers where state='open' and created_at>now()-interval '24 hours' and (q='' or id::text=q or strpos(lower(alias),q)>0) order by id desc limit 21 offset skip)x;
elsif op='settings' then return (select to_jsonb(o)||jsonb_build_object('connected',exists(select from vault.secrets where name='ps99_staff_webhook')) from ps99_internal.site_options o);
elsif op='events' then select jsonb_agg(x) into res from (select g.id,g.title,g.body,g.ends,g.active,g.automatic,g.drawn,(select count(*) from ps99_internal.draw_entries where event=g.id) entries,(select provider_id from auth.identities where user_id=g.winner and provider='discord' limit 1) winner_discord from ps99_internal.events g order by g.id desc limit 21 offset skip)x;
elsif op='catalogue' then
select jsonb_agg(x) into res from (select v.id::text id,i.display_name name,i.rarity,i.description,i.game_category category,v.variant_key variant,i.is_published published,c.value::text amount,c.id::text entry,n.demand,n.trend,m.suggested::text suggestion,m.rap::text rap,m.flag,m.days7,m.confidence,m.sampled,m.interest,m.trend modeltrend,exists(select from ps99_internal.price_releases where entry=c.id) released from public.items i join public.item_variants v on v.item_id=i.id left join lateral(select * from public.community_values where variant_id=v.id and source_key='staff_values' and moderation_status='approved' order by id desc limit 1)c on true left join ps99_internal.value_notes n on n.entry=c.id left join ps99_internal.price_model m on m.variant=v.id and m.sampled>=now()-interval '6 hours' where (coalesce(p->>'filter','open')<>'review' or (m.flag is not null and m.flag<>'Insufficient history' and (c.id is null or exists(select from ps99_internal.price_releases where entry=c.id)))) and strpos(lower(i.display_name||' '||v.variant_key),q)>0 order by i.id desc,v.id limit 21 offset skip)x;
elsif op='history' then select jsonb_agg(x) into res from (select c.value::text amount,c.effective_at created,n.demand,n.trend from public.community_values c join ps99_internal.value_notes n on n.entry=c.id where c.variant_id=k and c.source_key='staff_values' order by c.id desc limit 21 offset skip)x;
else
v:=(p->>'subject')::uuid;
if op in ('claim','note','request','evidence','decision','punish') and (op<>'punish' or ref is not null) then
select * into strict rec from ps99_internal.trader_reports where case_id=case when op='punish' then ref else k end for update;
if op<>'evidence' and u in (rec.member,rec.peer) then raise insufficient_privilege;end if;
if op='punish' then v:=rec.peer;end if;
if op='claim' and rec.assigned is not null and rec.assigned<>u and lvl='moderator' then raise insufficient_privilege;end if;
if op<>'decision' and rec.outcome<>'open' then raise exception 'Ticket closed';end if;
if op<>'evidence' and rec.assigned is not null and rec.assigned<>u and lvl='moderator' and rec.outcome='open' then raise exception 'Already assigned';end if;
end if;
if op='evidence' or op='note' or op='request' then
if (op='evidence' and rec.member<>u) or length(msg) not between 1 and 1500 or (link is not null and (length(link)>300 or link !~ '^https://(www[.])?(youtube[.]com/watch[?]v=|youtu[.]be/|medal[.]tv/)[a-zA-Z0-9_?&./=-]+$')) or (select count(*) from ps99_internal.ticket_posts where ticket=rec.case_id and author=u)>=20 then raise exception 'Invalid message or limit';end if;
insert into ps99_internal.ticket_posts(ticket,author,kind,body,video) values(rec.case_id,u,op,msg,link);
if op<>'note' then update ps99_internal.trader_reports set stage=case when op='request' then 'awaiting evidence' else 'evidence received' end,revision=revision+1 where case_id=rec.case_id;end if;
elsif op='claim' then update ps99_internal.trader_reports set assigned=u,stage='under review',revision=revision+1 where case_id=rec.case_id;
elsif op='decision' then
if not public.review_trade_report(rec.case_id,(p->>'revision')::int,a) then raise exception 'Refresh ticket';end if;
update ps99_internal.trader_reports set stage=a,assigned=null where case_id=rec.case_id;
elsif op='appeal' then
update ps99_internal.penalties set appeal=msg where id=k and member=u and appeal is null and length(msg) between 1 and 1000;
if not found then raise exception 'Appeal unavailable';end if;
elsif op in ('punish','remove','lift','deny','role','transfer') then
if op='remove' then select owner_id into strict v from ps99_internal.trade_offers where id=k and state='open';end if;
if op in ('lift','deny') then select member into strict v from ps99_internal.penalties where id=k;end if;
target:=ps99_internal.rank_of(v);
if v is null or v=u or target='owner' or (lvl<>'owner' and target='admin') or (lvl='moderator' and target<>'user') then raise insufficient_privilege;end if;
if op in ('role','transfer') then
if not exists(select from auth.identities where user_id=v and provider='discord') or ps99_internal.restricted(v) then raise exception 'Ineligible account';end if;
if op='transfer' then
if lvl<>'owner' or not exists(select from auth.identities where user_id=v and provider='discord' and provider_id=p->>'confirm') then raise insufficient_privilege;end if;
update ps99_internal.trade_reviewers set level='admin' where member=u;a:='owner';
elsif a is null or a not in ('user','moderator','admin') or (a='admin' and lvl<>'owner') then raise insufficient_privilege;end if;
if a='user' then delete from ps99_internal.trade_reviewers where member=v;update ps99_internal.trader_reports set assigned=null where assigned=v;
else insert into ps99_internal.trade_reviewers(member,level) values(v,a) on conflict(member) do update set level=excluded.level;end if;
else
if length(msg) not between 3 and 500 then raise exception 'Give a reason';end if;
perform pg_advisory_xact_lock(hashtextextended(v::text,8421));
if op in ('lift','deny') then
update ps99_internal.penalties set lifted=case when op='lift' then now() else lifted end,decision=msg where id=k and lifted is null and (op='lift' or appeal is not null and decision is null) and (lvl<>'moderator' or kind<>'permanent');
if not found then raise exception 'Unavailable';end if;
elsif op='remove' then
update ps99_internal.trade_offers set state='cancelled',closed_at=now() where id=k and state='open';a:='ad removed';
insert into ps99_internal.penalties(member,actor,kind,reason) values(v,u,a,msg);
else
if target<>'user' or a is null or a not in ('warning','24 hours','7 days','30 days','permanent') or (a='permanent' and lvl='moderator') or (lvl='moderator' and ref is null) then raise insufficient_privilege;end if;
insert into ps99_internal.penalties(member,actor,kind,reason,case_ref,ends) values(v,u,a,msg,ref,case when a='permanent' then 'infinity'::timestamptz when a<>'warning' then now()+a::interval end);
if a<>'warning' then
update ps99_internal.trade_offers set state='cancelled',closed_at=now() where owner_id=v and state='open';
update ps99_internal.trade_replies set state='withdrawn' where sender=v and state in ('pending','interested');
end if;
end if;
end if;

elsif op='configure' then
if length(msg)>180 or ((p->>'alerts')::boolean and not exists(select from vault.secrets where name='ps99_staff_webhook')) then raise exception 'Invalid settings';end if;
update ps99_internal.site_options set notice=msg,paused=coalesce((p->>'paused')::boolean,false),alerts=coalesce((p->>'alerts')::boolean,false);
elsif op='event' then
if p->>'ends' is null or coalesce(length(nm),0) not between 1 and 100 or length(msg) not between 1 and 600 or (p->>'ends')::timestamptz<=now() then raise exception 'Invalid event';end if;
insert into ps99_internal.events(title,body,ends,automatic) values(nm,msg,(p->>'ends')::timestamptz,coalesce((p->>'automatic')::boolean,false)) returning id into k;
elsif op='end' then update ps99_internal.events set active=false where id=k and (not automatic or ends>now()) and drawn is null;if not found then raise exception 'Draw closed';end if;
elsif op in ('add','edit','value') then
select id into strict src from public.data_sources where source_key='staff_values' and permission_status='approved';
if op='value' then
if p->>'demand' is null or p->>'trend' is null or p->>'amount' is null or p->>'amount' !~ '^(0|[1-9][0-9]{0,19})$' or p->>'demand' not in ('Low','Medium','High','Unknown') or p->>'trend' not in ('Rising','Stable','Falling','Unknown') or (select max(id)::text from public.community_values where variant_id=k and source_key='staff_values' and moderation_status='approved') is distinct from (p->>'entry') then raise exception 'Invalid or outdated value';end if;
insert into public.community_values(variant_id,source_id,source_key,value,effective_at,moderation_status) values(k,src,'staff_values',(p->>'amount')::numeric,now(),'pending') returning id into z;
update public.community_values set moderation_status='approved',approved_at=now(),reviewed_at=now(),approval_evidence='Staff review #'||z where id=z;
insert into ps99_internal.value_notes values(z,p->>'demand',p->>'trend');a:=p->>'amount';
else
if length(msg)>1000 or length(coalesce(p->>'rarity',''))>60 then raise exception 'Too long';end if;
if op='add' then
cat:=p->>'category';keyname:=trim(both '-' from regexp_replace(lower(nm),'[^a-z0-9]+','-','g'));
if coalesce(length(nm),0) not between 1 and 90 or keyname='' or not exists(select from public.items where game_category=cat) or exists(select from public.items where lower(display_name)=lower(nm) and game_category=cat) then raise exception 'Invalid or duplicate item';end if;
insert into public.items(canonical_key,slug,display_name,game_category,source_id,is_active,tradeable) values('staff:'||cat||':'||keyname,'staff-'||lower(cat)||'-'||keyname,nm,cat,src,true,true) returning id into z;
insert into public.item_variants(item_id,variant_key,pet_type,shiny,source_id,is_active)
select z,case when shiny then typ||'-shiny' else typ end,typ,shiny,src,true from unnest(array['normal','golden','rainbow']) typ cross join unnest(array[true,false]) shiny where cat='Pets'
union all select z,'base',null,false,src,true where cat<>'Pets';
k:=z;
else select item_id into strict z from public.item_variants where id=k;end if;
update public.items set rarity=nullif(btrim(p->>'rarity'),''),description=nullif(msg,''),is_published=(p->>'published')::boolean,published_at=case when (p->>'published')::boolean then coalesce(published_at,now()) end where id=z;
update public.item_variants set is_published=(p->>'published')::boolean,published_at=case when (p->>'published')::boolean then coalesce(published_at,now()) end where item_id=z and source_id=src;
end if;
else raise insufficient_privilege;end if;
insert into ps99_internal.staff_log(actor,action,subject,detail) values(u,op,coalesce(v::text,k::text,'site'),concat_ws(' ',a,case when op in ('punish','remove','lift','deny') then msg end,case when ref is not null then 'ticket #'||ref end));
return 'true'::jsonb;
end if;
return coalesce(res,'[]');
end$function$
;
select cron.schedule('ps99-dev-values','26 */4 * * *','select ps99_internal.reprice()');
