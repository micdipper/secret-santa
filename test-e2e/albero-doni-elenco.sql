-- Collaudo di riscuoti_tutti_doni (migrazione 20261204180000): riscuote i nuovi e ridà l'elenco completo, in ordine di gioco.
-- Si esegue come postgres (execute_sql). NON lascia dati: finisce SEMPRE con un errore voluto ("RISULTATI ...") che annulla tutto.
do $$
declare
  r text := '';
  u1 uuid := gen_random_uuid(); u2 uuid := gen_random_uuid(); u3 uuid := gen_random_uuid(); u4 uuid := gen_random_uuid();
  g uuid; m1 uuid; m2 uuid; m3 uuid; m4 uuid; j jsonb; n integer;
begin
  perform set_config('giochi.ora_finta', '2026-12-01 12:00:00+01', true);
  insert into auth.users (id, instance_id, aud, role, email) select x, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x || '@test.albero.local' from unnest(array[u1, u2, u3, u4]) x;
  insert into public.groups (name, exchange_date, organizer_id) values ('Test doni', '2026-12-20', u1) returning id into g;
  insert into public.group_members (group_id, display_name, user_id, joined_at) values (g, 'Uno', u1, now()) returning id into m1;
  insert into public.group_members (group_id, display_name, user_id, joined_at) values (g, 'Due', u2, now()) returning id into m2;
  insert into public.group_members (group_id, display_name, user_id, joined_at) values (g, 'Tre', u3, now()) returning id into m3;
  insert into public.group_members (group_id, display_name, user_id, joined_at) values (g, 'Quattro', u4, now()) returning id into m4;
  perform set_config('giochi.ora_finta', '2026-12-18 12:00:00+01', true);
  insert into public.game_runs (group_id, member_id, game, tentativo, seme, started_at, finished_at, score) values
    (g, m1, 8, 1, 1, '2026-12-03 10:00+01', '2026-12-03 10:01+01', 300),
    (g, m2, 8, 1, 1, '2026-12-03 11:00+01', '2026-12-03 11:01+01', 200),
    (g, m2, 9, 1, 1, '2026-12-04 11:00+01', '2026-12-04 11:01+01', 90),
    (g, m3, 8, 1, 1, '2026-12-03 12:00+01', '2026-12-03 12:01+01', 100);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u2)::text, true);
  j := public.riscuoti_tutti_doni(g);
  r := r || E'\nA due giochi, in ordine, con posizione e oggetti: ' || (jsonb_array_length(j) = 2 and (j -> 0 ->> 'gioco') = '8' and (j -> 1 ->> 'gioco') = '9' and (j -> 0 ->> 'posizione') = '2' and jsonb_typeof(j -> 0 -> 'oggetti') = 'array');
  n := (select count(*) from public.albero_oggetti where member_id = m2 and origine = 'gioco');
  j := public.riscuoti_tutti_doni(g);
  r := r || E'\nB la seconda volta ridà tutto senza raddoppiare: ' || (jsonb_array_length(j) = 2 and n = (select count(*) from public.albero_oggetti where member_id = m2 and origine = 'gioco'));
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u4)::text, true);
  r := r || E'\nC chi non ha giocato: elenco vuoto: ' || (public.riscuoti_tutti_doni(g) = '[]'::jsonb);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u1)::text, true);
  j := public.riscuoti_tutti_doni(g);
  r := r || E'\nD il 1° vede solo il suo (gioco 8): ' || (jsonb_array_length(j) = 1 and (j -> 0 ->> 'posizione') = '1');
  raise exception 'RISULTATI %', r;
end $$;
