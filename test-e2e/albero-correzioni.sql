-- Collaudo delle correzioni (20261204160000_albero_correzioni.sql). Finisce SEMPRE con l'errore voluto "RISULTATI: ..." che annulla tutto.
do $$
declare
  r text := '';
  u1 uuid := gen_random_uuid(); u2 uuid := gen_random_uuid();
  g uuid; m1 uuid; m2 uuid; m3 uuid; msg text; j jsonb; o uuid; reg uuid; n integer;
begin
  perform set_config('giochi.ora_finta', '2026-12-01 12:00:00+01', true);
  insert into auth.users (id, instance_id, aud, role, email)
  select x, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x || '@test.albero.local' from unnest(array[u1, u2]) x;
  insert into public.groups (name, exchange_date, organizer_id) values ('Test correzioni', '2026-12-20', u1) returning id into g;
  insert into public.group_members (group_id, display_name, user_id, joined_at) values (g, 'Uno', u1, now()) returning id into m1;
  insert into public.group_members (group_id, display_name, user_id, joined_at) values (g, 'Due', u2, now()) returning id into m2;
  insert into public.group_members (group_id, display_name) values (g, 'Nonentrato') returning id into m3;
  insert into public.quiz_results (group_id, user_id, punteggio_impegno, punteggio_esigenza, profilo) select g, x, 1, 1, 'BONUS' from unnest(array[u1, u2]) x;
  insert into public.moodboard_items (member_id, kind) values (m1, 'toppa'), (m2, 'toppa');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u1)::text, true);

  j := public.get_albero(g);
  r := r || E'\n1 con un nome non ancora entrato e gruppo aperto l''albero resta bloccato: ' || (not (j #>> '{albero,sbloccato}')::boolean);
  j := public.stato_albero(g);
  r := r || E'\n2 stato_albero (lettura) non sblocca e non scrive: ' || (not (j ->> 'sbloccato')::boolean and (select sbloccato_il is null from public.albero where group_id = g));
  update public.groups set status = 'estratto' where id = g;
  j := public.stato_albero(g);
  r := r || E'\n3 dopo l''estrazione stato_albero dice sbloccabile, ma non ha scritto: ' || ((j ->> 'sbloccato')::boolean and (select sbloccato_il is null from public.albero where group_id = g));
  j := public.get_albero(g);
  r := r || E'\n4 get_albero sblocca con persone = 2: ' || ((j #>> '{albero,sbloccato}')::boolean and (j #>> '{albero,persone}') = '2');

  begin perform public.scrivi_lettera(g, m2, 'Ciao', false); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n5 lettera prima della crescita no: ' || (msg like '%quando l''albero è cresciuto%');
  update public.albero set crescita = 1, finito_il = now() where group_id = g;
  begin perform public.scrivi_lettera(g, m3, 'Ciao', false); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n6 lettera a chi non è entrato no: ' || (msg like '%Scegli a chi scrivere%');
  begin perform public.scrivi_lettera(g, m2, 'Ciao, buon Natale!', true); msg := 'ok'; exception when others then msg := sqlerrm; end;
  r := r || E'\n7 lettera a chi è entrato sì: ' || (msg = 'ok');

  insert into public.albero_oggetti (group_id, member_id, chiave, origine) values (g, m1, 'p|tonda|vermiglio|tinta', 'gioco'), (g, m1, 'p|tonda|vermiglio|tinta', 'gioco');
  select id into o from public.albero_oggetti where member_id = m1 and chiave = 'p|tonda|vermiglio|tinta' limit 1;
  begin perform public.fai_regalo(g, o, m3, 'rosa', 'pois', 'oro', 'crema', null, true); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n8 regalo a chi non è entrato no: ' || (msg like '%Scegli a chi regalarlo%');
  reg := public.fai_regalo(g, o, m2, 'rosa', 'pois', 'oro', 'crema', null, false);
  r := r || E'\n9 regalo a chi è entrato sì: ' || exists (select 1 from public.albero_regali where id = reg);
  update public.albero set finito_il = null where group_id = g;
  begin perform public.fai_regalo(g, (select id from public.albero_oggetti where member_id = m1 and chiave = 'p|tonda|vermiglio|tinta' limit 1), m2, 'rosa', 'pois', 'oro', 'crema', null, false); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n10 regalo ad albero non cresciuto no: ' || (msg like '%quando l''albero è cresciuto%' or msg like '%doppioni%');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid())::text, true);
  begin perform public.stato_albero(g); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n11 un estraneo non legge lo stato: ' || (msg like '%Non fai parte%');
  raise exception 'RISULTATI: %', r;
end $$;
