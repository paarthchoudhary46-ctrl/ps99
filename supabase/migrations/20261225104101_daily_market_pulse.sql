-- History can arrive in partial batches. Compare each variant once per UTC day.
create or replace function ps99_internal.update_pulse() returns void
language plpgsql security definer set search_path='' as $$
declare last_at timestamptz; cutoff timestamptz;
begin
  select max(m.fetched_at) into last_at
  from public.market_latest m
  join public.import_runs a on a.id=m.import_run_id and a.status='succeeded'
  where m.metric='rap' and m.source_key='ps99rap' and m.is_published;
  cutoff := date_trunc('day',last_at,'UTC');

  with prior as (
    select distinct on (h.source_id,h.variant_id) h.source_id,h.variant_id,h.value
    from public.rap_history h
    join public.import_runs b on b.id=h.import_run_id and b.status='succeeded'
    where h.source_key='ps99rap' and h.is_published
      and h.observed_at >= cutoff - interval '24 hours' and h.observed_at < cutoff
    order by h.source_id,h.variant_id,h.observed_at desc
  ), matches as materialized (
    select v.id,i.slug,i.display_name as name,v.variant_key as variant,
           m.value::text price,h.value::text base,(m.value-h.value)/nullif(h.value,0) delta
    from public.market_latest m
    join prior h on h.variant_id=m.variant_id and h.source_id=m.source_id
    join public.item_variants v on v.id=m.variant_id
    join public.items i on i.id=v.item_id
    join public.import_runs a on a.id=m.import_run_id and a.status='succeeded'
    where m.source_key='ps99rap' and m.metric='rap' and m.fetched_at>=cutoff
      and m.value>0 and h.value>0 and m.is_published
      and v.is_active and i.is_active and v.is_published and i.is_published
  ), leaders as (
    (select * from matches where delta>0 order by delta desc,id limit 12)
    union all
    (select * from matches where delta<0 order by delta,id limit 12)
  )
  insert into ps99_internal.pulse_cache(body)
  select jsonb_build_object(
    'latest',last_at,'prior',cutoff - interval '24 hours',
    'total',count(*),'up',count(*) filter(where delta>0),'down',count(*) filter(where delta<0),
    'rows',coalesce((select jsonb_agg(to_jsonb(l)-'delta' order by delta desc,id) from leaders l),'[]')
  ) from matches
  on conflict(id) do update set body=excluded.body;
end$$;
select ps99_internal.update_pulse();
