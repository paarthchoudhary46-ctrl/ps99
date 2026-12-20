-- Temporary connection test. Only the test message is public; client writes are prohibited.
create table public.todos (
  id bigint generated always as identity primary key,
  title text not null
);

alter table public.todos enable row level security;

revoke all on table public.todos from public, anon, authenticated;
grant select on table public.todos to anon, authenticated;

create policy "Anyone can read the connection test"
  on public.todos
  for select
  to anon, authenticated
  using (true);

insert into public.todos (title)
values ('PS99 connection verified');
