-- Install the revision-checked save function before deploying updated clients.
create or replace function public.save_study_state(p_user_id uuid, p_state jsonb, p_expected_updated_at timestamptz)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_revision timestamptz;
begin
  if v_uid is null or v_uid is distinct from p_user_id or p_state is null then raise exception 'Invalid account or study data'; end if;
  if p_expected_updated_at is null then
    insert into public.study_state (user_id, state) values (v_uid, p_state)
      on conflict (user_id) do nothing returning updated_at into v_revision;
  else
    update public.study_state set state = p_state
      where user_id = v_uid and updated_at = p_expected_updated_at
      returning updated_at into v_revision;
  end if;
  return v_revision;
end $$;
revoke all on function public.save_study_state(uuid, jsonb, timestamptz) from public, anon;
grant execute on function public.save_study_state(uuid, jsonb, timestamptz) to authenticated;
