-- Remove the temporary connection test without modifying any other table.
-- Abort if the test table contains anything other than its original test row.
lock table public.todos in access exclusive mode;

do $$
begin
  if (select count(*) from public.todos) <> 1
    or not exists (
      select 1 from public.todos
      where id = 1 and title = 'PS99 connection verified'
    )
  then
    raise exception 'Unexpected contents in public.todos; cleanup aborted';
  end if;
end $$;

drop table public.todos;
