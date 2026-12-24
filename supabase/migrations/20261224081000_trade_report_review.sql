-- No moderators are enrolled by this migration. Provision only by verified auth UUID.
create table ps99_internal.trade_reviewers (
 member uuid primary key references auth.users on delete cascade
);
alter table ps99_internal.trader_reports
 add column case_id bigint generated always as identity unique,
 add column outcome text not null default 'open' check(outcome in ('open','resolved','dismissed')),
 add column revision integer not null default 0;
create index trade_review_queue on ps99_internal.trader_reports(outcome,case_id desc);
create table ps99_internal.trade_review_log(
 report bigint references ps99_internal.trader_reports(case_id) on delete cascade,
 revision integer not null,
 reviewer uuid references auth.users on delete set null,
 outcome text not null,
 changed timestamptz not null default now(),
 primary key(report,revision)
);
alter table ps99_internal.trade_reviewers enable row level security;
alter table ps99_internal.trade_review_log enable row level security;
revoke all on ps99_internal.trade_reviewers,ps99_internal.trade_review_log,ps99_internal.trader_reports from public,anon,authenticated,service_role;
revoke all on sequence ps99_internal.trader_reports_case_id_seq from public,anon,authenticated,service_role;

create function public.can_review_trades() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from ps99_internal.trade_reviewers where member=ps99_internal.trader())
$$;

create function public.trade_report_queue(p_filter text,p_before bigint default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.can_review_trades() then raise insufficient_privilege; end if;
 if p_filter is null or p_filter not in ('open','resolved','dismissed') then raise invalid_parameter_value;end if;
 return jsonb_build_object(
 'open', (select count(*) from ps99_internal.trader_reports where outcome='open'),
 'rows',coalesce((select jsonb_agg(jsonb_build_object(
 'id',q.case_id::text,'revision',q.revision,'created',q.created,'reason',q.reason,
 'canAct',q.member<>auth.uid() and q.peer<>auth.uid(), 'trader','Trader_'||left(q.peer::text,8),'inbox',q.inbox,'item',q.item::text,
 'ad',t.id::text,'active',coalesce(t.state='open' and t.created_at>now()-interval '24 hours',false),
 'changed',l.changed) order by q.case_id desc)
 from (select * from ps99_internal.trader_reports where outcome=p_filter
 and (p_before is null or case_id<p_before) order by case_id desc limit 11) q
 left join ps99_internal.trade_replies r on q.inbox and r.id=q.item
 left join ps99_internal.trade_offers t on t.id=case when q.inbox then r.ad else q.item end
 left join ps99_internal.trade_review_log l on l.report=q.case_id and l.revision=q.revision),'[]'::jsonb));
end $$;

create function public.review_trade_report(p_case bigint,p_revision integer,p_outcome text)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=ps99_internal.trader();
begin
 perform from ps99_internal.trade_reviewers where member=u for share;
 if not found then raise insufficient_privilege;end if;
 update ps99_internal.trader_reports set outcome=p_outcome, revision=revision+1
 where case_id=p_case and revision=p_revision and member<>u and peer<>u and
 ((outcome='open' and p_outcome in ('resolved','dismissed')) or (outcome<>'open' and p_outcome='open'));
 if not found then return false;end if;
 insert into ps99_internal.trade_review_log(report,revision,reviewer,outcome)
 values(p_case,p_revision+1,u,p_outcome);
 return true;
end $$;
revoke all on function public.can_review_trades(),public.trade_report_queue(text,bigint),public.review_trade_report(bigint,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.can_review_trades(),public.trade_report_queue(text,bigint),public.review_trade_report(bigint,integer,text) to authenticated;
