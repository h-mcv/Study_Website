-- Preserve the existing legacy board shape and enforce legal moves for both
-- legacy direct UPDATE and the new revision-checked RPC. Staging first.
create or replace function public.study_tic_result(p_cells text[])
returns text language plpgsql immutable set search_path = '' as $$
declare line integer[]; a text;
begin
  if coalesce(array_length(p_cells,1),0)<>9 then raise exception 'Invalid board';end if;
  foreach line slice 1 in array array[[1,2,3],[4,5,6],[7,8,9],[1,4,7],[2,5,8],[3,6,9],[1,5,9],[3,5,7]] loop
    a:=p_cells[line[1]];
    if a in ('x','o') and a=p_cells[line[2]] and a=p_cells[line[3]] then return a;end if;
  end loop;
  if array_position(p_cells,null::text) is null then return 'draw';end if;
  return null;
end $$;

create or replace function public.study_ultimate_transition(p_board jsonb,p_turn text,p_big integer,p_small integer)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare cells text[]; results text[]; next_big integer; i integer; result text; nx integer; no integer;
begin
  if p_turn not in ('x','o') or p_turn is null or p_big is null or p_small is null
    or p_big not between 0 and 8 or p_small not between 0 and 8 then raise exception 'Invalid move';end if;
  if p_board='{}'::jsonb then
    cells:=array_fill(null::text,array[81]); next_big:=null;
  else
    if jsonb_typeof(p_board) is distinct from 'object' or jsonb_typeof(p_board->'cells') is distinct from 'array' then raise exception 'Invalid board';end if;
    if jsonb_array_length(p_board->'cells')<>81 or exists(select from jsonb_array_elements(p_board->'cells') e where e not in ('null'::jsonb,'"x"'::jsonb,'"o"'::jsonb)) then raise exception 'Invalid board cells';end if;
    select array_agg(v order by ord) into cells from jsonb_array_elements_text(p_board->'cells') with ordinality as x(v,ord);
    if p_board->'nextBig' is null or p_board->'nextBig'='null'::jsonb then next_big:=null;
    elsif jsonb_typeof(p_board->'nextBig')='number' and p_board->>'nextBig' ~ '^[0-8]$' then next_big:=(p_board->>'nextBig')::integer;
    else raise exception 'Invalid target board';end if;
  end if;
  select count(*) filter(where c='x'),count(*) filter(where c='o') into nx,no from unnest(cells) c;
  if not ((p_turn='x' and nx=no) or (p_turn='o' and nx=no+1)) then raise exception 'Invalid turn';end if;
  results:=array_fill(null::text,array[9]);
  for i in 0..8 loop results[i+1]:=public.study_tic_result(cells[(i*9+1):(i*9+9)]);end loop;
  if public.study_tic_result(array_replace(results,'draw',null::text)) in ('x','o') or array_position(results,null::text) is null then raise exception 'Match finished';end if;
  if results[p_big+1] is not null or (next_big is not null and results[next_big+1] is null and next_big<>p_big) or cells[p_big*9+p_small+1] is not null then raise exception 'Illegal move';end if;
  cells[p_big*9+p_small+1]:=p_turn;
  results[p_big+1]:=public.study_tic_result(cells[(p_big*9+1):(p_big*9+9)]);
  result:=public.study_tic_result(array_replace(results,'draw',null::text));
  if result not in ('x','o') or result is null then result:=case when array_position(results,null::text) is null then 'draw' else 'active' end;
  else result:=result||'_won';end if;
  return jsonb_build_object('board',jsonb_build_object('cells',to_jsonb(cells),'nextBig',case when results[p_small+1] is null then p_small else null end),'turn',case when p_turn='x' then 'o' else 'x' end,'status',result);
end $$;

create or replace function public.study_guard_ultimate_move()
returns trigger language plpgsql security definer set search_path = '' as $$
declare actor uuid:=auth.uid(); old_cells jsonb; new_cells jsonb; changed integer; changed_index integer; expected jsonb;
begin
  if actor is null then return new;end if;
  if old.game_type<>'ultimate_ttt' or new.game_type<>old.game_type or new.player_x<>old.player_x or new.player_o<>old.player_o or new.id<>old.id then raise exception 'Invalid match';end if;
  if old.status<>'active' or not ((old.turn='x' and old.player_x=actor) or (old.turn='o' and old.player_o=actor)) then raise exception 'Not your turn';end if;
  old_cells:=case when old.board='{}'::jsonb then to_jsonb(array_fill(null::text,array[81])) else old.board->'cells' end;
  new_cells:=new.board->'cells';
  if jsonb_typeof(old_cells) is distinct from 'array' or jsonb_typeof(new_cells) is distinct from 'array' then raise exception 'Invalid board';end if;
  if jsonb_array_length(old_cells)<>81 or jsonb_array_length(new_cells)<>81 then raise exception 'Invalid board';end if;
  select count(*),min(n) into changed,changed_index from generate_series(0,80) n where old_cells->n is distinct from new_cells->n;
  if changed<>1 then raise exception 'Exactly one move required';end if;
  expected:=public.study_ultimate_transition(old.board,old.turn,changed_index/9,changed_index%9);
  if new.board is distinct from expected->'board' or new.turn is distinct from expected->>'turn' or new.status is distinct from expected->>'status' then raise exception 'Invalid move receipt';end if;
  new.updated_at:=greatest(clock_timestamp(),old.updated_at+interval '1 microsecond');
  return new;
end $$;
drop trigger if exists study_guard_ultimate_move on public.game_matches;
create trigger study_guard_ultimate_move before update on public.game_matches for each row execute function public.study_guard_ultimate_move();

create or replace function public.study_move_ultimate(p_match_id uuid,p_expected_revision timestamptz,p_big integer,p_small integer)
returns public.game_matches language plpgsql security definer set search_path = '' as $$
declare actor uuid:=auth.uid(); m public.game_matches; expected jsonb;
begin
  if actor is null then raise exception 'Sign in required';end if;
  select * into m from public.game_matches where id=p_match_id and (player_x=actor or player_o=actor) for update;
  if not found or m.game_type<>'ultimate_ttt' or m.status<>'active' or m.updated_at is distinct from p_expected_revision
    or not ((m.turn='x' and m.player_x=actor) or (m.turn='o' and m.player_o=actor)) then raise exception 'Match changed or not your turn';end if;
  expected:=public.study_ultimate_transition(m.board,m.turn,p_big,p_small);
  update public.game_matches set board=expected->'board',turn=expected->>'turn',status=expected->>'status' where id=m.id returning * into m;
  return m;
end $$;
revoke all on function public.study_tic_result(text[]) from public,anon,authenticated;
revoke all on function public.study_ultimate_transition(jsonb,text,integer,integer) from public,anon,authenticated;
revoke all on function public.study_guard_ultimate_move() from public,anon,authenticated;
revoke all on function public.study_move_ultimate(uuid,timestamptz,integer,integer) from public,anon;
grant execute on function public.study_move_ultimate(uuid,timestamptz,integer,integer) to authenticated;
