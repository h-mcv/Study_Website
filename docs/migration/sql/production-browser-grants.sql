-- Release-only candidate: reviewed 2026-12-10 on PostgreSQL 17.
-- Apply only to the explicitly selected, approved database, after rechecking
-- catalog metadata. Preserves application DML, policies, rows and server roles.
-- This block is atomic; never use CASCADE. No automatic production migration.
do $study_grants$
declare
  allowed text[] := array[
    'ai_usage_daily','announcements','chat_invites','chat_messages','chat_room_members','chat_rooms',
    'closet_catalog','coin_earn_log','community_decks','community_reports','course_spec_cache',
    'edge_request_budgets','exam_paper_answers','exam_question_attempts','exam_questions',
    'exam_topic_index','exam_topic_scan_log','feature_events','game_invites','game_matches','game_scores',
    'shared_flashcard_sets','spotify_tokens','study_feature_requests','study_feature_votes',
    'study_state','study_state_history','user_public_stats','user_unlocks','user_wallet',
    'watch_pairing_codes','watch_tokens'
  ];
  t record; r text; p text;
  dml text[] := array['SELECT','INSERT','UPDATE','DELETE'];
  excess text[] := array['TRUNCATE','REFERENCES','TRIGGER','MAINTAIN'];
  before_dml boolean[]; after_dml boolean[];
  before_server boolean[]; after_server boolean[];
begin
  if current_setting('server_version_num')::integer < 170000 then
    raise exception 'Re-review MAINTAIN privilege support on this server';
  end if;
  if to_regclass('public.study_state') is null or to_regclass('public.study_state_history') is null then
    raise exception 'Expected study state schema is missing';
  end if;
  if exists (
    select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind in ('r','p') and not(c.relname=any(allowed))
      and exists(select 1 from unnest(array['anon','authenticated']) rr(role_name)
        cross join unnest(excess) pp(privilege_name)
        where has_table_privilege(rr.role_name,c.oid,pp.privilege_name))
  ) then raise exception 'Unreviewed table has excess browser-role privileges'; end if;
  for t in
    select c.oid,c.relname,c.relrowsecurity from pg_class c
      join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind in ('r','p') and c.relname=any(allowed)
    order by c.relname
  loop
    if not t.relrowsecurity then raise exception 'RLS missing on %',t.relname; end if;
    before_dml:=array(select has_table_privilege(rr.role_name,t.oid,pp.privilege_name)
      from unnest(array['anon','authenticated','service_role']) with ordinality rr(role_name,ri)
      cross join unnest(dml) with ordinality pp(privilege_name,pi) order by ri,pi);
    before_server:=array(select has_table_privilege('service_role',t.oid,pp.privilege_name)
      from unnest(excess) with ordinality pp(privilege_name,pi) order by pi);
    execute format('revoke truncate, references, trigger, maintain on table public.%I from anon, authenticated restrict',t.relname);
    foreach r in array array['anon','authenticated'] loop
      foreach p in array excess loop
        if has_table_privilege(r,t.oid,p) then
          raise exception 'Inherited or unexpected privilege % for % on %',p,r,t.relname;
        end if;
      end loop;
      if exists(select 1 from pg_attribute a where a.attrelid=t.oid and a.attnum>0 and not a.attisdropped
        and has_column_privilege(r,t.oid,a.attnum,'REFERENCES')) then
        raise exception 'Unreviewed column REFERENCES grant on %',t.relname;
      end if;
    end loop;
    after_dml:=array(select has_table_privilege(rr.role_name,t.oid,pp.privilege_name)
      from unnest(array['anon','authenticated','service_role']) with ordinality rr(role_name,ri)
      cross join unnest(dml) with ordinality pp(privilege_name,pi) order by ri,pi);
    after_server:=array(select has_table_privilege('service_role',t.oid,pp.privilege_name)
      from unnest(excess) with ordinality pp(privilege_name,pi) order by pi);
    if before_dml is distinct from after_dml or before_server is distinct from after_server then
      raise exception 'Application or server grants changed unexpectedly on %',t.relname;
    end if;
  end loop;
end
$study_grants$;
