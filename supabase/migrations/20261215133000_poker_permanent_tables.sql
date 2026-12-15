-- Permanent tables retain an account-specific, server-owned balance ledger in
-- the same revision-checked JSON state as the hand. Existing rooms stay casual.
alter table public.poker_rooms add column permanent boolean not null default false;
alter table public.poker_rooms add column created_by uuid;
alter table public.poker_rooms add constraint poker_permanent_ledger check (
 not permanent or (created_by is not null and jsonb_typeof(state->'balances')='object' and state ? 'balances')
);
create unique index poker_permanent_creator_visibility on public.poker_rooms(created_by,visibility) where permanent;
create index poker_permanent_balance_accounts on public.poker_rooms using gin ((state->'balances')) where permanent;
create index poker_room_presence_recent on public.poker_room_presence(room_id,seen_at);
-- The old lobby excluded empty/stale tables. Permanent public tables remain
-- discoverable and returning members can find private tables they played at.
create or replace function public.poker_list_rooms(p_user uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 with recent as (
   select p.room_id,count(*)::integer as active
   from public.poker_room_presence p join public.poker_rooms r on r.id=p.room_id
   where p.seen_at>now()-interval '75 seconds' and p.user_id=any(r.members)
   group by p.room_id
 ), candidates as (
   select r.*,coalesce(p.active,0) as active,
    case when r.state->'hand' is null or r.state->'hand'='null'::jsonb then 'waiting'
     when r.state->'hand'->>'street'='showdown' then 'between hands'
     when r.permanent and coalesce(p.active,0)=0 then 'waiting'
     else 'playing' end as status
   from public.poker_rooms r left join recent p on p.room_id=r.id
   where r.permanent or r.updated_at>now()-interval '24 hours'
 )
 select jsonb_build_object(
 'publicRooms',coalesce((
  select jsonb_agg(to_jsonb(t)) from (
   select r.code,r.active as players,r.status,r.permanent
   from candidates r
   where r.visibility='public' and r.active<6 and r.status<>'playing'
     and (r.permanent or r.active>0)
     and not(p_user=any(r.members))
     and not(r.permanent and coalesce(r.state->'balances' ? p_user::text,false))
   order by r.active desc,r.updated_at desc limit 30
  ) t
 ),'[]'::jsonb),
 'myRooms',coalesce((
  select jsonb_agg(to_jsonb(t)) from (
   select r.code,r.active as players,r.visibility,r.status,r.permanent,
    case when r.permanent then r.state->'balances'->p_user::text else null end as balance,
    p_user=any(r.members) as seated
   from candidates r
   where p_user=any(r.members) or (r.permanent and coalesce(r.state->'balances' ? p_user::text,false))
   order by (p_user=any(r.members)) desc,r.permanent desc,r.updated_at desc
  ) t
 ),'[]'::jsonb));
$$;
revoke execute on function public.poker_list_rooms(uuid) from public,anon,authenticated;
grant execute on function public.poker_list_rooms(uuid) to service_role;
