create table ps99_internal.feed_receipts(stamp timestamptz primary key,received_at timestamptz not null default clock_timestamp());
alter table ps99_internal.feed_receipts enable row level security;
revoke all on ps99_internal.feed_receipts from public,anon,authenticated,service_role;
do $$
declare body text:=pg_get_functiondef('public.dev_feed_receive(text,jsonb)'::regprocedure);
marker text:='update ps99_internal.dev_value_runs set published=true where observed=stamp_in;';
begin
 if strpos(body,marker)=0 then raise exception 'Unexpected feed receiver'; end if;
 execute replace(body,marker,marker||' insert into ps99_internal.feed_receipts(stamp) values(stamp_in) on conflict do nothing;');
end $$;
CREATE OR REPLACE FUNCTION public.dev_feed_status(action text DEFAULT 'status'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare token text; lvl text:=ps99_internal.rank_of(ps99_internal.trader());
begin
 if lvl not in ('admin','owner') or ps99_internal.restricted(auth.uid()) then raise insufficient_privilege; end if;
 if action in ('rotate','disable') then
  if lvl<>'owner' then raise insufficient_privilege;end if;
  delete from ps99_internal.dev_sync_key;
  if action='rotate' then
   token:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
   insert into ps99_internal.dev_sync_key values(true,sha256(convert_to(token,'UTF8')));
  end if;
 end if;
 return (select jsonb_build_object('key',token,'received',(select max(received_at) from ps99_internal.feed_receipts),'enabled',exists(select from ps99_internal.dev_sync_key),'updated',r.observed,'total',r.size,
 'matched',(select count(variant_id) from ps99_internal.dev_value_import where observed=r.observed),
 'pending',(select count(*) from ps99_internal.dev_batches where stamp>r.observed))
 from ps99_internal.dev_value_runs r where published order by observed desc limit 1);
end $function$
;
create function ps99_internal.run_value_backup() returns text language plpgsql set search_path='' as $$
begin
 if exists(select from ps99_internal.dev_value_runs where published and observed>=date_trunc('day',now(),'UTC')) then return 'Already published';end if;
 if exists(select from ps99_internal.dev_batches where stamp>now()-interval '2 hours') then return 'Delivery in progress';end if;
 return ps99_internal.dev_collect_start();
end $$;
revoke all on function ps99_internal.run_value_backup() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.dev_collect_status(action text DEFAULT 'status'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare lvl text:=ps99_internal.rank_of(ps99_internal.trader()); last_run ps99_internal.dev_collect_runs; enabled boolean;
begin
 if coalesce(lvl,'user') not in ('owner','admin') or ps99_internal.restricted(auth.uid()) then raise insufficient_privilege;end if;
 if action is null or action not in ('pause','resume','status') then raise invalid_parameter_value;end if;
 if action<>'status' then
  if lvl<>'owner' then raise insufficient_privilege;end if;
  perform pg_advisory_xact_lock(90559918);
  if action='pause' then
   if exists(select from cron.job where jobname='ps99-dev-feed-page') then perform cron.unschedule('ps99-dev-feed-page');end if;
   if exists(select from cron.job where jobname='ps99-dev-feed-daily') then perform cron.unschedule('ps99-dev-feed-daily');end if;
   update ps99_internal.dev_collect_runs set state='paused',completed=clock_timestamp(),note='Paused by owner' where state='running';
  else
   perform cron.schedule('ps99-dev-feed-daily','30 7 * * *','select ps99_internal.run_value_backup()');
  end if;
 end if;
 select exists(select from cron.job where jobname='ps99-dev-feed-daily' and active) into enabled;
 select * into last_run from ps99_internal.dev_collect_runs order by started desc limit 1;
 return jsonb_build_object('scheduled',enabled,'started',last_run.started,'finished',last_run.completed,'pages',last_run.pages,'total',last_run.total,'state',last_run.state,'cards',last_run.cards,'changed',last_run.changed,'note',last_run.note);
end $function$
;
do $$ begin
if exists(select from cron.job where jobname='ps99-dev-feed-daily' and active) then
 perform cron.schedule('ps99-dev-feed-daily','30 7 * * *','select ps99_internal.run_value_backup()');
end if;end $$;
