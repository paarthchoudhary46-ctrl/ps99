-- Private marketplace preferences and moderation. No changes to market data.
create table ps99_internal.trader_preferences(
 member uuid primary key references auth.users on delete cascade,
 show_name boolean not null, show_avatar boolean not null);
create table ps99_internal.trader_blocks(
 member uuid references auth.users on delete cascade, peer uuid references auth.users on delete cascade,
 token uuid not null unique default gen_random_uuid(), created timestamptz not null default now(),
 primary key(member,peer), check(member<>peer));
create table ps99_internal.trader_feedback(
 member uuid references auth.users on delete cascade, peer uuid references auth.users on delete cascade,
 positive boolean not null, created timestamptz not null default now(),
 primary key(member,peer), check(member<>peer));
create index trader_feedback_by_peer on ps99_internal.trader_feedback(peer);
create table ps99_internal.trader_reports(
 member uuid references auth.users on delete cascade, peer uuid references auth.users on delete cascade,
 inbox boolean not null, item bigint not null, reason text not null check(reason in ('spam','scam','abuse','impersonation')),
 created timestamptz not null default now(), primary key(member,inbox,item), check(member<>peer));
alter table ps99_internal.trader_preferences enable row level security;
revoke all on ps99_internal.trader_preferences from public,anon,authenticated,service_role;
alter table ps99_internal.trader_blocks enable row level security;
revoke all on ps99_internal.trader_blocks from public,anon,authenticated,service_role;
alter table ps99_internal.trader_feedback enable row level security;
revoke all on ps99_internal.trader_feedback from public,anon,authenticated,service_role;
alter table ps99_internal.trader_reports enable row level security;
revoke all on ps99_internal.trader_reports from public,anon,authenticated,service_role;

create function ps99_internal.blocked(x uuid,y uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from ps99_internal.trader_blocks where (member=x and peer=y) or (member=y and peer=x))
$$;

-- Filter before pagination. Keep existing signatures and grants.
CREATE OR REPLACE FUNCTION public.browse_trade_ads(p_side text DEFAULT 'all'::text, p_id bigint DEFAULT NULL::bigint, p_term text DEFAULT ''::text, p_mine boolean DEFAULT false, p_before bigint DEFAULT NULL::bigint)
 RETURNS TABLE(listing_id bigint, offer text, expires_at timestamp with time zone, mine boolean, discord_id text, alias text, description text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select t.id,t.offer,t.created_at+interval '24 hours',coalesce(t.owner_id=auth.uid(),false),
 case when exists(select from auth.identities where user_id=auth.uid() and provider='discord') then a.provider_id end,t.alias,t.description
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
 case when exists(select from auth.identities where user_id=auth.uid() and provider='discord') then a.provider_id end
 from ps99_internal.trade_offers t join auth.identities a on a.user_id=t.owner_id and a.provider='discord'
 where t.created_at>now()-interval '24 hours' and t.state='open' and not ps99_internal.blocked(auth.uid(),t.owner_id) and (not p_mine or t.owner_id=auth.uid())
 and (p_before is null or t.id<p_before) and length(p_term)<=80
 and not exists(select from unnest(t.ids) v where ps99_internal.listable_pet(v) is null)
 and (p_term='' or exists(select from unnest(t.ids) v where strpos(lower(ps99_internal.listable_pet(v)),lower(p_term))>0))
 order by t.id desc limit 9
$function$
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
 and t.state='open' and not ps99_internal.blocked(r.sender,t.owner_id) and t.created_at>now()-interval '24 hours' and (p_before is null or r.id<p_before)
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
 where t.state='open' and not ps99_internal.blocked(r.sender,t.owner_id) and t.created_at>now()-interval '24 hours'
 and r.seen_state is distinct from r.state
 and ((t.owner_id=auth.uid() and r.state in ('pending','withdrawn'))
   or (r.sender=auth.uid() and r.state in ('interested','declined')))
 and exists(select from auth.identities where user_id=auth.uid() and provider='discord')
 and exists(select from auth.identities where user_id=case when r.sender=auth.uid() then t.owner_id else r.sender end and provider='discord')
 order by r.id desc limit 420
$function$
;
CREATE OR REPLACE FUNCTION public.read_trade_reply(p_reply bigint, p_state text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 update ps99_internal.trade_replies r set seen_state=p_state
 from ps99_internal.trade_offers t
 where r.id=p_reply and r.state=p_state and r.ad=t.id
 and r.seen_state is distinct from r.state
 and t.state='open' and not ps99_internal.blocked(r.sender,t.owner_id) and t.created_at>now()-interval '24 hours'
 and ((t.owner_id=auth.uid() and r.state in ('pending','withdrawn'))
   or (r.sender=auth.uid() and r.state in ('interested','declined')))
 and exists(select from auth.identities where user_id=auth.uid() and provider='discord')
 and exists(select from auth.identities where user_id=case when r.sender=auth.uid() then t.owner_id else r.sender end and provider='discord');
 return found;
end $function$
;
CREATE OR REPLACE FUNCTION public.respond_trade_reply(p_reply bigint, p_action text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 update ps99_internal.trade_replies r set state=p_action from ps99_internal.trade_offers t
 where r.id=p_reply and r.ad=t.id and t.state='open' and not ps99_internal.blocked(r.sender,t.owner_id) and t.created_at>now()-interval '24 hours'
 and exists(select from auth.identities where user_id=auth.uid() and provider='discord')
 and ((auth.uid()=t.owner_id and r.state='pending' and p_action in ('interested','declined'))
 or (auth.uid()=r.sender and r.state in ('pending','interested') and p_action='withdrawn'));
 return found;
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
 perform from ps99_internal.trade_offers t where t.id=p_ad and t.owner_id<>u and t.state='open' and not ps99_internal.blocked(u,t.owner_id) and t.created_at>now()-interval '24 hours' for update;
 if not found then raise exception 'Ad unavailable'; end if;
 if (select count(*) from ps99_internal.trade_replies where sender=u and sent>now()-interval '24 hours')>=20
 or (select count(*) from ps99_internal.trade_replies where ad=p_ad)>=40 then raise exception 'Reply limit';end if;
 insert into ps99_internal.trade_replies(ad,sender,proposal) values(p_ad,u,p_proposal) returning id into result;
 return result;
end $function$
;

create function ps99_internal.trader() returns uuid language sql stable set search_path='' as $$
 select user_id from auth.identities where user_id=auth.uid() and provider='discord' and provider_id ~ '^[0-9]{15,21}$' limit 1
$$;
create function ps99_internal.display_card(who uuid,with_name boolean,with_avatar boolean)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object(
 'name',case when with_name and n !~ '[[:cntrl:]@]' then left(n,48) end,
 'avatar',case when with_avatar and url ~ ('^https://cdn[.]discordapp[.]com/avatars/'||provider_id||'/(a_)?[a-fA-F0-9]{32}[.](png|jpg|webp|gif)$') then url end)
 from (select provider_id,coalesce(nullif(trim(identity_data->>'name'),''),nullif(trim(identity_data->>'full_name'),'')) n,
 split_part(coalesce(identity_data->>'avatar_url',identity_data->>'picture'), '?',1) url
 from auth.identities where user_id=who and provider='discord' and provider_id ~ '^[0-9]{15,21}$' limit 1) i
$$;
create function public.trader_settings(p_name boolean default null,p_avatar boolean default null,p_unblock uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=ps99_internal.trader();
begin
 if u is null then raise exception 'Discord required';end if;
 if p_name is not null and p_avatar is not null then
 insert into ps99_internal.trader_preferences values(u,p_name,p_avatar)
 on conflict(member) do update set show_name=p_name,show_avatar=p_avatar;
 end if;
 if p_unblock is not null then delete from ps99_internal.trader_blocks where member=u and token=p_unblock; end if;
 return ps99_internal.display_card(u,true,true)||jsonb_build_object(
 'showName',coalesce((select show_name from ps99_internal.trader_preferences where member=u),false),
 'showAvatar',coalesce((select show_avatar from ps99_internal.trader_preferences where member=u),false),
 'blocks',coalesce((select jsonb_agg(jsonb_build_object('token',token,'label','Trader_'||left(peer::text,8),'date',created) order by created desc)
 from ps99_internal.trader_blocks where member=u),'[]'::jsonb));
end $$;

create function ps99_internal.trade_peer(u uuid,k bigint,inbox boolean) returns uuid
language sql stable set search_path='' as $$
 select case when inbox then case when r.sender=u then t.owner_id else r.sender end else t.owner_id end
 from ps99_internal.trade_offers t left join ps99_internal.trade_replies r on inbox and r.ad=t.id and r.id=k
 where u is not null and t.state='open' and t.created_at>now()-interval '24 hours'
 and ((inbox and r.id=k and u in (r.sender,t.owner_id)) or (not inbox and t.id=k))
 and not ps99_internal.blocked(u,case when inbox and t.owner_id=u then r.sender else t.owner_id end)
$$;
create function public.trader_cards(p_ids bigint[],p_inbox boolean) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=ps99_internal.trader(); k bigint; v uuid; result jsonb:='{}'; info jsonb;
begin
 if u is null or cardinality(p_ids)>8 or p_ids is null then return result;end if;
 foreach k in array p_ids loop
 v:=ps99_internal.trade_peer(u,k,p_inbox);
 if v is null then continue;end if;
 select ps99_internal.display_card(v,p.show_name,p.show_avatar) into info from ps99_internal.trader_preferences p where member=v;
 result:=result||jsonb_build_object(k,coalesce(info,'{}')||jsonb_build_object(
 'positive',(select count(*) from ps99_internal.trader_feedback where peer=v and positive),
 'negative',(select count(*) from ps99_internal.trader_feedback where peer=v and not positive),
 'rating',(select positive from ps99_internal.trader_feedback where member=u and peer=v),
 'reported',exists(select from ps99_internal.trader_reports where member=u and inbox=p_inbox and item=k)));
 end loop;
 return result;
end $$;

create function public.trader_action(p_item bigint,p_inbox boolean,p_action text)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=ps99_internal.trader(); v uuid;
begin
 if u is null or p_inbox is null then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,8429));
 v:=ps99_internal.trade_peer(u,p_item,p_inbox);
 if v is null or v=u then return false;end if;
 if p_action='block' then
 if (select count(*) from ps99_internal.trader_blocks where member=u)>=500 then return false;end if;
 insert into ps99_internal.trader_blocks(member,peer) values(u,v) on conflict do nothing;
 elsif p_action in ('positive','negative') and p_inbox then
 perform from ps99_internal.trade_replies where id=p_item and state='interested' for update;
 if not found then return false;end if;
 insert into ps99_internal.trader_feedback(member,peer,positive) values(u,v,p_action='positive') on conflict do nothing;
 elsif p_action in ('spam','scam','abuse','impersonation') then
 if (select count(*) from ps99_internal.trader_reports where member=u and created>now()-interval '24 hours')>=20 then return false;end if;
 insert into ps99_internal.trader_reports(member,peer,inbox,item,reason) values(u,v,p_inbox,p_item,p_action) on conflict do nothing;
 else return false;end if;
 return found;
end $$;
revoke all on function ps99_internal.trader(),ps99_internal.display_card(uuid,boolean,boolean),ps99_internal.trade_peer(uuid,bigint,boolean),ps99_internal.blocked(uuid,uuid) from public,anon,authenticated,service_role;
revoke all on function public.trader_cards(bigint[],boolean),public.trader_settings(boolean,boolean,uuid),public.trader_action(bigint,boolean,text) from public,anon,authenticated,service_role;
grant execute on function public.trader_cards(bigint[],boolean),public.trader_settings(boolean,boolean,uuid),public.trader_action(bigint,boolean,text) to authenticated;
