-- Only the trusted poker function may read or mutate room state/presence.
alter table public.poker_rooms add column visibility text not null default 'private' check (visibility in ('private','public'));
create index poker_rooms_public_recent on public.poker_rooms(updated_at desc) where visibility='public';
create table public.poker_room_presence (
 room_id uuid not null references public.poker_rooms(id) on delete cascade,
 user_id uuid not null,
 seen_at timestamptz not null default now(),
 primary key(room_id,user_id)
);
alter table public.poker_room_presence enable row level security;
revoke all on public.poker_room_presence from public,anon,authenticated;
grant select,insert,update,delete on public.poker_room_presence to service_role;
-- Touch only membership rows. Return current presence without publishing it.
create function public.poker_heartbeat(p_room uuid,p_user uuid)
returns uuid[] language plpgsql security invoker set search_path='' as $$
declare active uuid[];
begin
 insert into public.poker_room_presence(room_id,user_id,seen_at)
 select id,p_user,now() from public.poker_rooms where id=p_room and p_user=any(members)
 on conflict(room_id,user_id) do update set seen_at=excluded.seen_at
 where public.poker_room_presence.seen_at<now()-interval '5 seconds';
 select coalesce(array_agg(p.user_id),array[]::uuid[]) into active from public.poker_room_presence p
 join public.poker_rooms r on r.id=p.room_id
 where p.room_id=p_room and p.user_id=any(r.members) and p.seen_at>now()-interval '75 seconds';
 return active;
end; $$;
revoke execute on function public.poker_heartbeat(uuid,uuid) from public,anon,authenticated;
grant execute on function public.poker_heartbeat(uuid,uuid) to service_role;
-- When seats change, initialise newcomers and remove departed presence rows.
create function public.poker_membership_presence() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='INSERT' then
  insert into public.poker_room_presence(room_id,user_id) select new.id,unnest(new.members) on conflict do nothing;
 elsif new.members is distinct from old.members then
  delete from public.poker_room_presence where room_id=new.id and not(user_id=any(new.members));
  insert into public.poker_room_presence(room_id,user_id) select new.id,unnest(new.members) on conflict do nothing;
 end if;
 return new;
end; $$;
revoke execute on function public.poker_membership_presence() from public,anon,authenticated;
grant execute on function public.poker_membership_presence() to service_role;
create trigger poker_membership_presence_changed after insert or update of members on public.poker_rooms for each row execute function public.poker_membership_presence();
insert into public.poker_room_presence(room_id,user_id,seen_at) select r.id,unnest(r.members),r.updated_at from public.poker_rooms r on conflict do nothing;
-- Public discovery returns only anonymous room metadata; no user IDs, hand state
-- or private room codes. Only service_role can execute this function.
create function public.poker_list_rooms(p_user uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
 'publicRooms',coalesce((
  select jsonb_agg(to_jsonb(t)) from (
   select r.code,cardinality(r.members) as players,
    case when r.state->'hand' is null or r.state->'hand'='null'::jsonb then 'waiting' else 'between hands' end as status
   from public.poker_rooms r
   where r.visibility='public' and cardinality(r.members)<6 and not(p_user=any(r.members))
    and (r.state->'hand' is null or r.state->'hand'='null'::jsonb or r.state->'hand'->>'street'='showdown')
    and exists(select 1 from public.poker_room_presence p where p.room_id=r.id and p.user_id=any(r.members) and p.seen_at>now()-interval '75 seconds')
    and r.updated_at>now()-interval '24 hours'
   order by cardinality(r.members) desc,r.updated_at desc limit 30
  ) t
 ),'[]'::jsonb),
 'myRooms',coalesce((
  select jsonb_agg(to_jsonb(t)) from (
   select r.code,cardinality(r.members) as players,r.visibility,
    case when r.state->'hand' is null or r.state->'hand'='null'::jsonb then 'waiting'
     when r.state->'hand'->>'street'='showdown' then 'between hands' else 'playing' end as status
   from public.poker_rooms r where p_user=any(r.members) and r.updated_at>now()-interval '24 hours'
   order by r.updated_at desc limit 12
  ) t
 ),'[]'::jsonb));
$$;
revoke execute on function public.poker_list_rooms(uuid) from public,anon,authenticated;
grant execute on function public.poker_list_rooms(uuid) to service_role;
