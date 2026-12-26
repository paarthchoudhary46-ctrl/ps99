insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('catalogue-art','catalogue-art',true,2097152,array['image/png','image/jpeg','image/webp']);
create function public.can_upload_catalogue_art() returns boolean language sql stable security definer set search_path='' as $$
select coalesce(ps99_internal.rank_of(ps99_internal.trader()) in ('owner','admin') and not ps99_internal.restricted(auth.uid()),false)
$$;
revoke all on function public.can_upload_catalogue_art from public,anon;
grant execute on function public.can_upload_catalogue_art to authenticated;
create policy catalogue_art_insert on storage.objects for insert to authenticated
with check(bucket_id='catalogue-art' and name ~ '^[a-f0-9-]{36}[.](png|jpeg|webp)$' and (select public.can_upload_catalogue_art()));
alter table public.items add column catalogue_art text check(catalogue_art ~ '^[a-f0-9-]{36}[.](png|jpeg|webp)$');
grant select(catalogue_art) on public.items to anon,authenticated;
do $patch$
declare body text:=pg_get_functiondef('public.staff_console(text,jsonb)'::regprocedure);
begin
 if strpos(body,'update public.items set rarity=')=0 or strpos(body,'where item_id=z and source_id=src;')=0 then raise exception 'Unexpected editor';end if;
 body:=replace(body,'i.display_name name,i.rarity','i.display_name name,i.catalogue_art,i.kind,i.tradeable,i.rarity');
 body:=replace(body,'case when shiny then typ','case when shiny and typ=''normal'' then ''shiny'' when shiny then typ');
 body:=replace(body,'update public.items set rarity=',$src$
if not public.can_upload_catalogue_art() then raise insufficient_privilege;end if;
if p->>'art' is not null and not exists(select from storage.objects where bucket_id='catalogue-art' and name=p->>'art' and owner_id=auth.uid()::text) then raise exception 'Invalid image';end if;
if nullif(p->>'pet_kind','') is not null and p->>'pet_kind' not in ('Pet','Huge','Titanic','Gargantuan','Uncategorized') then raise exception 'Invalid type';end if;
update public.items set catalogue_art=case when p->>'art' is not null then p->>'art' when p->>'remove_art'='true' then null else catalogue_art end,
kind=case when game_category='Pets' then coalesce(nullif(p->>'pet_kind',''),kind,'Pet') else kind end,
tradeable=coalesce((p->>'tradeable')::boolean,tradeable),rarity=$src$);
 body:=replace(body,'where item_id=z and source_id=src;',$src$where item_id=z and source_id=src;
 if op='add' and nullif(p->>'amount','') is not null then
 perform public.staff_console('value',jsonb_build_object('id',(select id from public.item_variants where item_id=z and variant_key in ('normal','base')),'amount',p->>'amount','demand',p->>'demand','trend',p->>'trend'));
 end if;$src$);
 execute body;
end $patch$;
