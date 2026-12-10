-- Privileged admin edits use a reviewed existing key, exact revision and atomic
-- backup. The admin Edge Function remains responsible for its two auth gates.
-- Staging may lack explicit service-role data grants despite BYPASSRLS.
grant select, update on public.study_state to service_role;
grant insert on public.study_state_history to service_role;

create or replace function public.admin_patch_study_state(
 p_user_id uuid, p_expected_updated_at timestamptz, p_patch jsonb
) returns timestamptz
language plpgsql security invoker set search_path = ''
as $$
declare
 v_previous jsonb;
 v_revision timestamptz;
 v_next jsonb;
 v_key text;
 v_count integer;
 v_saved timestamptz;
begin
 if current_user <> 'service_role' then
  raise exception 'Service authorization required' using errcode = '42501';
 end if;
 if p_user_id is null or p_expected_updated_at is null or p_patch is null
   or jsonb_typeof(p_patch) <> 'object' then
  raise exception 'Invalid reviewed patch' using errcode = '22023';
 end if;
 select count(*), min(key) into v_count, v_key from jsonb_object_keys(p_patch) as keys(key);
 if v_count <> 1 or v_key in ('__proto__','prototype','constructor') then
  raise exception 'Edit exactly one existing study field' using errcode = '22023';
 end if;
 select state, updated_at into v_previous, v_revision
   from public.study_state where user_id = p_user_id for update;
 if not found or v_revision is distinct from p_expected_updated_at then return null; end if;
 if jsonb_typeof(v_previous) <> 'object' or jsonb_typeof(v_previous->'settings') is distinct from 'object'
   or not (v_previous ? v_key)
   or jsonb_typeof(v_previous->v_key) is distinct from jsonb_typeof(p_patch->v_key) then
  raise exception 'Existing study field or type changed' using errcode = '22023';
 end if;
 v_next := v_previous || p_patch;
 if v_next = v_previous then raise exception 'No change to save' using errcode = '22023'; end if;
 insert into public.study_state_history(user_id,state,snapshotted_at)
   values (p_user_id,v_previous,clock_timestamp());
 update public.study_state set state=v_next
   where user_id=p_user_id and updated_at=p_expected_updated_at
   returning updated_at into v_saved;
 if v_saved is null or v_saved <= p_expected_updated_at then
  raise exception 'Study revision was not advanced' using errcode = '40001';
 end if;
 return v_saved;
end
$$;
revoke all on function public.admin_patch_study_state(uuid,timestamptz,jsonb) from public, anon, authenticated;
grant execute on function public.admin_patch_study_state(uuid,timestamptz,jsonb) to service_role;
