create table public.study_feature_requests (
    id uuid primary key default gen_random_uuid(),
    owner_id uuid references auth.users(id) on delete set null,
    title text not null check (char_length(btrim(title)) between 5 and 90),
    detail text not null check (char_length(btrim(detail)) between 10 and 500),
    status text not null default 'pending' check (status in ('pending', 'published', 'declined')),
    created_at timestamptz not null default now()
);
create index study_feature_requests_owner_idx on public.study_feature_requests (owner_id, created_at desc);

create table public.study_feature_votes (
    request_id uuid not null references public.study_feature_requests(id) on delete cascade,
    voter_id uuid not null references auth.users(id) on delete cascade,
    primary key (request_id, voter_id)
);

alter table public.study_feature_requests enable row level security;
alter table public.study_feature_votes enable row level security;
revoke all on public.study_feature_requests, public.study_feature_votes from anon, authenticated;
grant select, update on public.study_feature_requests to service_role;

-- Return only the public fields and aggregate vote count, with an optional flag
-- for the caller's own vote. Voter and author IDs never reach the browser.
create function public.list_study_feature_requests()
returns table (id uuid, title text, detail text, votes bigint, voted boolean)
language sql stable security definer set search_path = ''
as $$
    select r.id, r.title, r.detail, count(v.request_id), coalesce(bool_or(v.voter_id = auth.uid()), false)
    from public.study_feature_requests r
    left join public.study_feature_votes v on v.request_id = r.id
    where r.status = 'published'
    group by r.id
    order by count(v.request_id) desc, r.created_at desc
    limit 100;
$$;

create function public.submit_study_feature_request(p_title text, p_detail text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
    caller uuid := auth.uid();
begin
    if caller is null then raise exception 'Sign in to suggest a feature.' using errcode = '42501'; end if;
    perform pg_advisory_xact_lock(hashtextextended(caller::text, 4024));
    if (select count(*) from public.study_feature_requests where owner_id = caller and created_at > now() - interval '24 hours') >= 3 then
        raise exception 'You can submit up to 3 suggestions each day.';
    end if;
    insert into public.study_feature_requests(owner_id,title,detail)
    values (caller,btrim(p_title),btrim(p_detail));
end;
$$;

create function public.set_study_feature_vote(p_id uuid, p_voted boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
    caller uuid := auth.uid();
begin
    if caller is null then raise exception 'Sign in to vote.' using errcode = '42501'; end if;
    if not exists (select 1 from public.study_feature_requests where id = p_id and status = 'published' for share) then
        raise exception 'This suggestion is unavailable.';
    end if;
    if p_voted then
        insert into public.study_feature_votes(request_id,voter_id) values(p_id,caller) on conflict do nothing;
    else
        delete from public.study_feature_votes where request_id = p_id and voter_id = caller;
    end if;
end;
$$;

revoke execute on function public.list_study_feature_requests() from public;
revoke execute on function public.submit_study_feature_request(text,text) from public, anon;
revoke execute on function public.set_study_feature_vote(uuid,boolean) from public, anon;
grant execute on function public.list_study_feature_requests() to anon, authenticated;
grant execute on function public.submit_study_feature_request(text,text),public.set_study_feature_vote(uuid,boolean) to authenticated;
