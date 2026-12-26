-- Disposable test database only. Verify guard behavior and roll back.
begin;
set local role anon;
set local request.method='POST';
set local request.path='/rpc/market_page';
set local request.headers='{"cf-connecting-ip":"192.0.2.1"}';
do $$
begin
 for i in 1..120 loop perform public.guard_market_reads(); end loop;
 begin
  perform public.guard_market_reads();
  raise exception 'read quota not enforced';
 exception when sqlstate 'PT429' then null;
 end;
 begin
  perform public.market_page('items',0,202,'{}');
  raise exception 'invalid limit allowed';
 exception when invalid_parameter_value then null;
 end;
 begin
  perform public.market_page('account_profiles',0,1,'{}');
  raise exception 'private dataset allowed';
 exception when invalid_parameter_value then null;
 end;
 perform set_config('request.path','/market_latest',true);
 begin
  perform public.guard_market_reads();
  raise exception 'direct read allowed';
 exception when sqlstate 'PT403' then null;
 end;
 perform set_config('request.path','/account_profiles',true);
 perform public.guard_market_reads();
end $$;
rollback;
