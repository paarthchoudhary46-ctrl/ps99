-- Keep internal diagnostics behind a private boundary. Expose only published results.
alter function public.variant_estimates(bigint[],boolean) set schema ps99_internal;
revoke all on function ps99_internal.variant_estimates(bigint[],boolean) from public,anon,authenticated,service_role;
create function public.variant_estimates(ids bigint[],with_history boolean default false)
returns jsonb language sql stable security definer set search_path='' as $$
 with source as (
   select k,v,(v->>'locked')::boolean as manual
   from jsonb_each(ps99_internal.variant_estimates(ids,with_history)) e(k,v)
 )
 select coalesce(jsonb_object_agg(k,jsonb_strip_nulls(jsonb_build_object(
   'suggested',case when not manual then v->>'suggested' end,
   'staff',case when manual then v->>'staff' end,
   'locked',manual,
   'confidence',case when manual then 'Staff' when v->>'suggested' is null then 'Unavailable' when v->>'confidence'='Provisional' then 'Provisional' else 'Estimate' end,
   'updated',case when manual then v->>'updated' else v->>'sampled' end,
   'trend',case when manual then v->>'staffTrend' when v->>'suggested' is not null then v->>'trend' end,
   'demand',case when manual then v->>'demand' end,
   'interest',case when not manual and v->>'suggested' is not null then v->>'interest' end,
   'history',case when with_history and not manual then (
     select jsonb_agg(jsonb_build_object('sampled',h->>'sampled','amount',h->>'amount') order by h->>'sampled' desc)
     from jsonb_array_elements(nullif(v->'history','null'::jsonb)) h
   ) end
 ))),'{}'::jsonb) from source
$$;
revoke all on function public.variant_estimates(bigint[],boolean) from public,anon,authenticated,service_role;
grant execute on function public.variant_estimates(bigint[],boolean) to anon,authenticated;
