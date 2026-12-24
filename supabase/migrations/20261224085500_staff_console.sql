alter table ps99_internal.trade_reviewers add column level text not null default 'moderator' check(level in ('moderator','admin','owner'));
create unique index single_owner on ps99_internal.trade_reviewers(level) where level='owner';
do $$begin
lock table ps99_internal.trade_reviewers in exclusive mode;
if (select count(*) from ps99_internal.trade_reviewers)<>1 then raise exception 'Expected one existing verified reviewer';end if;
update ps99_internal.trade_reviewers set level='owner' where member in (select user_id from auth.identities where provider='discord');
if not found then raise exception 'Owner not verified';end if;end$$;
create table ps99_internal.presence(member uuid primary key references auth.users on delete cascade,seen timestamptz default now());
create table ps99_internal.staff_log(id bigint generated always as identity primary key,actor uuid,action text,subject text,detail text,created timestamptz default now());
create table ps99_internal.penalties(id bigint generated always as identity primary key,member uuid references auth.users on delete cascade,actor uuid,kind text,reason text,case_ref bigint,created timestamptz default now(),ends timestamptz,lifted timestamptz,appeal text,decision text);
create index penalties_member on ps99_internal.penalties(member);
alter table ps99_internal.trader_reports add column assigned uuid references auth.users on delete set null,add column stage text default 'submitted',add column dispatched boolean default true;
alter table ps99_internal.trader_reports alter column dispatched set default false;
create table ps99_internal.ticket_posts(id bigint generated always as identity primary key,ticket bigint references ps99_internal.trader_reports(case_id) on delete cascade,author uuid,kind text,body text,video text,created timestamptz default now());
create index ticket_thread on ps99_internal.ticket_posts(ticket);
create table ps99_internal.site_options(id boolean primary key default true check(id),notice text default '',paused boolean default false,alerts boolean default false);
insert into ps99_internal.site_options default values;
create table ps99_internal.events(id bigint generated always as identity primary key,title text,body text,ends timestamptz,active boolean default true);
create table ps99_internal.value_notes(entry bigint primary key references public.community_values,demand text,trend text);
alter table ps99_internal.presence enable row level security;
revoke all on ps99_internal.presence from public,anon,authenticated,service_role;
alter table ps99_internal.staff_log enable row level security;
revoke all on ps99_internal.staff_log from public,anon,authenticated,service_role;
alter table ps99_internal.penalties enable row level security;
revoke all on ps99_internal.penalties from public,anon,authenticated,service_role;
alter table ps99_internal.ticket_posts enable row level security;
revoke all on ps99_internal.ticket_posts from public,anon,authenticated,service_role;
alter table ps99_internal.site_options enable row level security;
revoke all on ps99_internal.site_options from public,anon,authenticated,service_role;
alter table ps99_internal.events enable row level security;
revoke all on ps99_internal.events from public,anon,authenticated,service_role;
alter table ps99_internal.value_notes enable row level security;
revoke all on ps99_internal.value_notes from public,anon,authenticated,service_role;
create function ps99_internal.rank_of(x uuid) returns text language sql stable set search_path='' as $$
select coalesce((select level from ps99_internal.trade_reviewers where member=x),'user')$$;
create function ps99_internal.restricted(x uuid) returns boolean language sql stable set search_path='' as $$
select exists(select from ps99_internal.penalties where member=x and lifted is null and ends>now())$$;
create function public.site_status() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=ps99_internal.trader();
begin
if u is not null then
 insert into ps99_internal.presence(member) values(u) on conflict(member) do update set seen=now() where ps99_internal.presence.seen<now()-interval '60 seconds';
end if;
return (select jsonb_build_object('role',ps99_internal.rank_of(u),'signed',u is not null,'paused',paused,'notice',notice,'banned',ps99_internal.restricted(u),
'events',coalesce((select jsonb_agg(x) from (select title,body,ends from ps99_internal.events where active and ends>now() order by ends limit 20)x),'[]')) from ps99_internal.site_options);
end$$;
CREATE OR REPLACE FUNCTION public.post_trade(p_offer text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); s text; part text; pieces text[]; ids bigint[]:='{}'; v bigint; result bigint;
begin
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,8421));
 if ps99_internal.restricted(auth.uid()) or (select paused from ps99_internal.site_options) then raise exception 'Trading restricted';end if;
 if u is null or not exists(select from auth.identities where user_id=u and provider='discord' and provider_id ~ '^[0-9]{15,21}$')
 then raise exception 'Discord required';end if;
 if p_offer is null or length(p_offer)>600 or array_length(string_to_array(p_offer,'~'),1) is distinct from 2 then raise exception 'Bad offer';end if;
 foreach s in array string_to_array(p_offer,'~') loop
  if s='0' or s !~ '^(0|[1-9][0-9]{0,19})(,[1-9][0-9]{0,14}[.][1-9][0-9]{0,6}){0,8}$' then raise exception 'Bad side'; end if;
  pieces:=string_to_array(s,',');
  foreach part in array pieces[2:] loop
   v:=split_part(part,'.',1)::bigint;
   if v=any(ids) or split_part(part,'.',2)::int>1000000 or ps99_internal.listable_pet(v) is null then raise exception 'Bad item';end if;
   ids:=array_append(ids,v);
  end loop;
 end loop;
 if cardinality(ids)=0 then raise exception 'Item required';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,8123));
 if (select count(*) from ps99_internal.trade_offers where owner_id=u and created_at>now()-interval '24 hours')>=10
 or (select count(*) from ps99_internal.trade_offers where owner_id=u and created_at>now()-interval '24 hours' and state='open')>=3
 or exists(select from ps99_internal.trade_offers where owner_id=u and created_at>now()-interval '24 hours' and ((offer=p_offer and state='open') or created_at>now()-interval '1 minute'))
 then raise exception 'Duplicate or posting limit'; end if;
 insert into ps99_internal.trade_offers(owner_id,offer,ids) values(u,p_offer,ids) returning id into result;
 return result;
end $function$
;
CREATE OR REPLACE FUNCTION public.post_trade_ad(p_offer text, p_alias text, p_description text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); s text; part text; pieces text[]; ids bigint[]:='{}'; v bigint; result bigint;
begin
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,8421));
 if ps99_internal.restricted(auth.uid()) or (select paused from ps99_internal.site_options) then raise exception 'Trading restricted';end if;
 if u is null or not exists(select from auth.identities where user_id=u and provider='discord' and provider_id ~ '^[0-9]{15,21}$')
 then raise exception 'Discord required';end if;
 if p_offer is null or length(p_offer)>600 or array_length(string_to_array(p_offer,'~'),1) is distinct from 2 then raise exception 'Bad offer';end if;
 if p_alias is null or p_alias !~ '^[A-Za-z0-9_]{2,24}$' or lower(p_alias) in ('admin','staff','moderator','support','discord','ps99values')
    or p_description is null or length(p_description)>160 or p_description ~ '[[:cntrl:]@<>/:]' or p_description ~* '[a-z0-9][.][a-z]' then raise exception 'Invalid ad details'; end if;
 if split_part(p_offer,'~',1)='0' then raise exception 'Empty offer'; end if;
 foreach s in array string_to_array(p_offer,'~') loop
  if s !~ '^(0|[1-9][0-9]{0,19})(,[1-9][0-9]{0,14}[.][1-9][0-9]{0,6}){0,8}$' then raise exception 'Bad side'; end if;
  pieces:=string_to_array(s,',');
  foreach part in array pieces[2:] loop
   v:=split_part(part,'.',1)::bigint;
   if v=any(ids) or split_part(part,'.',2)::int>1000000 or ps99_internal.listable_pet(v) is null then raise exception 'Bad item';end if;
   ids:=array_append(ids,v);
  end loop;
 end loop;
 if cardinality(ids)=0 and split_part(p_offer,'~',2)<>'0' then raise exception 'Item required';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,8123));
 if (select count(*) from ps99_internal.trade_offers where owner_id=u and created_at>now()-interval '24 hours')>=10
 or (select count(*) from ps99_internal.trade_offers where owner_id=u and created_at>now()-interval '24 hours' and state='open')>=3
 or exists(select from ps99_internal.trade_offers where owner_id=u and created_at>now()-interval '24 hours' and ((offer=p_offer and state='open') or created_at>now()-interval '1 minute'))
 then raise exception 'Duplicate or posting limit'; end if;
 insert into ps99_internal.trade_offers(owner_id,offer,ids,alias,description) values(u,p_offer,ids,p_alias,btrim(p_description)) returning id into result;
 return result;
end $function$
;
CREATE OR REPLACE FUNCTION public.reply_to_trade(p_ad bigint, p_proposal text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); s text; part text; pieces text[]; ids bigint[]:='{}'; v bigint; result bigint;
begin
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,8421));
 if ps99_internal.restricted(auth.uid()) or (select paused from ps99_internal.site_options) then raise exception 'Trading restricted';end if;
 if not exists(select from auth.identities where user_id=u and provider='discord' and provider_id ~ '^[0-9]{15,21}$') then raise exception 'Discord required';end if;
 if p_proposal is null or length(p_proposal)>600 or array_length(string_to_array(p_proposal,'~'),1) is distinct from 2 then raise exception 'Bad offer';end if;
 foreach s in array string_to_array(p_proposal,'~') loop
  if s='0' or s !~ '^(0|[1-9][0-9]{0,19})(,[1-9][0-9]{0,14}[.][1-9][0-9]{0,6}){0,8}$' then raise exception 'Bad side'; end if;
  pieces:=string_to_array(s,',');
  foreach part in array pieces[2:] loop
   v:=split_part(part,'.',1)::bigint;
   if v=any(ids) or split_part(part,'.',2)::int>1000000 or ps99_internal.listable_pet(v) is null then raise exception 'Bad item';end if;
   ids:=array_append(ids,v);
  end loop;
 end loop;
 if cardinality(ids)=0 then raise exception 'Item required';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,8124));
 perform from ps99_internal.trade_offers t where t.id=p_ad and t.owner_id<>u and t.state='open' and not ps99_internal.restricted(t.owner_id) and not ps99_internal.blocked(u,t.owner_id) and t.created_at>now()-interval '24 hours' for update;
 if not found then raise exception 'Ad unavailable'; end if;
 if (select count(*) from ps99_internal.trade_replies where sender=u and sent>now()-interval '24 hours')>=20
 or (select count(*) from ps99_internal.trade_replies where ad=p_ad)>=40 then raise exception 'Reply limit';end if;
 insert into ps99_internal.trade_replies(ad,sender,proposal) values(p_ad,u,p_proposal) returning id into result;
 return result;
end $function$
;
CREATE OR REPLACE FUNCTION public.respond_trade_reply(p_reply bigint, p_action text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,8421));
 if ps99_internal.restricted(auth.uid()) or (select paused from ps99_internal.site_options) then raise exception 'Trading restricted';end if;
 update ps99_internal.trade_replies r set state=p_action from ps99_internal.trade_offers t
 where r.id=p_reply and r.ad=t.id and t.state='open' and not ps99_internal.restricted(t.owner_id) and not ps99_internal.blocked(r.sender,t.owner_id) and t.created_at>now()-interval '24 hours'
 and exists(select from auth.identities where user_id=auth.uid() and provider='discord')
 and ((auth.uid()=t.owner_id and r.state='pending' and p_action in ('interested','declined'))
 or (auth.uid()=r.sender and r.state in ('pending','interested') and p_action='withdrawn'));
 return found;
end $function$
;
CREATE OR REPLACE FUNCTION public.trade_inbox(p_before bigint DEFAULT NULL::bigint)
 RETURNS TABLE(listing_id bigint, ad_id bigint, offer text, expires_at timestamp with time zone, mine boolean, discord_id text, reply_status text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select r.id,t.id,r.proposal,t.created_at+interval '24 hours',r.sender=auth.uid(),a.provider_id,r.state
 from ps99_internal.trade_replies r join ps99_internal.trade_offers t on t.id=r.ad
 join auth.identities a on a.user_id=case when r.sender=auth.uid() then t.owner_id else r.sender end and a.provider='discord'
 where auth.uid() in (r.sender,t.owner_id) and exists(select from auth.identities where user_id=auth.uid() and provider='discord')
 and t.state='open' and not ps99_internal.restricted(r.sender) and not ps99_internal.restricted(t.owner_id) and not ps99_internal.blocked(r.sender,t.owner_id) and t.created_at>now()-interval '24 hours' and (p_before is null or r.id<p_before)
 order by r.id desc limit 9
$function$
;
CREATE OR REPLACE FUNCTION public.unread_trade_replies()
 RETURNS TABLE(reply_id bigint, reply_state text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select r.id,r.state
 from ps99_internal.trade_replies r join ps99_internal.trade_offers t on t.id=r.ad
 where t.state='open' and not ps99_internal.restricted(r.sender) and not ps99_internal.restricted(t.owner_id) and not ps99_internal.blocked(r.sender,t.owner_id) and t.created_at>now()-interval '24 hours'
 and r.seen_state is distinct from r.state
 and ((t.owner_id=auth.uid() and r.state in ('pending','withdrawn'))
   or (r.sender=auth.uid() and r.state in ('interested','declined')))
 and exists(select from auth.identities where user_id=auth.uid() and provider='discord')
 and exists(select from auth.identities where user_id=case when r.sender=auth.uid() then t.owner_id else r.sender end and provider='discord')
 order by r.id desc limit 420
$function$
;
CREATE OR REPLACE FUNCTION public.browse_trade_ads(p_side text DEFAULT 'all'::text, p_id bigint DEFAULT NULL::bigint, p_term text DEFAULT ''::text, p_mine boolean DEFAULT false, p_before bigint DEFAULT NULL::bigint)
 RETURNS TABLE(listing_id bigint, offer text, expires_at timestamp with time zone, mine boolean, discord_id text, alias text, description text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select t.id,t.offer,t.created_at+interval '24 hours',coalesce(t.owner_id=auth.uid(),false),
 case when not ps99_internal.restricted(auth.uid()) and exists(select from auth.identities where user_id=auth.uid() and provider='discord') then a.provider_id end,t.alias,t.description
 from ps99_internal.trade_offers t join auth.identities a on a.user_id=t.owner_id and a.provider='discord'
 where t.created_at>now()-interval '24 hours' and t.state='open' and not ps99_internal.blocked(auth.uid(),t.owner_id) and (not p_mine or t.owner_id=auth.uid())
 and (p_before is null or t.id<p_before) and length(p_term)<=80
 and not exists(select from unnest(t.ids) v where ps99_internal.listable_pet(v) is null)
 and (p_id is null or p_id=t.id) and p_side in ('all','offering','requesting')
 and (p_term='' or exists(
    select from (values ('offering',split_part(t.offer,'~',1)),('requesting',split_part(t.offer,'~',2))) sides(label,part)
    where (p_side='all' or sides.label=p_side) and (
      (lower(p_term) in ('gem','gems','diamond','diamonds') and split_part(part,',',1)<>'0')
      or (part='0' and lower(p_term) in ('offers','open offers'))
      or exists(select from unnest((string_to_array(part,','))[2:]) line
        join public.item_variants iv on iv.id=split_part(line,'.',1)::bigint
        where strpos(lower(replace(iv.variant_key,'-',' ')||' '||ps99_internal.listable_pet(iv.id)),lower(p_term))>0)
    )
 ))
 order by t.id desc limit 9
$function$
;
CREATE OR REPLACE FUNCTION public.browse_trades(p_term text DEFAULT ''::text, p_mine boolean DEFAULT false, p_before bigint DEFAULT NULL::bigint)
 RETURNS TABLE(listing_id bigint, offer text, expires_at timestamp with time zone, mine boolean, discord_id text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select t.id,t.offer,t.created_at+interval '24 hours',coalesce(t.owner_id=auth.uid(),false),
 case when not ps99_internal.restricted(auth.uid()) and exists(select from auth.identities where user_id=auth.uid() and provider='discord') then a.provider_id end
 from ps99_internal.trade_offers t join auth.identities a on a.user_id=t.owner_id and a.provider='discord'
 where t.created_at>now()-interval '24 hours' and t.state='open' and not ps99_internal.blocked(auth.uid(),t.owner_id) and (not p_mine or t.owner_id=auth.uid())
 and (p_before is null or t.id<p_before) and length(p_term)<=80
 and not exists(select from unnest(t.ids) v where ps99_internal.listable_pet(v) is null)
 and (p_term='' or exists(select from unnest(t.ids) v where strpos(lower(ps99_internal.listable_pet(v)),lower(p_term))>0))
 order by t.id desc limit 9
$function$
;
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
 elsif not ps99_internal.restricted(u) and not ps99_internal.restricted(v) and p_action in ('positive','negative') and p_inbox then
 perform from ps99_internal.trade_replies where id=p_item and state='interested' for update;
 if not found then return false;end if;
 insert into ps99_internal.trader_feedback(member,peer,positive) values(u,v,p_action='positive') on conflict do nothing;
 elsif p_action in ('spam','scam','abuse','impersonation') then
 if (select count(*) from ps99_internal.trader_reports where member=u and created>now()-interval '24 hours')>=20 then return false;end if;
 insert into ps99_internal.trader_reports(member,peer,inbox,item,reason) values(u,v,p_inbox,p_item,p_action) on conflict do nothing;
 else return false;end if;
 return found;
end $function$
;
insert into public.data_sources(source_key,display_name,base_url,permission_status,commercial_use_status,attribution_required,allowed_capabilities,reviewed_at,permission_notes)
values('staff_values','PS99 Values community','https://development.ps99-values-4xz.pages.dev','approved','not_allowed',false,array['metadata','community_values'],now(),'First-party staff estimates and manually entered item metadata only. No third-party imports.');
create function public.community_board(p_query text default '',p_page integer default 0) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(x),'[]') from (select i.display_name as name,v.variant_key as variant,c.value::text as amount,n.demand,n.trend,c.effective_at as updated,
 (select h.value::text from public.community_values h where h.variant_id=v.id and h.source_key='staff_values' and h.moderation_status='approved' and h.id<c.id order by h.id desc limit 1) previous
 from public.items i join public.item_variants v on i.id=v.item_id join lateral (select * from public.community_values where variant_id=v.id and source_key='staff_values' and moderation_status='approved' order by id desc limit 1)c on true
 join ps99_internal.value_notes n on n.entry=c.id where i.is_active and i.is_published and v.is_published and v.is_active and strpos(lower(i.display_name),lower(left(p_query,80)))>0
 order by c.id desc limit 21 offset least(10000,greatest(0,p_page))*20)x$$;

create function public.staff_console(op text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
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
elsif op='events' then select jsonb_agg(x) into res from (select * from ps99_internal.events order by id desc limit 21 offset skip)x;
elsif op='catalogue' then
select jsonb_agg(x) into res from (select v.id::text id,i.display_name name,i.rarity,i.description,i.game_category category,v.variant_key variant,i.is_published published,c.value::text amount,c.id::text entry,n.demand,n.trend from public.items i join public.item_variants v on v.item_id=i.id left join lateral(select * from public.community_values where variant_id=v.id and source_key='staff_values' and moderation_status='approved' order by id desc limit 1)c on true left join ps99_internal.value_notes n on n.entry=c.id where strpos(lower(i.display_name||' '||v.variant_key),q)>0 order by i.id desc,v.id limit 21 offset skip)x;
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
insert into ps99_internal.events(title,body,ends) values(nm,msg,(p->>'ends')::timestamptz) returning id into k;
elsif op='end' then update ps99_internal.events set active=false where id=k;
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
end$$;
revoke all on function ps99_internal.rank_of(uuid),ps99_internal.restricted(uuid),public.site_status(),public.staff_console(text,jsonb),public.community_board(text,int),public.review_trade_report(bigint,int,text),public.trade_report_queue(text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.site_status(),public.community_board(text,int) to anon,authenticated;
grant execute on function public.staff_console(text,jsonb) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('ticket-proof','ticket-proof',false,2097152,array['image/jpeg','image/png','image/webp']);
create function public.ticket_file_allowed(path text,writing boolean) returns boolean language sql stable security definer set search_path='' as $$
select exists(select from ps99_internal.trader_reports t where t.case_id::text=split_part(path,'/',1) and path ~ '^[0-9]+/[1-3]$' and
((t.member=ps99_internal.trader() and (not writing or t.outcome='open')) or (not writing and public.can_review_trades() and t.peer<>auth.uid())))
$$;
revoke all on function public.ticket_file_allowed(text,boolean) from public,anon,service_role;
grant execute on function public.ticket_file_allowed(text,boolean) to authenticated;
create policy ticket_upload on storage.objects for insert to authenticated with check(bucket_id='ticket-proof' and public.ticket_file_allowed(name,true));
create policy ticket_read on storage.objects for select to authenticated using(bucket_id='ticket-proof' and public.ticket_file_allowed(name,false));

create function ps99_internal.notify_staff() returns void language plpgsql security definer set search_path='' as $$
declare hook text; ids bigint[]; result int;
begin
if not exists(select from ps99_internal.site_options where alerts) then return;end if;
select decrypted_secret into hook from vault.decrypted_secrets where name='ps99_staff_webhook';
if hook is null or hook !~ '^https://discord[.]com/api/webhooks/[0-9]{15,22}/[a-zA-Z0-9_-]{40,160}$' then return;end if;
select array_agg(case_id) into ids from (select case_id from ps99_internal.trader_reports where not dispatched and outcome='open' and created>now()-interval '1 day' order by case_id limit 20 for update skip locked)x;
if ids is null then return;end if;
select status into result from extensions.http_post(hook,jsonb_build_object('content','New PS99 tickets #'||array_to_string(ids,', #')||' • https://development.ps99-values-4xz.pages.dev/admin/','allowed_mentions',jsonb_build_object('parse','[]'::jsonb))::text,'application/json');
if result between 200 and 299 then update ps99_internal.trader_reports set dispatched=true where case_id=any(ids);end if;
exception when others then return;
end$$;
revoke all on function ps99_internal.notify_staff() from public,anon,authenticated,service_role;
select cron.schedule('ps99-dev-ticket-alerts','*/5 * * * *','select ps99_internal.notify_staff()');
