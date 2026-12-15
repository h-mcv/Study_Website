-- Texas Hold'em: private authoritative state, membership-scoped change notifications.
create table public.poker_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-F0-9]{12}$'),
  revision integer not null default 1,
  members uuid[] not null,
  state jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.poker_rooms enable row level security;
revoke all on public.poker_rooms from public, anon, authenticated;
grant select,insert,update,delete on public.poker_rooms to service_role;
create table public.poker_room_signals (
  id uuid primary key references public.poker_rooms(id) on delete cascade,
  revision integer not null,
  members uuid[] not null
);
alter table public.poker_room_signals enable row level security;
revoke all on public.poker_room_signals from public, anon, authenticated;
grant select on public.poker_room_signals to authenticated;
grant select,insert,update,delete on public.poker_room_signals to service_role;
create policy poker_room_member_signal on public.poker_room_signals for select to authenticated using ((select auth.uid()) = any(members));
create function public.poker_signal_update() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.poker_room_signals(id,revision,members) values(new.id,new.revision,new.members)
  on conflict(id) do update set revision=excluded.revision,members=excluded.members;
  return new;
end; $$;
revoke execute on function public.poker_signal_update() from public,anon,authenticated;
grant execute on function public.poker_signal_update() to service_role;
create trigger poker_room_changed after insert or update on public.poker_rooms for each row execute function public.poker_signal_update();
alter publication supabase_realtime add table public.poker_room_signals;
