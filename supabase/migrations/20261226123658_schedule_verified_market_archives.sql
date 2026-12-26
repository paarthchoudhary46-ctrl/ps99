-- Requires the project's anonymous JWT in Vault (market_archive_public_anon).
-- The private token is independent of the gateway's public anon JWT.
create or replace function ps99_internal.run_market_archive(metric text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare result jsonb; code int; gateway text;
begin
 select decrypted_secret into strict gateway from vault.decrypted_secrets where name='market_archive_public_anon';
 perform set_config('http.curlopt_timeout_ms','45000',true);
 select status,content::jsonb into code,result from extensions.http((
 'POST','https://nxwjzeriavnpcnhzotbz.supabase.co/functions/v1/market-archive',
 array[extensions.http_header('Authorization','Bearer '||gateway)],
 'application/json',
 (select jsonb_build_object('secret',token,'metric',metric)::text from ps99_internal.archive_auth)
 )::extensions.http_request);
 if code<>200 or result->>'ok' is distinct from 'true' then raise exception 'Archive failed (%) stage %',code,result->>'stage'; end if;
 return result;
end $$;
select cron.schedule('ps99-archive-rap','2 1 * * *',$job$select ps99_internal.run_market_archive('rap')$job$);
select cron.schedule('ps99-archive-supply','5 1 * * *',$job$select ps99_internal.run_market_archive('supply')$job$);
select cron.schedule('ps99-archive-value','8 1 * * *',$job$select ps99_internal.run_market_archive('value')$job$);
