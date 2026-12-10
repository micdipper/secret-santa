-- Collaudo della SCORTA DI ANNAFFIATE BONUS (supabase/migrations/20261204170000_albero_bonus_scorta.sql).
-- Si esegue come postgres (execute_sql). Finisce SEMPRE con un errore voluto ("RISULTATI: ...") che annulla tutto: non lascia dati.
-- Ogni riga dice true o false; "!! NULL" = il controllo non ha potuto rispondere (da guardare).
do $$
declare
  r text := '';
  u1 uuid := gen_random_uuid(); u2 uuid := gen_random_uuid(); u3 uuid := gen_random_uuid(); u4 uuid := gen_random_uuid();
  g uuid; m1 uuid; m2 uuid; m3 uuid; m4 uuid;
  j jsonb; msg text;
begin
  perform set_config('giochi.ora_finta', '2026-12-01 12:00:00+01', true);   -- il gruppo nasce il 1/12: giochi dall'8° (3/12) al 25° (20/12)
  insert into auth.users (id, instance_id, aud, role, email) select x, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x || '@test.bonus.local' from unnest(array[u1, u2, u3, u4]) x;
  insert into public.groups (name, exchange_date, organizer_id) values ('Test bonus scorta', '2026-12-20', u1) returning id into g;
  insert into public.group_members (group_id, display_name, user_id, joined_at) values (g, 'Uno', u1, now()) returning id into m1;
  insert into public.group_members (group_id, display_name, user_id, joined_at) values (g, 'Due', u2, now()) returning id into m2;
  insert into public.group_members (group_id, display_name, user_id, joined_at) values (g, 'Tre', u3, now()) returning id into m3;
  insert into public.group_members (group_id, display_name, user_id, joined_at) values (g, 'Quattro', u4, now()) returning id into m4;
  insert into public.quiz_results (group_id, user_id, punteggio_impegno, punteggio_esigenza, profilo) select g, x, 1, 1, 'BONUS' from unnest(array[u1, u2, u3]) x;
  insert into public.moodboard_items (member_id, kind) values (m1, 'toppa'), (m2, 'toppa'), (m3, 'toppa'), (m4, 'toppa');
  insert into public.game_runs (group_id, member_id, game, tentativo, seme, started_at, finished_at, score) values
    (g, m1, 8, 1, 1, '2026-12-03 11:00+01', '2026-12-03 11:01+01', 300),
    (g, m2, 8, 1, 1, '2026-12-03 12:00+01', '2026-12-03 12:01+01', 200),
    (g, m3, 8, 1, 1, '2026-12-03 13:00+01', '2026-12-03 13:01+01', 100),
    (g, m4, 8, 1, 1, '2026-12-03 14:00+01', '2026-12-03 14:01+01', 50);
  insert into public.game_runs (group_id, member_id, game, tentativo, seme, started_at, finished_at, score) values
    (g, m1, 9, 1, 1, '2026-12-04 11:00+01', '2026-12-04 11:01+01', 300),
    (g, m2, 9, 1, 1, '2026-12-04 12:00+01', '2026-12-04 12:01+01', 200),
    (g, m3, 9, 1, 1, '2026-12-04 13:00+01', '2026-12-04 13:01+01', 100),
    (g, m4, 9, 1, 1, '2026-12-04 14:00+01', '2026-12-04 14:01+01', 50);
  perform set_config('giochi.ora_finta', '2026-12-18 12:00:00+01', true);
  -- 1) albero NON ancora sbloccato (manca il sondaggio di Quattro): le bonus si ricevono lo stesso, in scorta
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u1)::text, true);
  j := public.riscuoti_doni(g, 8);
  r := r || coalesce(E'\n1a il 1° riceve 3 bonus anche con l''albero bloccato: ' || ((j ->> 'bonus') = '3'), E'\n!! NULL: 1a il 1° riceve 3 bonus anche ');
  r := r || coalesce(E'\n1b la scorta è 3: ' || (private.bonus_rimasti(m1) = 3), E'\n!! NULL: 1b la scorta è 3');
  r := r || coalesce(E'\n1c get_albero la mostra: ' || ((public.get_albero(g) #>> '{albero,bonus_annaffiate}') = '3'), E'\n!! NULL: 1c get_albero la mostra');
  begin perform public.annaffia(g); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || coalesce(E'\n1d da bloccato non si annaffia nemmeno con la scorta: ' || (msg like '%non è ancora sbloccato%'), E'\n!! NULL: 1d da bloccato non si annaffia');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u2)::text, true);
  j := public.riscuoti_doni(g, 8);
  r := r || coalesce(E'\n1e il 2° riceve 2: ' || ((j ->> 'bonus') = '2' and private.bonus_rimasti(m2) = 2), E'\n!! NULL: 1e il 2° riceve 2');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u3)::text, true);
  j := public.riscuoti_doni(g, 8);
  r := r || coalesce(E'\n1f il 3° riceve 1: ' || ((j ->> 'bonus') = '1' and private.bonus_rimasti(m3) = 1), E'\n!! NULL: 1f il 3° riceve 1');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u4)::text, true);
  j := public.riscuoti_doni(g, 8);
  r := r || coalesce(E'\n1g il 4° nessuna bonus: ' || ((j ->> 'bonus') = '0' and private.bonus_rimasti(m4) = 0), E'\n!! NULL: 1g il 4° nessuna bonus');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u1)::text, true);
  perform public.riscuoti_doni(g, 8);
  r := r || coalesce(E'\n1h riscuotere due volte non raddoppia la scorta: ' || (private.bonus_rimasti(m1) = 3), E'\n!! NULL: 1h riscuotere due volte non ra');
  -- 2) sbloccato: le due del giorno, poi la scorta (ogni bonus vale metà)
  insert into public.quiz_results (group_id, user_id, punteggio_impegno, punteggio_esigenza, profilo) values (g, u4, 1, 1, 'BONUS');
  perform public.annaffia(g); perform public.annaffia(g);
  r := r || coalesce(E'\n2a due del giorno: crescita 2/80: ' || ((select crescita from public.albero where group_id = g) = 0.025), E'\n!! NULL: 2a due del giorno: crescita 2/');
  j := public.annaffia(g);
  r := r || coalesce(E'\n2b la terza usa una bonus: scorta 2, annaffiate_oggi resta 2: ' || ((j ->> 'bonus_annaffiate') = '2' and (j ->> 'annaffiate_oggi') = '2'), E'\n!! NULL: 2b la terza usa una bonus: sco');
  r := r || coalesce(E'\n2c vale metà (1/160): crescita 0.03125: ' || ((select crescita from public.albero where group_id = g) = 0.03125), E'\n!! NULL: 2c vale metà (1/160): crescita');
  r := r || coalesce(E'\n2d riga bonus: ordine 0, bonus, valore 1/160: ' || (exists (select 1 from public.albero_annaffiate where member_id = m1 and bonus and ordine = 0 and valore = round(1.0 / 160, 8))), E'\n!! NULL: 2d riga bonus: ordine 0, bonus');
  perform public.annaffia(g); perform public.annaffia(g);
  r := r || coalesce(E'\n2e finita la scorta: 0: ' || (private.bonus_rimasti(m1) = 0), E'\n!! NULL: 2e finita la scorta: 0');
  begin perform public.annaffia(g); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || coalesce(E'\n2f senza scorta la prossima no: ' || (msg like '%due annaffiate di oggi%'), E'\n!! NULL: 2f senza scorta la prossima no');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u4)::text, true);
  perform public.annaffia(g); perform public.annaffia(g);
  begin perform public.annaffia(g); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || coalesce(E'\n2g chi non ha scorta: dopo le due del giorno niente: ' || (msg like '%due annaffiate di oggi%'), E'\n!! NULL: 2g chi non ha scorta: dopo le ');
  -- 3) il giorno dopo: le due del giorno NON si accumulano, le bonus sì (Due non ha annaffiato il 18 e ha ancora 2 in scorta)
  perform set_config('giochi.ora_finta', '2026-12-19 12:00:00+01', true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u2)::text, true);
  perform public.annaffia(g); perform public.annaffia(g); perform public.annaffia(g); perform public.annaffia(g);
  r := r || coalesce(E'\n3a due del giorno + 2 bonus = 4 annaffiate, non 6: ' || ((select count(*) from public.albero_annaffiate where member_id = m2) = 4 and private.bonus_rimasti(m2) = 0), E'\n!! NULL: 3a due del giorno + 2 bonus = ');
  begin perform public.annaffia(g); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || coalesce(E'\n3b la quinta no: ' || (msg like '%due annaffiate di oggi%'), E'\n!! NULL: 3b la quinta no');
  perform set_config('giochi.ora_finta', '2026-12-20 12:00:00+01', true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u3)::text, true);
  perform public.annaffia(g); perform public.annaffia(g);
  j := public.annaffia(g);
  r := r || coalesce(E'\n3c Tre: le due, poi la sua unica bonus: ' || ((j ->> 'bonus_annaffiate') = '0'), E'\n!! NULL: 3c Tre: le due, poi la sua uni');
  begin perform public.annaffia(g); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || coalesce(E'\n3d poi basta: ' || (msg like '%due annaffiate di oggi%'), E'\n!! NULL: 3d poi basta');
  -- 4) albero già cresciuto: nessuna bonus in più, né annaffiate
  update public.albero set crescita = 1, finito_il = now() where group_id = g;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u3)::text, true);
  j := public.riscuoti_doni(g, 9);
  r := r || coalesce(E'\n4a il 3° del gioco 9 riceve le cose ma 0 bonus: ' || ((j ->> 'posizione') = '3' and (j ->> 'bonus') = '0' and private.bonus_rimasti(m3) = 0), E'\n!! NULL: 4a il 3° del gioco 9 riceve le');
  r := r || coalesce(E'\n4b riceve comunque qualcosa nello scatolone: ' || (jsonb_array_length(j -> 'oggetti') >= 1), E'\n!! NULL: 4b riceve comunque qualcosa ne');
  begin perform public.annaffia(g); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || coalesce(E'\n4c non si annaffia più: ' || (msg like '%già cresciuto%'), E'\n!! NULL: 4c non si annaffia più');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u1)::text, true);
  j := public.riscuoti_doni(g, 9);
  r := r || coalesce(E'\n4d anche il 1° del gioco 9: 0 bonus: ' || ((j ->> 'bonus') = '0' and private.bonus_rimasti(m1) = 0), E'\n!! NULL: 4d anche il 1° del gioco 9: 0 ');
  -- 5) pulizia
  delete from public.groups where id = g;
  r := r || coalesce(E'\n5a sparisce tutto: ' || (not exists (select 1 from public.albero_doni where group_id = g) and not exists (select 1 from public.albero_annaffiate where group_id = g)), E'\n!! NULL: 5a sparisce tutto');
  raise exception 'RISULTATI: %', r;
end $$;
