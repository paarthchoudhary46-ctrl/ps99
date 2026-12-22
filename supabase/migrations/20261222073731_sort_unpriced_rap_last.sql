-- Bounded read-only ranking across the entire published catalogue.
-- SECURITY INVOKER: existing item, variant and market RLS remains authoritative.
create or replace function public.rank_public_catalogue(
  p_search text default '', p_category text default '', p_kind text default '',
  p_variant text default '', p_sort text default 'rap-desc',
  p_offset integer default 0, p_limit integer default 36
) returns table (variant_id bigint, total_count bigint)
language plpgsql stable security invoker set search_path = ''
as $fn$
begin
  if p_search is null or p_category is null or p_kind is null or p_variant is null
     or p_sort is null or p_offset is null or p_limit is null
     or length(p_search)>80 or length(p_category)>100 or length(p_kind)>100
     or p_variant not in ('','normal','golden','rainbow','shiny','golden-shiny','rainbow-shiny')
     or p_sort not in ('rap-desc','rap-asc','exists-desc','exists-asc','name')
     or p_offset<0 or p_offset>30000 or p_limit<1 or p_limit>60
  then raise exception 'Invalid catalogue filters' using errcode='22023'; end if;
  return query
  with candidates as (
    select distinct on (i.id) i.id as item_id, i.display_name, v.id as vid
    from public.items i join public.item_variants v on v.item_id=i.id
    where (p_category='' or i.game_category=p_category)
      and (p_kind='' or i.kind=p_kind)
      and (p_search='' or strpos(lower(i.display_name),lower(p_search))>0)
      and (p_variant='' or v.variant_key=p_variant)
    order by i.id, case v.variant_key when 'normal' then 0 when 'base' then 1 when 'golden' then 2 when 'rainbow' then 3 when 'shiny' then 4 when 'golden-shiny' then 5 when 'rainbow-shiny' then 6 else 7 end, v.tier nulls last, v.id
  ), observations as (
    select c.*, case when m.metric='rap' then nullif(m.value_text::numeric,0)
                     else m.value_text::numeric end as rank_value
    from candidates c
    left join public.market_latest m on m.variant_id=c.vid
      and m.source_key='ps99rap'
      and m.metric=case when p_sort like 'exists-%' then 'exists' else 'rap' end
  )
  select o.vid, count(*) over ()
    from observations o
    order by
      case when p_sort in ('rap-desc','exists-desc') then o.rank_value end desc nulls last,
      case when p_sort in ('rap-asc','exists-asc') then o.rank_value end asc nulls last,
      lower(o.display_name), o.item_id
    offset p_offset limit p_limit;
end;
$fn$;
revoke all on function public.rank_public_catalogue(text,text,text,text,text,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.rank_public_catalogue(text,text,text,text,text,integer,integer) to anon,authenticated;

