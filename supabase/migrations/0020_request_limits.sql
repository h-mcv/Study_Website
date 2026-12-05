-- Shared, atomic fixed-window budgets. Only edge functions using service_role
-- can call these helpers; a database error must fail the request closed.
create table if not exists public.edge_request_budgets (
  budget_key text primary key,
  window_start timestamptz not null,
  request_count integer not null
);
alter table public.edge_request_budgets enable row level security;
revoke all on public.edge_request_budgets from public, anon, authenticated;

create or replace function public.consume_edge_budget(p_key text, p_limit integer, p_seconds integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if p_limit < 1 or p_seconds < 1 or length(p_key) > 200 then return false; end if;
  insert into public.edge_request_budgets as b (budget_key, window_start, request_count)
  values (p_key, now(), 1)
  on conflict (budget_key) do update set
    window_start = case when b.window_start <= now() - make_interval(secs => p_seconds) then now() else b.window_start end,
    request_count = case when b.window_start <= now() - make_interval(secs => p_seconds) then 1 else b.request_count + 1 end
  returning request_count into n;
  return n <= p_limit;
end $$;
revoke all on function public.consume_edge_budget(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_edge_budget(text, integer, integer) to service_role;

create or replace function public.consume_watch_pairing_code(p_code text)
returns table(user_id uuid) language sql security definer set search_path = public as $$
  delete from public.watch_pairing_codes c
  where c.code = p_code and c.expires_at > now()
  returning c.user_id;
$$;
revoke all on function public.consume_watch_pairing_code(text) from public, anon, authenticated;
grant execute on function public.consume_watch_pairing_code(text) to service_role;

-- A server-generated, strictly increasing revision makes conditional writes
-- safe even with skewed client clocks or two updates within one millisecond.
create or replace function public.study_state_revision_clock()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  else
    new.updated_at := clock_timestamp();
  end if;
  return new;
end $$;
drop trigger if exists study_state_revision_clock on public.study_state;
create trigger study_state_revision_clock before insert or update on public.study_state
for each row execute function public.study_state_revision_clock();
