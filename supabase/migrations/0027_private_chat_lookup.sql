-- React chat only needs exact lookup, not the legacy partial email directory.
-- Do not remove the legacy RPC until all legacy clients are retired.
create or replace function public.study_find_chat_user(p_query text)
returns table(user_id uuid, name text)
language sql stable security definer set search_path = ''
as $$
  select u.id,
    coalesce(nullif(trim(concat_ws(' ',s.state->'settings'->>'firstName',s.state->'settings'->>'lastName')),''),'Student')
  from auth.users u
  left join public.study_state s on s.user_id = u.id
  where auth.uid() is not null and u.id <> auth.uid()
    and length(trim(p_query)) between 3 and 254
    and (lower(u.email) = lower(trim(p_query))
      or lower(trim(concat_ws(' ',s.state->'settings'->>'firstName',s.state->'settings'->>'lastName'))) = lower(trim(p_query)))
  order by u.id limit 8;
$$;
revoke all on function public.study_find_chat_user(text) from public, anon;
grant execute on function public.study_find_chat_user(text) to authenticated;
