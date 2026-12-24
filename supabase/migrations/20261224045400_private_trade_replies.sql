-- Replies follow the parent ad's lifetime and cleanup. No free text or prices are recorded.
create table ps99_internal.trade_replies (
 id bigint generated always as identity primary key,
 ad bigint not null references ps99_internal.trade_offers on delete cascade,
 sender uuid not null references auth.users on delete cascade,
 proposal text not null,
 sent timestamptz not null default now(),
 state text not null default 'pending' check(state in ('pending','interested','declined','withdrawn')),
 unique(ad,sender)
);
alter table ps99_internal.trade_replies enable row level security;
revoke all on ps99_internal.trade_replies from public,anon,authenticated,service_role;
create index replies_sender_time on ps99_internal.trade_replies(sender,sent);

create function public.reply_to_trade(p_ad bigint,p_proposal text) returns bigint
language plpgsql security definer set search_path='' as $$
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
 perform from ps99_internal.trade_offers t where t.id=p_ad and t.owner_id<>u and t.state='open' and t.created_at>now()-interval '24 hours' for update;
 if not found then raise exception 'Ad unavailable'; end if;
 if (select count(*) from ps99_internal.trade_replies where sender=u and sent>now()-interval '24 hours')>=20
 or (select count(*) from ps99_internal.trade_replies where ad=p_ad)>=40 then raise exception 'Reply limit';end if;
 insert into ps99_internal.trade_replies(ad,sender,proposal) values(p_ad,u,p_proposal) returning id into result;
 return result;
end $$;

create function public.trade_inbox(p_before bigint default null)
returns table(listing_id bigint,ad_id bigint,offer text,expires_at timestamptz,mine boolean,discord_id text,reply_status text)
language sql stable security definer set search_path='' as $$
 select r.id,t.id,r.proposal,t.created_at+interval '24 hours',r.sender=auth.uid(),a.provider_id,r.state
 from ps99_internal.trade_replies r join ps99_internal.trade_offers t on t.id=r.ad
 join auth.identities a on a.user_id=case when r.sender=auth.uid() then t.owner_id else r.sender end and a.provider='discord'
 where auth.uid() in (r.sender,t.owner_id) and exists(select from auth.identities where user_id=auth.uid() and provider='discord')
 and t.state='open' and t.created_at>now()-interval '24 hours' and (p_before is null or r.id<p_before)
 order by r.id desc limit 9
$$;

create function public.respond_trade_reply(p_reply bigint,p_action text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 update ps99_internal.trade_replies r set state=p_action from ps99_internal.trade_offers t
 where r.id=p_reply and r.ad=t.id and t.state='open' and t.created_at>now()-interval '24 hours'
 and exists(select from auth.identities where user_id=auth.uid() and provider='discord')
 and ((auth.uid()=t.owner_id and r.state='pending' and p_action in ('interested','declined'))
 or (auth.uid()=r.sender and r.state in ('pending','interested') and p_action='withdrawn'));
 return found;
end $$;
revoke all on function public.reply_to_trade(bigint,text),public.trade_inbox(bigint),public.respond_trade_reply(bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.reply_to_trade(bigint,text),public.trade_inbox(bigint),public.respond_trade_reply(bigint,text) to authenticated;
