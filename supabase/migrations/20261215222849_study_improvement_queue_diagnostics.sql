alter table public.study_improvement_queue add column if not exists surface text not null default 'other' check (surface in ('dashboard','maths-helper','university-tools','cao-planner','study','flashcards','past-papers','classes','tools','timetable','account-preview','tests-and-exams','games','study-planner','mobile','other'));
grant insert(surface) on public.study_improvement_queue to authenticated;
create or replace function study_queue_internal.guard_insert() returns trigger
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); quota int;
begin
 if caller is null or new.owner_id is distinct from caller then raise exception 'Sign in to submit a request' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(caller::text,621215));
 if new.kind='course_research' then
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.course_code,621216));
   if exists(select 1 from public.study_improvement_queue where kind='course_research' and course_code=new.course_code and (status in ('queued','working','awaiting_review') or (status='completed' and updated_at>now()-interval '7 days'))) then return null; end if;
 elsif new.kind='error' and new.signal<>'user-report' and exists(select 1 from public.study_improvement_queue where owner_id=caller and kind='error' and area=new.area and signal=new.signal and surface=new.surface and created_at>now()-interval '1 hour') then return null;
 end if;
 quota:=case new.kind when 'feature' then 3 when 'course_research' then 5 else 12 end;
 if (select count(*) from public.study_improvement_queue where owner_id=caller and kind=new.kind and created_at>now()-interval '24 hours')>=quota then raise exception 'Daily request limit reached'; end if;
 return new;
end $$;
revoke all on function study_queue_internal.guard_insert() from public,anon,authenticated;
create or replace function study_queue_internal.bridge_feature_request() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null and new.owner_id=auth.uid() then
  insert into public.study_improvement_queue(owner_id,kind,area,surface,detail)
  values(new.owner_id,'feature','feedback','other',new.title||E'\n'||new.detail);
 end if;
 return new;
end $$;
revoke all on function study_queue_internal.bridge_feature_request() from public,anon,authenticated;
drop trigger if exists study_queue_bridge_feature on public.study_feature_requests;
create trigger study_queue_bridge_feature after insert on public.study_feature_requests for each row execute function study_queue_internal.bridge_feature_request();

