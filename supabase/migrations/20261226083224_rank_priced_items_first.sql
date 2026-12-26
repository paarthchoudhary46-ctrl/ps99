CREATE FUNCTION public.rank_complete_catalogue(p_search text DEFAULT ''::text, p_category text DEFAULT ''::text, p_kind text DEFAULT ''::text, p_variant text DEFAULT ''::text, p_sort text DEFAULT 'value-desc'::text, p_offset integer DEFAULT 0, p_limit integer DEFAULT 36,p_budget numeric default null)
 RETURNS TABLE(variant_id bigint, total_count bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_search is null or p_category is null or p_kind is null or p_variant is null
     or p_sort is null or p_offset is null or p_limit is null
     or length(p_search)>80 or length(p_category)>100 or length(p_kind)>100
     or p_variant not in ('','all','normal','golden','rainbow','shiny','golden-shiny','rainbow-shiny')
     or p_sort not in ('name','rap-desc','rap-asc','exists-desc','exists-asc','value-desc','value-asc','demand-desc','demand-asc','updated')
     or p_offset<0 or p_offset>30000 or p_limit<1 or p_limit>60
  then raise exception 'Invalid catalogue filters' using errcode='22023'; end if;
  return query
  with candidates as (
    select distinct on (i.id, (case when p_variant='all' then v.id end)) i.id as item_id, i.display_name, v.id as vid
    from public.items i join public.item_variants v on v.item_id=i.id
    where i.is_active and i.is_published and v.is_active and v.is_published
      and ps99_internal.can_publish_source_metadata(i.source_id)
      and ps99_internal.can_publish_source_metadata(v.source_id)
      and (p_category='' or i.game_category=p_category
      or (p_category='Misc' and i.game_category not in ('Pets','Eggs')))
      and (p_kind='' or i.kind=p_kind)
      and (p_search='' or strpos(lower(i.display_name),lower(p_search))>0)
      and (p_variant in ('','all') or v.variant_key=p_variant)
    order by i.id, (case when p_variant='all' then v.id end), case v.variant_key when 'normal' then 0 when 'base' then 1 when 'golden' then 2 when 'rainbow' then 3 when 'shiny' then 4 when 'golden-shiny' then 5 when 'rainbow-shiny' then 6 else 7 end, v.tier nulls last, v.id

  ), batches as (
    select array_agg(vid) ids from (
      select vid,(row_number() over(order by vid)-1)/60 as batch from candidates
    ) c group by batch
  ), estimates as materialized (
    select k::bigint as vid, data from batches
    cross join lateral jsonb_each(public.variant_estimates(ids,false)) e(k,data)
  ), latest as (
    select max(observed) stamp from ps99_internal.dev_value_runs
    where published or (ps99_internal.rank_of(ps99_internal.trader()) in ('admin','owner')
      and not ps99_internal.restricted(auth.uid()))
  ), prices as (
    select c.*, nullif(m.value_text::numeric,0) rap, s.value_text::numeric supply,
      case when d.variant_id is not null then d.amount
        when e.data->>'locked'='true' then e.data->>'staff' else e.data->>'suggested' end amount,
      case when d.variant_id is not null then d.demand else e.data->>'demand' end demand,
      coalesce(d.observed,(e.data->>'updated')::timestamptz) updated
    from candidates c join estimates e using(vid)
    left join public.market_latest m on m.variant_id=c.vid and m.source_key='ps99rap' and m.metric='rap' 
and m.is_published and isfinite(m.published_at) and m.published_at between m.fetched_at and now() and ps99_internal.can_publish_source_metric(m.source_id,m.metric) and ps99_internal.is_import_run_successful(m.import_run_id,m.source_id,m.fetched_at)
left join public.market_latest s on s.variant_id=c.vid and s.source_key='ps99rap' and s.metric='exists' and p_sort like 'exists-%'
and s.is_published and isfinite(s.published_at) and s.published_at between s.fetched_at and now() and ps99_internal.can_publish_source_metric(s.source_id,s.metric) and ps99_internal.is_import_run_successful(s.import_run_id,s.source_id,s.fetched_at)
left join ps99_internal.dev_value_import d on d.variant_id=c.vid
      and d.observed=(select stamp from latest) and e.data->>'locked'='false'
  ), ranked as (
    select p.*,case
      when p_sort like 'rap-%' then p.rap when p_sort like 'exists-%' then p.supply when p_sort='updated' then extract(epoch from p.updated)
      when p_sort like 'value-%' and p.amount ~ '^[0-9]+$' then nullif(p.amount::numeric,0)
      when p_sort like 'demand-%' then substring(p.demand from '^[0-9]+[.]?[0-9]*')::numeric
      end score from prices p
  )
  select r.vid,count(*) over() from ranked r
  where p_budget is null or r.rap<=p_budget
order by case when r.amount ~ '^[1-9][0-9]*$' then case when r.rap>0 then 0 else 1 end when r.amount is null and r.rap>0 then 2 else 3 end, case when p_sort like '%-asc' then r.score end asc nulls last,
    r.score desc nulls last,lower(r.display_name),r.item_id,r.vid
  offset p_offset limit p_limit;
end;
$function$
;
revoke all on function public.rank_complete_catalogue from public;
grant execute on function public.rank_complete_catalogue to anon, authenticated;
