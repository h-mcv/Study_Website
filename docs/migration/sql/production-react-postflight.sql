-- Catalog-only verification after compatibility SQL, before transaction commit.
do $postflight$
declare signature text; role_name text; privilege_name text;
begin
 foreach signature in array array['public.save_study_state(uuid,jsonb,timestamptz)','public.study_find_chat_user(text)','public.study_move_ultimate(uuid,timestamptz,integer,integer)','public.study_game_leaderboard(text)','public.study_publish_game_score(text,timestamptz)'] loop
  if to_regprocedure(signature) is null then raise exception 'Missing required account RPC: %',signature;end if;
  if not has_function_privilege('authenticated',signature,'EXECUTE') or has_function_privilege('anon',signature,'EXECUTE') then raise exception 'Incorrect account RPC grants: %',signature;end if;
 end loop;
 signature:='public.admin_patch_study_state(uuid,timestamptz,jsonb)';
 if to_regprocedure(signature) is null then raise exception 'Missing admin patch RPC';end if;
 if not has_function_privilege('service_role',signature,'EXECUTE') or has_function_privilege('authenticated',signature,'EXECUTE') or has_function_privilege('anon',signature,'EXECUTE') then raise exception 'Incorrect admin RPC grants';end if;
 if not exists(select 1 from pg_class c where c.oid=to_regclass('public.exam_paper_answers') and c.relrowsecurity) or (select count(*) from pg_policies where schemaname='public' and tablename='exam_paper_answers')<>4 then raise exception 'Paper owner policies missing';end if;
 foreach privilege_name in array array['SELECT','INSERT','UPDATE','DELETE'] loop
  if not has_table_privilege('authenticated','public.exam_paper_answers',privilege_name) or has_table_privilege('anon','public.exam_paper_answers',privilege_name) then raise exception 'Incorrect paper privileges: %',privilege_name;end if;
 end loop;
 if not has_column_privilege('authenticated','public.community_reports','reporter_id','INSERT') or not has_column_privilege('authenticated','public.community_reports','deck_row_id','INSERT') or has_column_privilege('authenticated','public.community_reports','id','INSERT') or has_any_column_privilege('authenticated','public.community_reports','SELECT') or has_any_column_privilege('anon','public.community_reports','INSERT') then raise exception 'Incorrect report privileges';end if;
 if not exists(select 1 from pg_trigger where tgrelid='public.game_scores'::regclass and tgname='game_scores_keep_best' and not tgisinternal and tgenabled in ('O','A')) or exists(select 1 from pg_trigger where tgrelid='public.game_scores'::regclass and tgname='study_guard_game_score' and not tgisinternal) then raise exception 'Legacy score compatibility was lost';end if;
 if not exists(select 1 from pg_trigger where tgrelid='public.game_matches'::regclass and tgname='study_guard_ultimate_move' and not tgisinternal and tgenabled in ('O','A')) then raise exception 'Verified game move guard missing';end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p') and exists(select 1 from unnest(array['anon','authenticated']) rr(role_name) cross join unnest(array['TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) pp(privilege_name) where has_table_privilege(rr.role_name,c.oid,pp.privilege_name))) then raise exception 'Excess browser maintenance privileges remain';end if;
end
$postflight$;
