-- Run only against the staging database, as postgres. No persistent fixture.
begin;
do $$
declare
 fixture uuid:=gen_random_uuid();
 base timestamptz;
 saved timestamptz;
 state_before jsonb:='{"settings":{"theme":"light"},"tasks":[{"id":"fixture-task"}],"untouched":"retained"}'::jsonb;
 state_after jsonb;
 backup_count int;
begin
 if has_function_privilege('anon','public.admin_patch_study_state(uuid,timestamptz,jsonb)','execute')
 or has_function_privilege('authenticated','public.admin_patch_study_state(uuid,timestamptz,jsonb)','execute')
 or not has_function_privilege('service_role','public.admin_patch_study_state(uuid,timestamptz,jsonb)','execute') then
  raise exception 'Incorrect admin RPC grants';
 end if;
 insert into auth.users(id,email,aud,role,created_at,updated_at)
 values(fixture,'admin-patch-fixture-'||fixture::text||'@example.test','authenticated','authenticated',now(),now());
 insert into public.study_state(user_id,state) values(fixture,state_before) returning updated_at into base;
 execute 'set local role service_role';
 saved:=public.admin_patch_study_state(fixture,base,'{"settings":{"theme":"dark"}}');
 if saved is null or saved<=base then raise exception 'Revision not advanced'; end if;
 if public.admin_patch_study_state(fixture,base,'{"settings":{"theme":"stale"}}') is not null then raise exception 'Stale patch accepted'; end if;
 begin
  perform public.admin_patch_study_state(fixture,saved,'{"tasks":"wrong type"}');
  raise exception 'Invalid type accepted';
 exception when invalid_parameter_value then null;
 end;
 begin
  perform public.admin_patch_study_state(fixture,saved,'{"settings":{"theme":"dark"},"tasks":[]}');
  raise exception 'Multiple fields accepted';
 exception when invalid_parameter_value then null;
 end;
 execute 'reset role';
 select state into state_after from public.study_state where user_id=fixture;
 if state_after is distinct from state_before||'{"settings":{"theme":"dark"}}'::jsonb then raise exception 'Unrelated data changed'; end if;
 select count(*) into backup_count from public.study_state_history where user_id=fixture and state=state_before;
 if backup_count<>1 then raise exception 'Backup was not written exactly once'; end if;
end $$;
select 'pass: service-only execute, exact revision, type safety, one atomic backup, unrelated fields retained; synthetic transaction rolled back' as result;
rollback;
