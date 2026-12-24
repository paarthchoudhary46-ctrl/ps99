-- Keep existing ad ownership and expiration. A zero request means open to offers.
alter table ps99_internal.trade_offers add column alias text not null default 'Trader',
 add column description text not null default '';
create function public.post_trade_ad(p_offer text,p_alias text,p_description text) returns bigint
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s text; part text; pieces text[]; ids bigint[]:='{}'; v bigint; result bigint;
begin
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
end $$;
create function public.browse_trade_ads(p_side text default 'all',p_id bigint default null,p_term text default '',p_mine boolean default false,p_before bigint default null)
returns table(listing_id bigint,offer text,expires_at timestamptz,mine boolean,discord_id text,alias text,description text)
language sql stable security definer set search_path='' as $$
 select t.id,t.offer,t.created_at+interval '24 hours',coalesce(t.owner_id=auth.uid(),false),
 case when exists(select from auth.identities where user_id=auth.uid() and provider='discord') then a.provider_id end,t.alias,t.description
 from ps99_internal.trade_offers t join auth.identities a on a.user_id=t.owner_id and a.provider='discord'
 where t.created_at>now()-interval '24 hours' and t.state='open' and (not p_mine or t.owner_id=auth.uid())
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
$$;

revoke all on function public.post_trade_ad(text,text,text),public.browse_trade_ads(text,bigint,text,boolean,bigint) from public,anon,authenticated,service_role;
grant execute on function public.post_trade_ad(text,text,text) to authenticated;
grant execute on function public.browse_trade_ads(text,bigint,text,boolean,bigint) to anon,authenticated;
