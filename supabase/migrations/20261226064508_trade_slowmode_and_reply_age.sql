alter table ps99_internal.site_options add column slowmode_minutes integer not null default 1
  check (slowmode_minutes between 0 and 1440);

-- Reuse the existing authenticated, audited configure action and posting locks.
do $migration$
declare body text; marker text;
begin
  body := pg_get_functiondef('public.staff_console(text,jsonb)'::regprocedure);
  marker := 'update ps99_internal.site_options set notice=msg,';
  if strpos(body,marker)=0 then raise exception 'Settings action changed'; end if;
  execute replace(body,marker,marker||$cfg$
    slowmode_minutes=coalesce((p->>'slowmode_minutes')::integer,slowmode_minutes),$cfg$);
  body := pg_get_functiondef('public.post_trade_ad(text,text,text)'::regprocedure);
  marker := $old$((offer=p_offer and state='open') or created_at>now()-interval '1 minute')$old$;
  if strpos(body,marker)=0 then raise exception 'Posting rules changed'; end if;
  body := replace(body,marker,$new$(offer=p_offer and state='open')$new$);
  marker := 'insert into ps99_internal.trade_offers(';
  if strpos(body,marker)=0 then raise exception 'Posting action changed'; end if;
  execute replace(body,marker,$guard$
 declare remaining integer;
 begin
   select ceil(extract(epoch from (max(t.created_at)+make_interval(mins=>o.slowmode_minutes)-clock_timestamp())))::integer
   into remaining from ps99_internal.site_options o
   join ps99_internal.trade_offers t on t.owner_id=u and t.created_at>now()-interval '24 hours'
   where o.slowmode_minutes>0 group by o.slowmode_minutes;
   if remaining>0 then raise exception 'Slowmode %',remaining; end if;
 end;
 $guard$||marker);
end $migration$;

create function public.trade_slowmode() returns integer
language sql stable security definer set search_path='' as $$
 select slowmode_minutes from ps99_internal.site_options
$$;
revoke all on function public.trade_slowmode() from public;
grant execute on function public.trade_slowmode() to anon,authenticated;

-- Restrict timestamps to replies already visible to this inbox participant.
create function public.trade_inbox_with_time(p_before bigint default null)
returns table(listing_id bigint,ad_id bigint,offer text,expires_at timestamptz,
 mine boolean,discord_id text,reply_status text,sent_at timestamptz)
language sql stable security definer set search_path='' as $$
 select x.*,r.sent from public.trade_inbox(p_before) x
 join ps99_internal.trade_replies r on r.id=x.listing_id
 order by x.listing_id desc
$$;
revoke all on function public.trade_inbox_with_time(bigint) from public,anon;
grant execute on function public.trade_inbox_with_time(bigint) to authenticated;
notify pgrst,'reload schema';
