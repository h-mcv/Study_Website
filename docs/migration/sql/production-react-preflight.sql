-- Catalog-only release gate; safe to inspect separately in a read-only transaction.
-- Target project identity must be verified outside SQL before running.
do $preflight$
declare signature text; relation text;
begin
 if current_setting('server_version_num')::integer<170000 then raise exception 'Re-review PostgreSQL version';end if;
 foreach relation in array array['study_state','study_state_history','community_reports','community_decks','game_scores','game_matches','announcements','watch_tokens','watch_pairing_codes'] loop
  if not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname=relation and c.relkind in ('r','p') and c.relrowsecurity) then raise exception 'Missing or unprotected legacy relation: %',relation;end if;
 end loop;
 if to_regclass('public.exam_paper_answers') is not null then raise exception 'Paper-answer table already exists; review partial migration before applying';end if;
 foreach signature in array array['public.study_find_chat_user(text)','public.study_move_ultimate(uuid,timestamptz,integer,integer)','public.study_game_leaderboard(text)','public.study_publish_game_score(text,timestamptz)','public.admin_patch_study_state(uuid,timestamptz,jsonb)'] loop
  if to_regprocedure(signature) is not null then raise exception 'Unexpected existing native RPC: %',signature;end if;
 end loop;
 if to_regprocedure('public.save_study_state(uuid,jsonb,timestamptz)') is null then raise exception 'Existing verified writer is missing';end if;
 if not has_function_privilege('authenticated','public.save_study_state(uuid,jsonb,timestamptz)','EXECUTE') or has_function_privilege('anon','public.save_study_state(uuid,jsonb,timestamptz)','EXECUTE') then raise exception 'Existing study writer grants differ';end if;
 if not exists(select 1 from pg_trigger where tgrelid='public.study_state'::regclass and tgname='study_state_revision_clock' and not tgisinternal and tgenabled in ('O','A')) then raise exception 'Study revision trigger missing';end if;
 if not exists(select 1 from pg_trigger where tgrelid='public.game_scores'::regclass and tgname='game_scores_keep_best' and not tgisinternal and tgenabled in ('O','A')) or exists(select 1 from pg_trigger where tgrelid='public.game_scores'::regclass and tgname='study_guard_game_score' and not tgisinternal) then raise exception 'Legacy score trigger contract differs';end if;
 if (select count(*) from information_schema.columns where table_schema='public' and table_name='community_reports')<>4 or not exists(select 1 from information_schema.columns where table_schema='public' and table_name='community_reports' and column_name='id' and data_type='bigint' and identity_generation='ALWAYS') then raise exception 'Legacy report shape differs';end if;
 if (select count(*) from information_schema.columns where table_schema='public' and table_name='study_state_history' and column_name in ('user_id','state','snapshotted_at'))<>3 then raise exception 'Admin backup schema differs';end if;
 if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='announcements' and column_name='payload' and data_type='jsonb') then raise exception 'Announcement action schema missing';end if;
end
$preflight$;
