-- Bounded projections run as the caller, preserving existing column grants and RLS.
create function public.market_page(dataset text, cursor_id bigint, page_size int, filters jsonb)
returns jsonb language plpgsql volatile security invoker set search_path='' as $$
declare ids bigint[]; item_ids bigint[]; result jsonb;
begin
 if cursor_id is null or cursor_id<0 or page_size is null or page_size not between 1 and 201
 or jsonb_typeof(filters) is distinct from 'object' or pg_column_size(filters)>8192 then
   raise invalid_parameter_value;
 end if;
 if filters ? 'ids' then ids:=array(select jsonb_array_elements_text(filters->'ids')::bigint); end if;
 if filters ? 'itemIds' then item_ids:=array(select jsonb_array_elements_text(filters->'itemIds')::bigint); end if;
 if cardinality(ids)>100 or cardinality(item_ids)>100 or length(filters->>'search')>80 then raise invalid_parameter_value; end if;
 case dataset
 when 'items' then
  select jsonb_agg(x order by x.id) into result from (
   select id,canonical_key,slug,display_name,game_category,catalogue_art,rarity,kind,tier,tradeable,description,first_seen_at,last_seen_at
   from public.items where id>cursor_id and (ids is null or id=any(ids))
    and (not(filters?'category') or game_category=filters->>'category')
    and (not(filters?'kind') or kind=filters->>'kind')
    and (not(filters?'slug') or slug=filters->>'slug')
    and (not(filters?'search') or strpos(lower(display_name),lower(filters->>'search'))>0)
   order by id limit page_size)x;
 when 'item_variants' then
  select jsonb_agg(x order by x.id) into result from (
   select id,item_id,variant_key,pet_type,shiny,tier,modifiers,first_seen_at,last_seen_at
   from public.item_variants where id>cursor_id and (ids is null or id=any(ids))
    and (item_ids is null or item_id=any(item_ids)) order by id limit page_size)x;
 when 'market_latest' then
  if ids is null then raise invalid_parameter_value; end if;
  select jsonb_agg(x order by x.id) into result from (
   select id,variant_id,source_key,metric,value_text,provider_observed_at,fetched_at,updated_at
   from public.market_latest where id>cursor_id and variant_id=any(ids)
   and (not(filters?'metric') or metric=filters->>'metric')
   and (not(filters?'sourceKey') or source_key=filters->>'sourceKey')
   order by id limit page_size)x;
 when 'item_images' then
  select jsonb_agg(x order by x.id) into result from (
   select id,variant_id,asset_id,image_url,updated_at,source_key from public.item_images
   where id>cursor_id and (ids is null or variant_id=any(ids)) order by id limit page_size)x;
 when 'game_releases' then
  select jsonb_agg(x order by x.id) into result from (
   select id,release_key,title,official_released_at,published_at,source_url,updated_at
   from public.game_releases where id>cursor_id order by id limit page_size)x;
 else raise invalid_parameter_value;
 end case;
 return coalesce(result,'[]'::jsonb);
end $$;
revoke all on function public.market_page(text,bigint,int,jsonb) from public;
grant execute on function public.market_page(text,bigint,int,jsonb) to anon,authenticated;
