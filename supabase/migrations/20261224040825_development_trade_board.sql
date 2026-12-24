-- Listings only. No messages, prices, sale records or access to other profiles.
create table ps99_internal.trade_offers(
 id bigint generated always as identity primary key,
 owner_id uuid not null references auth.users(id) on delete cascade,
 offer text not null check(length(offer) between 5 and 600),
 ids bigint[] not null,
 created_at timestamptz not null default now(),
 closed_at timestamptz,
 state text not null default 'open' check(state in ('open','completed','cancelled'))
);
alter table ps99_internal.trade_offers enable row level security;
revoke all on ps99_internal.trade_offers from public,anon,authenticated,service_role;
create index trade_owner_time on ps99_internal.trade_offers(owner_id,created_at);
create index trade_open_time on ps99_internal.trade_offers(created_at) where state='open';

create function ps99_internal.listable_pet(p_id bigint) returns text
language sql stable security invoker set search_path='' as $$
 select i.display_name from public.item_variants v join public.items i on v.item_id=i.id
 where v.id=p_id and v.is_published and v.is_active and i.is_published and i.is_active
 and ps99_internal.can_publish_source_metadata(v.source_id)
 and ps99_internal.can_publish_source_metadata(i.source_id)
$$;
revoke all on function ps99_internal.listable_pet(bigint) from public,anon,authenticated,service_role;

-- Format: gems,id.qty,id.qty~gems,id.qty. At most eight lines per side.
create function public.post_trade(p_offer text) returns bigint
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s text; part text; pieces text[]; ids bigint[]:='{}'; v bigint; result bigint;
begin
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
end $$;
create function public.browse_trades(p_term text default '',p_mine boolean default false,p_before bigint default null)
returns table(listing_id bigint,offer text,expires_at timestamptz,mine boolean,discord_id text)
language sql stable security definer set search_path='' as $$
 select t.id,t.offer,t.created_at+interval '24 hours',coalesce(t.owner_id=auth.uid(),false),
 case when exists(select from auth.identities where user_id=auth.uid() and provider='discord') then a.provider_id end
 from ps99_internal.trade_offers t join auth.identities a on a.user_id=t.owner_id and a.provider='discord'
 where t.created_at>now()-interval '24 hours' and t.state='open' and (not p_mine or t.owner_id=auth.uid())
 and (p_before is null or t.id<p_before) and length(p_term)<=80
 and not exists(select from unnest(t.ids) v where ps99_internal.listable_pet(v) is null)
 and (p_term='' or exists(select from unnest(t.ids) v where strpos(lower(ps99_internal.listable_pet(v)),lower(p_term))>0))
 order by t.id desc limit 9
$$;
create function public.close_trade(p_id bigint,p_completed boolean) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 update ps99_internal.trade_offers set closed_at=now(),state=case when p_completed then 'completed' else 'cancelled' end
 where id=p_id and owner_id=auth.uid() and state='open' and created_at>now()-interval '24 hours';
 return found;
end $$;
revoke all on function public.post_trade(text),public.close_trade(bigint,boolean),public.browse_trades(text,boolean,bigint) from public,anon,authenticated,service_role;
grant execute on function public.post_trade(text),public.close_trade(bigint,boolean) to authenticated;
grant execute on function public.browse_trades(text,boolean,bigint) to anon,authenticated;
select cron.schedule('ps99-dev-expire-offers','46 2 * * *',$job$delete from ps99_internal.trade_offers where created_at<now()-interval '7 days'$job$);
