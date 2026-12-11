-- RELEASE REVIEW ONLY. Not an automatic migration.
-- Existing production game_scores table and game_scores_keep_best trigger must exist.
-- Keep original authenticated owner-scoped upserts until legacy clients retire.
-- Legacy clients can publish self-reported scores before cloud state is saved.
-- React RPC publishes only the exact revision's saved score; neither path proves gameplay.
-- Do not apply 0029 unchanged to production. Recheck catalog and migration history.
begin;
do $$ begin
 if to_regclass('public.game_scores') is null or not exists(select 1 from pg_trigger where tgrelid='public.game_scores'::regclass and tgname='game_scores_keep_best' and not tgisinternal and tgenabled in ('O','A')) then
  raise exception 'Production score table or keep-best trigger differs from reviewed catalog';
 end if;
 if exists(select 1 from pg_trigger where tgrelid='public.game_scores'::regclass and tgname='study_guard_game_score' and not tgisinternal) then
  raise exception 'Unexpected staging guard: review migration history first';
 end if;
end $$;
create index if not exists study_game_scores_rank_idx on public.game_scores(game_id,score desc,user_id);
alter table public.game_scores enable row level security;

create or replace function public.study_saved_game_score(p_state jsonb,p_game text)
returns integer language plpgsql immutable set search_path='' as $$
declare value jsonb; amount numeric;
begin
 if p_game in ('higherlower','snake','2048','simon','whackamole','breakout','flappybird','blockblast','jellybusters','crossyroad') then value:=p_state->'gameHighScores'->p_game;
 elsif p_game in ('solitaire','blackjack','tictactoe','minesweeper','wordle','crossword','connections','ultimatettt','wordassoc') then value:=p_state->'gameWins'->p_game;
 else raise exception 'Unknown game';end if;
 if value is null then return 0;end if;
 if jsonb_typeof(value)<>'number' then raise exception 'Invalid saved score';end if;
 amount:=(value#>>'{}')::numeric;
 if amount<0 or amount>2147483647 or amount<>trunc(amount) then raise exception 'Invalid saved score';end if;
 return amount::integer;
end $$;

create or replace function public.study_game_scores_visible(p_owner uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select from public.study_state s where s.user_id=p_owner and (s.state->'settings'->'gameLbHidden') is distinct from 'true'::jsonb);
$$;
revoke all on function public.study_saved_game_score(jsonb,text) from public,anon,authenticated;
revoke all on function public.study_game_scores_visible(uuid) from public,anon;
grant execute on function public.study_game_scores_visible(uuid) to authenticated;

-- Restrictive read policy also protects against pre-existing permissive SELECT
-- policies when the legacy table exists. No anonymous publication.
drop policy if exists study_game_scores_read on public.game_scores;
create policy study_game_scores_read on public.game_scores for select to authenticated using (public.study_game_scores_visible(user_id));
drop policy if exists study_game_scores_privacy on public.game_scores;
create policy study_game_scores_privacy on public.game_scores as restrictive for select to authenticated using (public.study_game_scores_visible(user_id));
drop policy if exists study_game_scores_insert on public.game_scores;
create policy study_game_scores_insert on public.game_scores for insert to authenticated with check(user_id=auth.uid() and public.study_game_scores_visible(user_id));
drop policy if exists study_game_scores_update on public.game_scores;
create policy study_game_scores_update on public.game_scores for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid() and public.study_game_scores_visible(user_id));
drop policy if exists study_game_scores_delete on public.game_scores;
create policy study_game_scores_delete on public.game_scores for delete to authenticated using(user_id=auth.uid());

-- Existing permissive legacy policies must not bypass owner/visibility checks.
create policy study_game_scores_legacy_insert_guard on public.game_scores as restrictive for insert to authenticated
 with check(user_id=auth.uid() and public.study_game_scores_visible(user_id) and score>0 and game_id in ('higherlower','snake','2048','simon','whackamole','breakout','flappybird','blockblast','jellybusters','crossyroad','solitaire','blackjack','tictactoe','minesweeper','wordle','crossword','connections','ultimatettt','wordassoc'));
create policy study_game_scores_legacy_update_guard on public.game_scores as restrictive for update to authenticated
 using(user_id=auth.uid()) with check(user_id=auth.uid() and public.study_game_scores_visible(user_id) and score>0 and game_id in ('higherlower','snake','2048','simon','whackamole','breakout','flappybird','blockblast','jellybusters','crossyroad','solitaire','blackjack','tictactoe','minesweeper','wordle','crossword','connections','ultimatettt','wordassoc'));
create policy study_game_scores_legacy_delete_guard on public.game_scores as restrictive for delete to authenticated using(user_id=auth.uid());
-- No row trigger requiring prior study-state persistence on the legacy path.
-- The existing revision-checked study writer owns visibility. When the saved
-- account setting hides leaderboards, remove its rows in the same transaction.
create or replace function public.study_clear_hidden_game_scores()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.state->'settings'->'gameLbHidden'='true'::jsonb then delete from public.game_scores where user_id=new.user_id;end if;
 return new;
end $$;
drop trigger if exists study_clear_hidden_game_scores on public.study_state;
create trigger study_clear_hidden_game_scores after insert or update of state on public.study_state for each row execute function public.study_clear_hidden_game_scores();
revoke all on function public.study_clear_hidden_game_scores() from public,anon,authenticated;

create or replace function public.study_game_leaderboard(p_game_id text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); saved jsonb; rev timestamptz; visible boolean; own_score integer; own_rank integer; entries jsonb;
begin
 if actor is null then raise exception 'Sign in required';end if;
 select state,updated_at into saved,rev from public.study_state where user_id=actor;
 if not found then raise exception 'Saved account required';end if;
 perform public.study_saved_game_score(saved,p_game_id);
 visible:=(saved->'settings'->'gameLbHidden') is distinct from 'true'::jsonb;
 select coalesce(jsonb_agg(to_jsonb(top_rows) order by top_rows.score desc,top_rows.user_id),'[]'::jsonb) into entries
 from (select user_id,display_name,score from public.game_scores where game_id=p_game_id and score>0 and public.study_game_scores_visible(user_id) order by score desc,user_id limit 10) top_rows;
 if visible then
  select score into own_score from public.game_scores where game_id=p_game_id and user_id=actor;
  if own_score is not null then select count(*)+1 into own_rank from public.game_scores where game_id=p_game_id and score>own_score and public.study_game_scores_visible(user_id);end if;
 end if;
 return jsonb_build_object('ownerId',actor,'gameId',p_game_id,'visible',visible,'revision',rev,'entries',entries,'ownRank',own_rank,'ownScore',own_score);
end $$;

create or replace function public.study_publish_game_score(p_game_id text,p_expected_revision timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); saved jsonb; rev timestamptz; amount integer; person text;
begin
 if actor is null then raise exception 'Sign in required';end if;
 select state,updated_at into saved,rev from public.study_state where user_id=actor for share;
 if not found or rev is distinct from p_expected_revision or saved->'settings'->'gameLbHidden'='true'::jsonb then raise exception 'Account or visibility changed';end if;
 amount:=public.study_saved_game_score(saved,p_game_id);
 if amount<=0 then raise exception 'No saved score to publish';end if;
 person:=trim(concat_ws(' ',saved->'settings'->>'firstName',saved->'settings'->>'lastName'));
 insert into public.game_scores(user_id,game_id,score,display_name,updated_at)
 values(actor,p_game_id,amount,case when person='' or position('@' in person)>0 then 'Student' else left(person,40) end,clock_timestamp())
 on conflict(user_id,game_id) do update set score=greatest(game_scores.score,excluded.score),display_name=excluded.display_name,updated_at=excluded.updated_at;
 return public.study_game_leaderboard(p_game_id);
end $$;
revoke all on function public.study_game_leaderboard(text) from public,anon;
revoke all on function public.study_publish_game_score(text,timestamptz) from public,anon;
grant execute on function public.study_game_leaderboard(text),public.study_publish_game_score(text,timestamptz) to authenticated;

revoke all on public.game_scores from public,anon,authenticated;
grant select,insert,update,delete on public.game_scores to authenticated;
grant select,insert,update,delete on public.game_scores to service_role;
commit;
