-- Each state has one recipient. Matching the displayed state prevents a stale
-- tab from acknowledging a later withdrawal. Markers expire with the reply.
alter table ps99_internal.trade_replies add column seen_state text;

create function public.unread_trade_replies()
returns table(reply_id bigint, reply_state text)
language sql stable security definer set search_path='' as $$
 select r.id,r.state
 from ps99_internal.trade_replies r join ps99_internal.trade_offers t on t.id=r.ad
 where t.state='open' and t.created_at>now()-interval '24 hours'
 and r.seen_state is distinct from r.state
 and ((t.owner_id=auth.uid() and r.state in ('pending','withdrawn'))
   or (r.sender=auth.uid() and r.state in ('interested','declined')))
 and exists(select from auth.identities where user_id=auth.uid() and provider='discord')
 and exists(select from auth.identities where user_id=case when r.sender=auth.uid() then t.owner_id else r.sender end and provider='discord')
 order by r.id desc limit 420
$$;

create function public.read_trade_reply(p_reply bigint,p_state text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update ps99_internal.trade_replies r set seen_state=p_state
 from ps99_internal.trade_offers t
 where r.id=p_reply and r.state=p_state and r.ad=t.id
 and r.seen_state is distinct from r.state
 and t.state='open' and t.created_at>now()-interval '24 hours'
 and ((t.owner_id=auth.uid() and r.state in ('pending','withdrawn'))
   or (r.sender=auth.uid() and r.state in ('interested','declined')))
 and exists(select from auth.identities where user_id=auth.uid() and provider='discord')
 and exists(select from auth.identities where user_id=case when r.sender=auth.uid() then t.owner_id else r.sender end and provider='discord');
 return found;
end $$;
revoke all on function public.unread_trade_replies(),public.read_trade_reply(bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.unread_trade_replies(),public.read_trade_reply(bigint,text) to authenticated;
