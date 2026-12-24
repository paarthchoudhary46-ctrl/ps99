create or replace function public.catalogue_prices(ids bigint[])
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare prices jsonb;
begin
 if ids is null or cardinality(ids)>60 then raise invalid_parameter_value; end if;
 select coalesce(jsonb_object_agg(k,(v-'history') || jsonb_strip_nulls(jsonb_build_object('previous',
   (select h->>'amount' from jsonb_array_elements(v->'history') h
    where (h->>'sampled')::timestamptz < (v->>'updated')::timestamptz
    order by (h->>'sampled')::timestamptz desc limit 1)))),'{}'::jsonb)
 into prices from (select distinct unnest(ids) as id) inputs
 cross join lateral jsonb_each(public.variant_estimates(array[inputs.id],true)) item(k,v);
 return prices;
end $$;
revoke all on function public.catalogue_prices(bigint[]) from public;
grant execute on function public.catalogue_prices(bigint[]) to anon,authenticated;
notify pgrst,'reload schema';