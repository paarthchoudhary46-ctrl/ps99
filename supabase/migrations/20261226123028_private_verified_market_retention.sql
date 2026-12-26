-- Daily, UTC. Keep today and at least 30 full days. No account or community tables.
create table ps99_internal.archive_auth (
 singleton boolean primary key check(singleton),
 token text not null default encode(extensions.gen_random_bytes(32),'hex')
);
insert into ps99_internal.archive_auth(singleton) values(true);
create table ps99_internal.archive_log (
 object_path text primary key, records int not null, compressed_bytes int not null,
 verified_at timestamptz not null default now(), pruned_at timestamptz
);
revoke all on ps99_internal.archive_auth,ps99_internal.archive_log from public,anon,authenticated,service_role;
alter table ps99_internal.archive_auth enable row level security;
alter table ps99_internal.archive_log enable row level security;

create function public.ps99_archive_batch(secret text, metric text, proof text default null, bytes int default null)
returns jsonb language plpgsql security definer set search_path='' set timezone='UTC' set datestyle='ISO, YMD' as $$
declare
 tab text; stamp text; pk text; d date; today date:=current_date; expired boolean;
 body text; hashed text; path text; n int; source_sql text; selection text;
begin
 if not exists(select from ps99_internal.archive_auth where token=secret) then raise exception 'unauthorized'; end if;
 case metric
 when 'rap' then tab:='public.rap_history';
 when 'supply' then tab:='public.exists_history';
 when 'value' then tab:='ps99_internal.price_days';
 else raise exception 'unknown metric'; end case;
 stamp:=case when metric='value' then 'day' else 'observed_at' end;
 pk:=case when metric='value' then 'variant' else 'id' end;
 perform pg_advisory_xact_lock(917134,hashtext(metric));
 execute format('select min(%I)::date from %s where %I < $1',stamp,tab,stamp) into d using today-30;
 expired:=d is not null;
 d:=coalesce(d,today-1);
 selection:=format('select * from %s where %I >= $1 and %I < $1+1 order by %I limit 20000',tab,stamp,stamp,pk);
 source_sql:=selection;
 -- Changes roll back if even one byte of the selected rows differs.
 if proof is not null and expired then
   source_sql:=format('delete from %s t using (%s) s where t.%I=s.%I and t.%I >= $1 and t.%I < $1+1 and t.%I < $2 returning t.*',tab,selection,pk,pk,stamp,stamp,stamp);
 end if;
 execute format('with rows_to_store as (%s) select count(*),string_agg(row_to_json(r)::text,chr(10) order by %I) from rows_to_store r',source_sql,pk)
 into n,body using d,today-30;
 if n=0 and proof is null then return jsonb_build_object('records',0); end if;
 hashed:=encode(extensions.digest(body,'sha256'),'hex');
 path:=metric||'/'||d::text||'/'||hashed||'.ndjson.gz';
 if proof is null then
  return jsonb_build_object('records',n,'path',path,'body',body,'digest',hashed);
 end if;
 if n=0 or proof is distinct from hashed or coalesce(bytes,0)<=0 then raise exception 'archive mismatch'; end if;
 insert into ps99_internal.archive_log(object_path,records,compressed_bytes,pruned_at)
 values(path,n,bytes,case when expired then now() end)
 on conflict(object_path) do update set verified_at=now(),pruned_at=excluded.pruned_at;
 return jsonb_build_object('records',n,'pruned',case when expired then n else 0 end);
end $$;
revoke all on function public.ps99_archive_batch(text,text,text,int) from public,anon,authenticated;
grant execute on function public.ps99_archive_batch(text,text,text,int) to service_role;

create function ps99_internal.run_market_archive(metric text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare result jsonb; code int;
begin
 perform set_config('http.curlopt_timeout_ms','45000',true);
 select status,content::jsonb into code,result from extensions.http_post(
 'https://nxwjzeriavnpcnhzotbz.supabase.co/functions/v1/market-archive',
 (select jsonb_build_object('secret',token,'metric',metric)::text from ps99_internal.archive_auth),'application/json');
 if code<>200 or result->>'ok' is distinct from 'true' then raise exception 'Archive failed (%) stage %',code,result->>'stage'; end if;
 return result;
end $$;
revoke all on function ps99_internal.run_market_archive(text) from public,anon,authenticated,service_role;
