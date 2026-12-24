begin;
do $$
declare rec jsonb; v bigint; entry_id bigint; boss uuid;
begin
 if has_function_privilege('anon','ps99_internal.variant_estimates(bigint[],boolean)','execute') or has_function_privilege('authenticated','ps99_internal.variant_estimates(bigint[],boolean)','execute') then raise exception 'private function exposed';end if;
 select member into strict boss from ps99_internal.trade_reviewers where level='owner';
 select variant into strict v from ps99_internal.price_model where suggested is not null order by variant limit 1;
 rec:=public.variant_estimates(array[v],true)->v::text;
 if rec->>'suggested' is null or rec->'history'->0->>'amount' is null or rec-array['suggested','locked','confidence','updated','trend','interest','history']<>'{}'::jsonb or ((rec->'history'->0)-array['sampled','amount'])<>'{}'::jsonb then raise exception 'display contract';end if;
 perform set_config('request.jwt.claim.sub',boss::text,true);
 select max(id) into entry_id from public.community_values where variant_id=v and source_key='staff_values' and moderation_status='approved';
 perform public.staff_console('value',jsonb_build_object('id',v,'entry',entry_id,'amount','12345678901234567890','trend','Stable','demand','High'));
 rec:=public.variant_estimates(array[v],true)->v::text;
 if rec->>'staff' is distinct from '12345678901234567890' or rec ?| array['suggested','history','interest'] then raise exception 'hidden reference';end if;
 select max(id) into entry_id from public.community_values where variant_id=v and source_key='staff_values' and moderation_status='approved';
 perform public.set_value_lock(v,entry_id,false);
 rec:=public.variant_estimates(array[v],true)->v::text;
 if rec?'staff' or rec->>'suggested' is null then raise exception 'released';end if;
end$$;
set local role anon;
select count(*) as visible from jsonb_each(public.variant_estimates(array[2456],true));

rollback;
