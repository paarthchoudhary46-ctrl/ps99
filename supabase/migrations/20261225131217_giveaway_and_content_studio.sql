alter table ps99_internal.events
 add column starts timestamptz not null default now(),
 add column host text not null default 'PS99 Values',
 add column picture text,
 add column places integer not null default 1 check(places between 1 and 10),
 add column revision integer not null default 1;
create table ps99_internal.prizes(
 id bigint generated always as identity primary key,
 event bigint not null references ps99_internal.events on delete cascade,
 member uuid references auth.users on delete set null,
 replaced boolean not null default false, delivered boolean not null default false,
 unique(event,member));
alter table ps99_internal.prizes enable row level security;
revoke all on ps99_internal.prizes from public,anon,authenticated,service_role;
insert into ps99_internal.prizes(event,member) select id,winner from ps99_internal.events where winner is not null;

create function ps99_internal.pick_prizes(k bigint,n int) returns int
language plpgsql set search_path='' as $$
declare picked int;
begin
 insert into ps99_internal.prizes(event,member)
 select k,e.member from ps99_internal.draw_entries e
 where e.event=k and not ps99_internal.restricted(e.member)
 and ps99_internal.rank_of(e.member)='user'
 and exists(select from auth.identities d where d.user_id=e.member and d.provider='discord' and d.provider_id ~ '^[0-9]{15,21}$')
 and not exists(select from ps99_internal.prizes w where w.event=k and w.member=e.member)
 order by gen_random_uuid() limit n;
 get diagnostics picked=row_count;
 update ps99_internal.events set active=false,drawn=now(), revision=revision+1,
 winner=(select member from ps99_internal.prizes where event=k and not replaced order by id limit 1) where id=k;
 insert into ps99_internal.staff_log(action,subject,detail) values('giveaway draw',k::text,picked||' selected');
 return picked;
end$$;
revoke all on function ps99_internal.pick_prizes(bigint,int) from public,anon,authenticated,service_role;
create or replace function ps99_internal.finish_draws() returns void language plpgsql security definer set search_path='' as $$
declare g record;
begin
 for g in select id,places from ps99_internal.events where active and automatic and drawn is null and ends<=now() order by ends limit 25 for update skip locked loop
  perform ps99_internal.pick_prizes(g.id,g.places);
 end loop;
end$$;

create or replace function public.giveaway_list() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(x),'[]') from (
 select id::text,title,body,ends,starts,host,places,picture,automatic,drawn,active,
 exists(select from ps99_internal.draw_entries e where event=g.id and member=auth.uid()) entered,
 exists(select from ps99_internal.prizes where event=g.id and not replaced and member=auth.uid()) won,
 exists(select from ps99_internal.prizes where event=g.id and not replaced and member=auth.uid() and delivered) delivered,
 exists(select from ps99_internal.prizes where event=g.id and not replaced) selected,
 (select count(*) from ps99_internal.prizes where event=g.id and not replaced) awarded,
 (select count(*) from ps99_internal.draw_entries where event=g.id) entries
 from ps99_internal.events g where (active and (ends>now() or automatic)) or drawn>now()-interval '30 days'
 order by active desc,case when active then ends end, drawn desc limit 50)x
$$;

create function public.prize_alerts() returns integer language sql stable security definer set search_path='' as $$
select case when ps99_internal.rank_of(ps99_internal.trader())='owner' then
 (select count(*)::int from ps99_internal.prizes where not delivered and not replaced) else 0 end
$$;

create function public.manage_giveaways(op text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=ps99_internal.trader(); lvl text; g ps99_internal.events; k bigint:=(p->>'id')::bigint;
 title_in text:=trim(p->>'title'); body_in text:=trim(p->>'body'); host_in text:=trim(p->>'host');
 stop_at timestamptz; n int; img text:=p->>'picture'; result jsonb; note text:='';
begin
 if u is null or op is null or p is null or length(p::text)>155000 then raise insufficient_privilege; end if;
 if op<>'list' then perform pg_advisory_xact_lock(8421001); end if;
 lvl:=ps99_internal.rank_of(u);
 if lvl not in ('owner','admin') or (lvl<>'owner' and op not in ('list','create','edit','cancel')) then raise insufficient_privilege;end if;
 if op='list' then
 select coalesce(jsonb_agg(x),'[]') into result from (
 select e.id::text,e.revision,e.title,e.body,e.host,e.starts,e.ends,e.active,e.automatic,e.places,e.picture,e.drawn,
 (select count(*) from ps99_internal.draw_entries where event=e.id) entries,
 case when lvl='owner' then coalesce((select jsonb_agg(jsonb_build_object('id',w.id::text,'discord',d.provider_id,
 'name',coalesce(d.identity_data->>'name',d.identity_data->>'full_name'),'delivered',w.delivered) order by w.id)
 from ps99_internal.prizes w left join auth.identities d on d.user_id=w.member and d.provider='discord'
 where w.event=e.id and not w.replaced),'[]') else '[]'::jsonb end winners
 from ps99_internal.events e
 order by exists(select from ps99_internal.prizes where event=e.id and not delivered and not replaced) desc,e.id desc
 limit 12 offset greatest(0,least(10000,(p->>'page')::integer))*12)x;
 return result;
 end if;
 if op<>'create' then
 select * into g from ps99_internal.events where id=k for update;
 if not found or g.revision is distinct from (p->>'revision')::int then raise exception 'Giveaway changed. Refresh first.';end if;
 if op in ('edit','cancel','draw') and (not g.active or g.drawn is not null or g.ends<=clock_timestamp()) then raise exception 'Giveaway already closed';end if;
 end if;
 if op in ('create','edit') then
 stop_at:=(p->>'ends')::timestamptz; n:=(p->>'places')::int;
 if coalesce(length(title_in),0) not between 1 and 100 or coalesce(length(body_in),0) not between 1 and 600 or coalesce(length(host_in),0) not between 1 and 60
 or stop_at is null or not isfinite(stop_at) or stop_at<=clock_timestamp() or coalesce(n,0) not between 1 and 10 then raise exception 'Check the prize, host, rules, winner count and closing time.';end if;
 if img is not null and (length(img)>150000 or img !~ '^data:image/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$') then raise exception 'Choose a smaller image.';end if;
 if op='create' then
 insert into ps99_internal.events(title,body,ends,host,places,picture,automatic) values(title_in,body_in,stop_at,host_in,n,img,coalesce((p->>'automatic')::boolean,true)) returning id into k;
 else
 if g.places>n and exists(select from ps99_internal.draw_entries where event=k) then raise exception 'Cannot reduce prizes after entries.';end if;
 update ps99_internal.events set title=title_in,body=body_in,ends=stop_at,host=host_in,places=n,picture=img,revision=revision+1 where id=k;
 end if;
 elsif op='cancel' then update ps99_internal.events set active=false,revision=revision+1 where id=k;
 elsif op='delete' then
 if g.active and (g.automatic or g.ends>now()) then raise exception 'Cancel the giveaway first.';end if;
 if exists(select from ps99_internal.prizes where event=k and not delivered and not replaced) then raise exception 'There are undelivered prizes.';end if;
 delete from ps99_internal.events where id=k;
 elsif op='draw' and g.automatic then
 update ps99_internal.events set ends=now() where id=k;
 if ps99_internal.pick_prizes(k,g.places)=0 then raise exception 'No eligible entries yet.';end if;
 elsif op in ('deliver','reroll') and g.drawn is not null then
 update ps99_internal.prizes set delivered=op='deliver',replaced=op='reroll'
 where event=k and id=(p->>'prize')::bigint and not replaced and not delivered;
 if not found then raise exception 'Prize unavailable.';end if;
 note:='Prize #'||(p->>'prize');
 if op='reroll' then
 if coalesce(length(trim(p->>'reason')),0) not between 3 and 160 then raise exception 'Give a reason for the redraw.';end if;
 note:=note||' '||(p->>'reason');
 if ps99_internal.pick_prizes(k,1)=0 then raise exception 'No other eligible entrant. Winner unchanged.';end if;
 else update ps99_internal.events set revision=revision+1 where id=k;
 end if;
 else raise exception 'Unsupported action';end if;
 insert into ps99_internal.staff_log(actor,action,subject,detail) values(u,'giveaway '||op,k::text,note);
 return to_jsonb(k::text);
end$$;

-- Keep the legacy admin endpoint compatible without returning winner IDs to nonowners.
do $$
declare src text:=pg_get_functiondef('public.staff_console(text,jsonb)'::regprocedure);
begin
 if position('where user_id=g.winner and provider=' in src)=0 then raise exception 'Review staff_console first';end if;
 execute replace(src,'where user_id=g.winner and provider=', 'where lvl=''owner'' and user_id=g.winner and provider=');
end$$;

alter table ps99_internal.site_options add column studio jsonb not null default '{"revision":0,"invite":"https://discord.gg/ps99roblox","tone":"gem","volume":30,"bubbles":true,"sound":true,"welcome":true,"videos":null}';
create function public.site_content() returns jsonb language sql stable security definer set search_path='' as $$
 select studio from ps99_internal.site_options where id
$$;
create function public.save_site_content(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=ps99_internal.trader(); rev int; v jsonb; vids jsonb:='[]'; updated jsonb;
begin
 perform pg_advisory_xact_lock(8421001);
 if u is null or ps99_internal.rank_of(u)<>'owner' then raise insufficient_privilege;end if;
 select (studio->>'revision')::int into rev from ps99_internal.site_options where id for update;
 if rev is distinct from (p->>'revision')::int then raise exception 'Content changed. Refresh before saving.';end if;
 if length(p::text)>60000 or coalesce(p->>'invite','') !~ '^https://(discord[.]gg/|discord[.]com/invite/)[A-Za-z0-9_-]{2,64}$'
 or coalesce(p->>'tone','') not in ('gem','pop','soft') or coalesce((p->>'volume')::int,-1) not between 0 and 100
 or coalesce(jsonb_typeof(p->'videos'),'')<>'array' or jsonb_array_length(p->'videos')>80 then raise exception 'Invalid content or invite.';end if;
 for v in select value from jsonb_array_elements(p->'videos') loop
 if coalesce(v->>'youtubeId','') !~ '^[a-zA-Z0-9_-]{11}$' or coalesce(length(trim(v->>'title')),0) not between 1 and 150
 or coalesce(length(trim(v->>'channel')),0) not between 1 and 80 or coalesce(v->>'category','') not in ('values','guide','news','highlights','tutorial')
 or vids @> jsonb_build_array(jsonb_build_object('youtubeId',v->>'youtubeId')) then raise exception 'Check for duplicate videos or missing fields.';end if;
 vids:=vids||jsonb_build_array(jsonb_build_object('youtubeId',v->>'youtubeId','id',v->>'youtubeId','title',trim(v->>'title'),'channel',trim(v->>'channel'),'category',v->>'category','featured',jsonb_array_length(vids)=0,'isSample',false,'publishedAt',''));
 end loop;
 updated:=jsonb_build_object('revision',rev+1,'invite',p->>'invite','tone',p->>'tone','volume',(p->>'volume')::int,'bubbles',coalesce((p->>'bubbles')::boolean,true),'sound',coalesce((p->>'sound')::boolean,true),'welcome',coalesce((p->>'welcome')::boolean,true),'videos',vids);
 update ps99_internal.site_options set studio=updated where id;
 insert into ps99_internal.staff_log(actor,action,subject,detail) values(u,'site content','site','Revision '||(rev+1));
 return updated;
end$$;
revoke all on function public.site_content(),public.save_site_content(jsonb),public.manage_giveaways(text,jsonb),public.prize_alerts() from public,anon,authenticated,service_role;
grant execute on function public.site_content() to anon,authenticated;
grant execute on function public.save_site_content(jsonb),public.manage_giveaways(text,jsonb),public.prize_alerts() to authenticated;
