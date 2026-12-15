create schema if not exists study_queue_internal;
revoke all on schema study_queue_internal from public, anon, authenticated;
create table if not exists public.study_improvement_queue (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid default auth.uid() references auth.users(id) on delete set null,
 kind text not null check (kind in ('feature','error','course_research')),
 area text not null check (area in ('dashboard','course','ai','runtime','feedback')),
 course_code text check (course_code ~ '^[A-Z0-9]{3,12}$'),
 signal text check (signal in ('invalid-response','unavailable','rate-limited','render-error','runtime-error','unhandled-rejection','user-report')),
 detail text check (char_length(detail) between 10 and 1000),
 status text not null default 'queued' check (status in ('queued','working','awaiting_review','blocked','completed','rejected')),
 requires_review boolean generated always as (kind='feature') stored,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 resolution text check (char_length(resolution)<=4000),
 review_url text check (review_url is null or review_url ~ '^https://github[.]com/h-mcv/Study_Website/pull/[0-9]+$'),
 check ((kind='course_research' and area='course' and course_code is not null and signal is null and detail is null) or
        (kind='feature' and area in ('dashboard','feedback') and course_code is null and signal is null and detail is not null) or
        (kind='error' and area in ('ai','runtime','dashboard') and course_code is null and signal is not null and ((signal='user-report' and detail is not null) or (signal<>'user-report' and detail is null)))),
 check (kind<>'feature' or status not in ('awaiting_review','completed') or review_url is not null)
);
create index if not exists study_improvement_queue_status_idx on public.study_improvement_queue(status,created_at);
create index if not exists study_improvement_queue_owner_idx on public.study_improvement_queue(owner_id,kind,created_at desc);
create index if not exists study_improvement_queue_course_idx on public.study_improvement_queue(course_code,created_at desc) where kind='course_research';
alter table public.study_improvement_queue enable row level security;
revoke all on public.study_improvement_queue from public,anon,authenticated;
grant insert(kind,area,course_code,signal,detail) on public.study_improvement_queue to authenticated;
grant select,update on public.study_improvement_queue to service_role;
drop policy if exists queue_submit_own on public.study_improvement_queue;
create policy queue_submit_own on public.study_improvement_queue for insert to authenticated with check (owner_id=(select auth.uid()) and status='queued');
create or replace function study_queue_internal.guard_insert() returns trigger
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); quota int;
begin
 if caller is null or new.owner_id is distinct from caller then raise exception 'Sign in to submit a request' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(caller::text,621215));
 if new.kind='course_research' then
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.course_code,621216));
   if exists(select 1 from public.study_improvement_queue where kind='course_research' and course_code=new.course_code and (status in ('queued','working','awaiting_review') or (status='completed' and updated_at>now()-interval '7 days'))) then return null; end if;
 elsif new.kind='error' and new.signal<>'user-report' and exists(select 1 from public.study_improvement_queue where owner_id=caller and kind='error' and area=new.area and signal=new.signal and created_at>now()-interval '1 hour') then return null;
 end if;
 quota:=case new.kind when 'feature' then 3 when 'course_research' then 5 else 12 end;
 if (select count(*) from public.study_improvement_queue where owner_id=caller and kind=new.kind and created_at>now()-interval '24 hours')>=quota then raise exception 'Daily request limit reached'; end if;
 return new;
end $$;
revoke all on function study_queue_internal.guard_insert() from public,anon,authenticated;
drop trigger if exists study_queue_guard on public.study_improvement_queue;
create trigger study_queue_guard before insert on public.study_improvement_queue for each row execute function study_queue_internal.guard_insert();
create or replace function study_queue_internal.touch_update() returns trigger language plpgsql set search_path='' as $$begin new.updated_at:=now(); return new; end$$;
revoke all on function study_queue_internal.touch_update() from public,anon,authenticated;
drop trigger if exists study_queue_touch on public.study_improvement_queue;
create trigger study_queue_touch before update on public.study_improvement_queue for each row execute function study_queue_internal.touch_update();

