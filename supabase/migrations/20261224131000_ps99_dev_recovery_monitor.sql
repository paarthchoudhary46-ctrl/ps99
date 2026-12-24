create or replace function ps99_internal.market_recovery()
returns void language plpgsql set search_path='' as $$
declare stamp timestamptz;
begin
  if not pg_try_advisory_xact_lock(1789715532) then return; end if;
  select max(fetched_at) into stamp from public.market_latest
    where metric='rap' and source_key='ps99rap' and is_published;
  if stamp is null or stamp < now()-interval '4 hours' then
    perform ps99_internal.refresh_market();
    select max(fetched_at) into stamp from public.market_latest
      where metric='rap' and source_key='ps99rap' and is_published;
  end if;
  if stamp is not null and not exists (select from ps99_internal.price_model where sampled>=stamp) then
    perform ps99_internal.reprice();
  end if;
  if stamp is not null and not exists (select from public.rap_history
      where source_key='ps99rap' and is_published and observed_at>=date_trunc('day',stamp,'UTC')) then
    perform ps99_internal.archive_ps99rap_daily_snapshot();
  end if;
end $$;
revoke all on function ps99_internal.market_recovery() from public,anon,authenticated;
select cron.schedule('ps99-dev-recovery','35,55 */4 * * *','select ps99_internal.market_recovery()');

create or replace function public.market_monitor()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or ps99_internal.rank_of(ps99_internal.trader()) not in ('owner','admin') then
    raise insufficient_privilege;
  end if;
  return jsonb_build_object(
    'feeds',(select jsonb_agg(to_jsonb(f)) from (
      select 'RAP' as name,max(fetched_at) as stamp,count(*) as records from public.market_latest
        where source_key='ps99rap' and metric='rap' and is_published
      union all select 'Value',max(sampled),count(*) from ps99_internal.price_model where suggested is not null
      union all select 'Daily RAP',max(observed_at),count(*) from public.rap_history
        where source_key='ps99rap' and is_published and observed_at>=date_trunc('day',now(),'UTC')
      union all select 'Daily Value',max(sampled),count(*) from ps99_internal.price_days where day=(now() at time zone 'UTC')::date
    ) f),
    'runs',(select jsonb_agg(to_jsonb(r) order by r.start_time desc) from (
      select replace(j.jobname,'ps99-dev-','') as job,d.start_time,d.status,
        case when d.status='failed' and d.return_message ilike '%timed out%' then 'Timeout'
             when d.status='failed' then 'Check job logs' end as reason
      from cron.job_run_details d join cron.job j using(jobid)
      where j.jobname in ('ps99-dev-current','ps99-dev-values','ps99-dev-history','ps99-dev-recovery')
      order by d.start_time desc limit 24
    ) r)
  );
end $$;
revoke all on function public.market_monitor() from public,anon,authenticated;
grant execute on function public.market_monitor() to authenticated;
notify pgrst,'reload schema';