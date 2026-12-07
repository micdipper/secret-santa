-- Collaudo del database dell'albero (supabase/migrations/20261204100000_albero.sql, PIANO-ALBERO.md).
-- Si esegue come postgres (execute_sql). NON lascia dati: finisce SEMPRE con un errore voluto ("RISULTATI: ...") che annulla tutto.
-- Usa l'ora finta `giochi.ora_finta` (vale solo per postgres). Ogni riga dice OK o FAIL.
do $$
declare
  r text := '';
  u1 uuid := gen_random_uuid(); u2 uuid := gen_random_uuid(); u3 uuid := gen_random_uuid(); u4 uuid := gen_random_uuid();
  g uuid; m1 uuid; m2 uuid; m3 uuid; m4 uuid;
  j jsonb; msg text; n integer; n2 integer; o1 uuid; o2 uuid; o3 uuid; o4 uuid; reg uuid; lett uuid;
  gg integer; u uuid; i integer; k integer; ch text[];
  tot integer := 10000; c1 integer; c2 integer; c3 integer; c4 integer; c5 integer; c6 integer; d integer;
begin
  perform set_config('giochi.ora_finta', '2026-12-01 12:00:00+01', true);
  insert into auth.users (id, instance_id, aud, role, email)
  select x, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x || '@test.albero.local' from unnest(array[u1, u2, u3, u4]) x;
  insert into public.groups (name, exchange_date, organizer_id) values ('Test albero SQL', '2026-12-20', u1) returning id into g;
  insert into public.group_members (group_id, display_name, user_id, joined_at) values (g, 'Uno', u1, now()) returning id into m1;
  insert into public.group_members (group_id, display_name, user_id, joined_at) values (g, 'Due', u2, now()) returning id into m2;
  insert into public.group_members (group_id, display_name, user_id, joined_at) values (g, 'Tre', u3, now()) returning id into m3;
  insert into public.group_members (group_id, display_name, user_id, joined_at) values (g, 'Quattro', u4, now()) returning id into m4;
  -- sondaggio e bacheca per tre su quattro
  insert into public.quiz_results (group_id, user_id, punteggio_impegno, punteggio_esigenza, profilo)
  select g, x, 1, 1, 'BONUS' from unnest(array[u1, u2, u3]) x;
  insert into public.moodboard_items (member_id, kind) values (m1, 'toppa'), (m2, 'toppa'), (m3, 'toppa'), (m4, 'toppa');

  -- 1) bloccato finché non ha finito il sondaggio anche Quattro; il kit iniziale (2 palline) c'è subito
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u1)::text, true);
  j := public.get_albero(g);
  r := r || E'\n1a albero bloccato: ' || (not (j #>> '{albero,sbloccato}')::boolean);
  r := r || E'\n1b mancano Quattro: ' || (j -> 'mancano' = '["Quattro"]'::jsonb);
  r := r || E'\n1c kit iniziale = 2 palline standard: ' || (jsonb_array_length(j -> 'miei') = 2 and not exists (
    select 1 from jsonb_array_elements(j -> 'miei') e join public.albero_catalogo c on c.chiave = e ->> 'chiave' where c.tipo <> 'pallina' or c.speciale));
  j := public.get_albero(g);
  r := r || E'\n1d il kit non si ridà: ' || (jsonb_array_length(j -> 'miei') = 2);
  begin perform public.annaffia(g); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n1e annaffiare da bloccato: ' || (msg like '%non è ancora sbloccato%');

  -- 2) sblocco con 4 persone: quote 15 palline, 2 luci, 2 tinsel
  insert into public.quiz_results (group_id, user_id, punteggio_impegno, punteggio_esigenza, profilo) values (g, u4, 1, 1, 'BONUS');
  j := public.get_albero(g);
  r := r || E'\n2a sbloccato con 4 persone: ' || ((j #>> '{albero,sbloccato}')::boolean and (j #>> '{albero,persone}') = '4');
  r := r || E'\n2b quote 15/2/2: ' || ((j #>> '{albero,quota,palline}') = '15' and (j #>> '{albero,quota,luci}') = '2' and (j #>> '{albero,quota,tinsel}') = '2');
  r := r || E'\n2c le quote per gruppo (1,2,5,6,20,21,50): ' || (
    (select string_agg(private.quota_luci(q.v)::text || '/' || private.quota_tinsel(q.v)::text, ',' order by q.v) from unnest(array[1, 2, 5, 6, 20, 21, 50]) as q(v)) = '6/6,3/3,2/2,2/1,2/1,1/1,1/1');

  -- 3) annaffiate: 2 al giorno a testa, ognuna vale 1/(4×20); non si può appendere prima della crescita
  perform public.annaffia(g); perform public.annaffia(g);
  begin perform public.annaffia(g); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n3a la terza annaffiata di oggi no: ' || (msg like '%due annaffiate di oggi%');
  r := r || E'\n3b crescita = 2/80: ' || ((select crescita from public.albero where group_id = g) = 0.025);
  select (e ->> 'id')::uuid into o1 from jsonb_array_elements(public.get_albero(g) -> 'miei') e limit 1;
  delete from public.albero_oggetti where member_id = m1 and id <> o1;            -- prove ripetibili: una sola cosa nota
  update public.albero_oggetti set chiave = 'p|goccia|oro|tinta' where id = o1;
  begin perform public.appendi_oggetto(g, o1, 3); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n3c non si appende prima della crescita: ' || (msg like '%quando l''albero è cresciuto%');

  -- 4) 10 giorni di annaffiate di tutti: albero cresciuto
  for gg in 0..9 loop
    perform set_config('giochi.ora_finta', ('2026-12-' || lpad((2 + gg)::text, 2, '0') || ' 12:00:00+01'), true);
    foreach u in array array[u1, u2, u3, u4] loop
      perform set_config('request.jwt.claims', jsonb_build_object('sub', u)::text, true);
      for k in 1..2 loop
        if (select crescita from public.albero where group_id = g) < 1 then perform public.annaffia(g); end if;
      end loop;
    end loop;
  end loop;
  r := r || E'\n4a albero cresciuto: ' || ((select crescita from public.albero where group_id = g) = 1 and (select finito_il is not null from public.albero where group_id = g));
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u1)::text, true);
  begin perform public.annaffia(g); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n4b a crescita finita non si annaffia: ' || (msg like '%già cresciuto%');

  -- 5) appendere: posti, quote, togliere solo il proprio
  begin perform public.appendi_oggetto(g, o1, 3); msg := 'ok'; exception when others then msg := sqlerrm; end;
  r := r || E'\n5a appendo una pallina: ' || (msg = 'ok');
  begin perform public.appendi_oggetto(g, o1, 4); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n5b non si appende due volte: ' || (msg like '%già appesa%');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u2)::text, true);
  perform public.get_albero(g);                                                    -- il kit di Due
  select id into o2 from public.albero_oggetti where member_id = m2 order by id limit 1;
  begin perform public.appendi_oggetto(g, o2, 3); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n5c un posto occupato no: ' || (msg like '%già occupato%');
  begin perform public.appendi_oggetto(g, o1, 5); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n5d la cosa di un altro no: ' || (msg like '%del tuo scatolone%');
  begin perform public.appendi_oggetto(g, o2, 60); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n5e posto fuori misura no: ' || (msg like '%Posto non valido%');
  begin perform public.togli_oggetto(o1); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n5f non tolgo la pallina di un altro: ' || (msg like '%solo le cose che hai appeso tu%');
  insert into public.albero_oggetti (group_id, member_id, chiave, origine) values (g, m2, 'l|rosso', 'gioco'), (g, m2, 'l|bianco', 'gioco'), (g, m2, 'l|oro', 'gioco'), (g, m2, 't|oro', 'gioco');
  n := 0;
  for o3 in select id from public.albero_oggetti where member_id = m2 and tipo = 'l' order by chiave loop
    begin perform public.appendi_oggetto(g, o3, n); n := n + 1; exception when others then msg := sqlerrm; end;
  end loop;
  r := r || E'\n5g quota di 2 luci: ' || (n = 2 and msg like '%massimo 2%');
  r := r || E'\n5h gli altri vedono cosa è appeso (3 cose), non il mio scatolone: ' || (
    jsonb_array_length((select public.get_albero(g) -> 'appesi')) = 3 and
    not exists (select 1 from jsonb_array_elements(public.get_albero(g) -> 'miei') e where (e ->> 'id')::uuid = o1));
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u1)::text, true);
  perform public.togli_oggetto(o1);
  r := r || E'\n5i tolgo il mio: ' || ((select posto is null from public.albero_oggetti where id = o1));

  -- 6) regali: solo doppioni, mittente segreto, si apre solo il proprio
  insert into public.albero_oggetti (group_id, member_id, chiave, origine) values (g, m1, 'p|tonda|vermiglio|tinta', 'gioco'), (g, m1, 'p|tonda|vermiglio|tinta', 'gioco'), (g, m1, 'p|tonda|vermiglio|tinta', 'gioco');
  select id into o4 from public.albero_oggetti where member_id = m1 and chiave = 'p|tonda|vermiglio|tinta' limit 1;
  begin perform public.fai_regalo(g, o1, m2, 'rosa', 'pois', 'oro', 'crema', null, true); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n6a una cosa senza doppione non si regala: ' || (msg like '%solo i doppioni%');
  reg := public.fai_regalo(g, o4, m2, 'rosa', 'pois', 'oro', 'crema', null, true);
  r := r || E'\n6b il regalo c''è, la cosa è uscita dal mio scatolone: ' || (exists (select 1 from public.albero_regali where id = reg) and not exists (select 1 from public.albero_oggetti where id = o4));
  begin perform public.fai_regalo(g, o4, m2, 'rosa', 'pois', 'oro', 'crema', null, true); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n6c non si regala due volte la stessa cosa: ' || (msg like '%solo cose del tuo scatolone%');
  begin perform public.fai_regalo(g, (select id from public.albero_oggetti where member_id = m1 and chiave = 'p|tonda|vermiglio|tinta' limit 1), m2, 'azzurro', 'pois', 'oro', 'crema', null, false); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n6d carta fuori dalla palette no: ' || (msg <> 'nessun errore');
  r := r || E'\n6e nessuno legge il segreto del regalo dal sito: ' || (
    not has_table_privilege('authenticated', 'private.albero_regali_segreti', 'select') and not has_schema_privilege('authenticated', 'private', 'create'));
  j := public.get_albero(g);
  r := r || E'\n6f il mittente vede il suo regalo ma non cosa c''è dentro: ' || ((j -> 'regali' -> 0 ->> 'mio')::boolean and not (j -> 'regali' -> 0 ? 'chiave'));
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u3)::text, true);
  begin perform public.apri_regalo(reg); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n6g chi non è il destinatario non lo apre: ' || (msg like '%non è per te%');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u2)::text, true);
  j := public.get_albero(g);
  r := r || E'\n6h il destinatario vede la firma: ' || ((j -> 'regali' -> 0 ->> 'firma') = 'Uno');
  j := public.apri_regalo(reg);
  r := r || E'\n6i apro: la cosa è nel mio scatolone e il regalo sparisce: ' || ((j ->> 'chiave') = 'p|tonda|vermiglio|tinta' and (j ->> 'da') = 'Uno'
    and exists (select 1 from public.albero_oggetti where member_id = m2 and chiave = 'p|tonda|vermiglio|tinta' and origine = 'regalo') and not exists (select 1 from public.albero_regali where id = reg));
  -- regalo anonimo: nessun nome
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u1)::text, true);
  reg := public.fai_regalo(g, (select id from public.albero_oggetti where member_id = m1 and chiave = 'p|tonda|vermiglio|tinta' limit 1), m3, 'verde', 'tartan', 'argento', 'vermiglio', repeat('1', 960), false);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u3)::text, true);
  r := r || E'\n6l regalo anonimo: nessuna firma: ' || ((public.apri_regalo(reg) ->> 'da') is null);

  -- 7) lettere: una a testa, il testo lo legge solo chi la riceve
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u1)::text, true);
  lett := public.scrivi_lettera(g, m2, 'Ciao, buon Natale!', true);
  begin perform public.scrivi_lettera(g, m3, 'Un''altra', false); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n7a una sola lettera a testa: ' || (msg like '%già scritto%');
  begin perform public.scrivi_lettera(g, m1, 'A me stesso', false); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n7b non scrivo a me stesso: ' || (msg like '%Scegli a chi scrivere%');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u3)::text, true);
  begin perform public.leggi_lettera(lett); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n7c un altro non la legge: ' || (msg like '%non è per te%');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u2)::text, true);
  j := public.leggi_lettera(lett);
  r := r || E'\n7d il destinatario legge testo e firma: ' || ((j ->> 'testo') = 'Ciao, buon Natale!' and (j ->> 'da') = 'Uno');
  r := r || E'\n7e sull''albero c''è, senza testo: ' || ((public.get_albero(g) -> 'lettere' -> 0 ->> 'per_me')::boolean and not (public.get_albero(g) -> 'lettere' -> 0 ? 'testo'));
  perform public.tieni_lettera(lett);
  j := public.get_albero(g);
  r := r || E'\n7f la tengo: va tra le tenute e lascia l''albero: ' || (jsonb_array_length(j -> 'lettere') = 0 and (j -> 'lettere_tenute' -> 0 ->> 'testo') = 'Ciao, buon Natale!');
  begin perform public.scrivi_lettera(g, m3, repeat('x', 151), false); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n7g oltre 150 caratteri no: ' || (msg like '%troppo lunga%' or msg like '%già scritto%');

  -- 8) estrazione dei doni: le percentuali della tabella (campione di %)
  c1 := 0; c2 := 0; c3 := 0; c4 := 0; c5 := 0; c6 := 0;
  for i in 1..tot loop ch := private.estrai_premio(1);
    if array_length(ch, 1) = 2 then c1 := c1 + 1; if ch[1] = ch[2] then c6 := c6 + 1; end if; if exists (select 1 from public.albero_catalogo c where c.chiave = any (ch) and c.speciale) then c5 := c5 + 1; end if;
    elsif left(ch[1], 1) = 'l' then c2 := c2 + 1; else c3 := c3 + 1; end if;
    if array_length(ch, 1) = 1 and ch[1] in ('t|blu', 't|viola') then c4 := c4 + 1; end if;
  end loop;
  r := r || E'\n8a 1° posto: 40% 2 palline (' || round(100.0 * c1 / tot, 1) || '%), 30% luce (' || round(100.0 * c2 / tot, 1) || '%), 30% tinsel (' || round(100.0 * c3 / tot, 1) || '%): '
    || (abs(c1 * 1.0 / tot - 0.40) < 0.025 and abs(c2 * 1.0 / tot - 0.30) < 0.025 and abs(c3 * 1.0 / tot - 0.30) < 0.025);
  r := r || E'\n8b 1°: le due palline mai uguali: ' || (c6 = 0);
  r := r || E'\n8c 1°: speciali nel 15% delle coppie (' || round(100.0 * c5 / greatest(c1, 1), 1) || '%): ' || (abs(c5 * 1.0 / greatest(c1, 1) - 0.15) < 0.02);
  r := r || E'\n8d 1°: blu/viola (solo tinsel: le luci rare sono diventate medie) nel 12,5% di luci e tinsel (' || round(100.0 * c4 / greatest(c2 + c3, 1), 1) || '%): ' || (abs(c4 * 1.0 / greatest(c2 + c3, 1) - 0.125) < 0.02);
  for p in 2..3 loop
    c1 := 0; c2 := 0; c3 := 0; c4 := 0; c5 := 0; c6 := 0; d := 0;
    for i in 1..tot loop ch := private.estrai_premio(p);
      if array_length(ch, 1) = 2 then c1 := c1 + 1; if ch[1] = ch[2] then c6 := c6 + 1; end if; d := d + (select count(*) from public.albero_catalogo c where c.chiave = any (ch) and c.motivo <> 'tinta')::integer;
      elsif ch[1] in ('l|verde', 'l|rosso', 't|verde', 't|rosso') then c2 := c2 + 1;
      elsif ch[1] in ('l|oro', 'l|bianco', 't|oro', 't|argento') then c3 := c3 + 1;
      else c4 := c4 + 1; end if;
    end loop;
    r := r || E'\n8' || (case p when 2 then 'e' else 'f' end) || ' ' || p || '°: palline ' || round(100.0 * c1 / tot, 1) || '% (atteso ' || (case p when 2 then 65 else 80 end) || '), verde/rosso ' || round(100.0 * c2 / tot, 1) || '% (' || (case p when 2 then 22 else 14 end) || '), oro/argento ' || round(100.0 * c3 / tot, 1) || '% (' || (case p when 2 then 10.5 else 5 end) || '), blu/viola ' || round(100.0 * c4 / tot, 1) || '% (' || (case p when 2 then 2.5 else 1 end) || '), doppie ' || round(100.0 * c6 / greatest(c1, 1), 1) || '%, decorate ' || round(100.0 * d / greatest(c1 * 2, 1), 1) || '%: '
      || (abs(c1 * 1.0 / tot - case p when 2 then 0.65 else 0.80 end) < 0.02 and abs(c2 * 1.0 / tot - case p when 2 then 0.22 else 0.14 end) < 0.02
          and abs(c3 * 1.0 / tot - case p when 2 then 0.105 else 0.05 end) < 0.015 and abs(c4 * 1.0 / tot - case p when 2 then 0.025 else 0.01 end) < 0.012
          and abs(c6 * 1.0 / greatest(c1, 1) - case p when 2 then 0.05 else 0.15 end) < 0.04);
  end loop;
  c1 := 0; d := 0;
  for i in 1..tot loop ch := private.estrai_premio(4); c1 := c1 + (select count(*) from public.albero_catalogo c where c.chiave = any (ch) and c.motivo <> 'tinta')::integer; d := d + array_length(ch, 1);
    if array_length(ch, 1) <> 1 then r := r || ' ⚠ il 4° deve avere una sola pallina'; end if;
  end loop;
  r := r || E'\n8g 4° e oltre: 1 pallina, decorata nel 70% (' || round(100.0 * c1 / d, 1) || '%): ' || (abs(c1 * 1.0 / d - 0.70) < 0.02);
  -- ogni pallina «semplice» ha la stessa probabilità per tutti: la liscia è una su 16 con lo stesso peso
  select count(distinct x) into n from (select private.pallina_a_caso(0) x from generate_series(1, 4000)) t;
  r := r || E'\n8h tutte e 16 le lisce possono uscire: ' || (n = 16);
  select count(distinct x) into n from (select private.pallina_a_caso(1) x from generate_series(1, 20000)) t;
  r := r || E'\n8i tutte e 30 le decorate possono uscire: ' || (n = 30);

  -- 9) riscuotere i doni di un minigioco: ora dopo la chiusura, una volta sola, podio e bonus.
  -- Calendario per gruppo (group_games): con scambio il 20/12 e «oggi» 1/12 i giochi vanno dall'8° (3/12) al 25° (20/12).
  r := r || E'\n9z calendario: 18 giochi, dall''8° (3/12) al 25° (20/12): ' || ((select count(*) from public.group_games where group_id = g) = 18 and (select min(game) from public.group_games where group_id = g) = 8 and (select max(day) from public.group_games where group_id = g) = date '2026-12-20');
  perform set_config('giochi.ora_finta', '2026-12-18 12:00:00+01', true);
  insert into public.game_runs (group_id, member_id, game, tentativo, seme, started_at, finished_at, score) values
    (g, m1, 8, 1, 1, '2026-12-03 10:00+01', '2026-12-03 10:01+01', 300),
    (g, m2, 8, 1, 1, '2026-12-03 11:00+01', '2026-12-03 11:01+01', 200),
    (g, m3, 8, 1, 1, '2026-12-03 12:00+01', '2026-12-03 12:01+01', 100),
    (g, m4, 8, 1, 1, '2026-12-03 13:00+01', '2026-12-03 13:01+01', 50);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u4)::text, true);
  j := public.riscuoti_doni(g, 8);
  r := r || E'\n9a il 4° riceve una pallina: ' || ((j ->> 'posizione') = '4' and jsonb_array_length(j -> 'oggetti') = 1 and (j ->> 'bonus') = '0');
  n := (select count(*) from public.albero_oggetti where member_id = m4 and origine = 'gioco');
  perform public.riscuoti_doni(g, 8);
  r := r || E'\n9b non si riscuote due volte: ' || (n = (select count(*) from public.albero_oggetti where member_id = m4 and origine = 'gioco'));
  begin perform public.riscuoti_doni(g, 25); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n9c un gioco non ancora finito no: ' || (msg like '%non è ancora finito%');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u1)::text, true);
  j := public.riscuoti_doni(g, 8);
  r := r || E'\n9d il 1° riceve qualcosa (2 palline, luce o tinsel): ' || ((j ->> 'posizione') = '1' and jsonb_array_length(j -> 'oggetti') in (1, 2));
  r := r || E'\n9e a albero già cresciuto le bonus non servono: ' || ((j ->> 'bonus') = '0');
  -- il 2° riscuote tutto in un colpo solo: trova il gioco 8, una volta sola
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u2)::text, true);
  j := public.riscuoti_tutti_doni(g);
  r := r || E'\n9g riscuoti_tutti_doni dà il gioco 8 al 2°: ' || (jsonb_array_length(j) = 1 and (j -> 0 ->> 'gioco') = '8' and (j -> 0 ->> 'posizione') = '2');
  r := r || E'\n9h la seconda volta lo ridà (l''elenco è completo), senza doppioni: ' || (jsonb_array_length(public.riscuoti_tutti_doni(g)) = 1);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid())::text, true);
  begin perform public.riscuoti_doni(g, 8); msg := 'nessun errore'; exception when others then msg := sqlerrm; end;
  r := r || E'\n9f un estraneo no: ' || (msg like '%Non fai parte%');

  -- 10) cancellazione del gruppo: sparisce tutto
  delete from public.groups where id = g;
  r := r || E'\n10 tolto il gruppo non resta niente: ' || (
    not exists (select 1 from public.albero where group_id = g) and not exists (select 1 from public.albero_oggetti where group_id = g)
    and not exists (select 1 from public.albero_regali where group_id = g) and not exists (select 1 from private.albero_lettere_segreti where group_id = g));

  raise exception 'RISULTATI: %', r;
end $$;
