-- Collaudo F8, parte 2: dopo la migrazione. Ogni controllo che non torna ferma tutto con un errore.
create function pg_temp.ok(p_cond boolean, p_msg text) returns void language plpgsql as $$
begin if p_cond is not true then raise exception 'FALLITO: %', p_msg; end if; end $$;
\set ON_ERROR_STOP 1
select set_config('giochi.ora_finta', '', false);
-- giorno di oggi a Roma, giorni del calendario di un gruppo come "n:giorno-oggi"
create function pg_temp.cal(p uuid) returns text language sql as $$
  select coalesce(string_agg(game || ':' || (day - (now() at time zone 'Europe/Rome')::date), ' ' order by game), '') from public.group_games where group_id = p
$$;

-- 1) rinumerazione partite
select pg_temp.ok((select count(*) from public.game_runs where game = 23) = 2 and (select count(*) from public.game_runs where game = 22) = 1 and not exists (select 1 from public.game_runs where game < 21), 'le partite 1-5 sono diventate 21-25');

-- 2) calendario dei gruppi di prima
select pg_temp.ok((select count(*) from public.group_games where group_id = '00000000-0000-0000-0000-00000000b000') = 25, 'B ha 25 giochi');
select pg_temp.ok((select day from public.group_games where group_id = '00000000-0000-0000-0000-00000000b000' and game = 21) = (now() at time zone 'Europe/Rome')::date - 2
  and (select day from public.group_games where group_id = '00000000-0000-0000-0000-00000000b000' and game = 23) = (now() at time zone 'Europe/Rome')::date, 'B: i giochi già aperti restano dove sono');
select pg_temp.ok((select min(day) from public.group_games where group_id = '00000000-0000-0000-0000-00000000b000' and game <= 20) = (now() at time zone 'Europe/Rome')::date + 1, 'B: i nuovi partono da domani');
select pg_temp.ok((select count(distinct day) from public.group_games where group_id = '00000000-0000-0000-0000-00000000b000') = 25, 'B: un gioco al giorno');
-- A (data tra 10 giorni, niente aperto): tutti 25 da domani
select pg_temp.ok(pg_temp.cal('00000000-0000-0000-0000-00000000a000') like '1:1 2:2 3:3%25:25', 'A: 25 giochi da domani, uno al giorno');
-- C (data tra 40 giorni): 25 giorni che finiscono lo scambio
select pg_temp.ok((select day from public.group_games where group_id = '00000000-0000-0000-0000-00000000c000' and game = 25) = (select exchange_date from public.groups where id = '00000000-0000-0000-0000-00000000c000')
  and (select day from public.group_games where group_id = '00000000-0000-0000-0000-00000000c000' and game = 1) = (select exchange_date - 24 from public.groups where id = '00000000-0000-0000-0000-00000000c000'), 'C: 25 giorni che finiscono lo scambio');
select pg_temp.ok(not exists (select 1 from public.group_games where group_id = '00000000-0000-0000-0000-00000000d000') and not (select giochi_attivi from public.groups where id = '00000000-0000-0000-0000-00000000d000'), 'D: senza data niente giochi');

-- 3) blocco della data
select pg_temp.ok(private.data_bloccata('00000000-0000-0000-0000-00000000b000') and not private.data_bloccata('00000000-0000-0000-0000-00000000c000'), 'B bloccata, C no');
do $$ begin
  update public.groups set exchange_date = exchange_date + 5 where id = '00000000-0000-0000-0000-00000000b000';
  raise exception 'FALLITO: la data di B si doveva bloccare';
exception when others then
  if sqlerrm like 'FALLITO%' then raise; end if;
  if sqlerrm not like '%bloccata%' then raise; end if;
end $$;
-- C: la data si cambia e il calendario si ricalcola
update public.groups set exchange_date = (now() at time zone 'Europe/Rome')::date + 30 where id = '00000000-0000-0000-0000-00000000c000';
select pg_temp.ok((select day from public.group_games where group_id = '00000000-0000-0000-0000-00000000c000' and game = 25) = (now() at time zone 'Europe/Rome')::date + 30
  and (select count(*) from public.group_games where group_id = '00000000-0000-0000-0000-00000000c000') = 25, 'C: ricalcolato sulla data nuova');
update public.groups set exchange_date = null where id = '00000000-0000-0000-0000-00000000c000';
select pg_temp.ok((select count(*) from public.group_games where group_id = '00000000-0000-0000-0000-00000000c000') = 0 and not (select giochi_attivi from public.groups where id = '00000000-0000-0000-0000-00000000c000'), 'C: tolta la data, niente giochi');

-- 4) gruppi nuovi: giochi persi = quelli dei giorni che non ci sono (stessa regola di giochiPersiDa nel sito)
insert into public.groups (id, name, organizer_id, exchange_date) values
  ('00000000-0000-0000-0000-00000000e100', 'E26', '00000000-0000-0000-0000-0000000000a1', (now() at time zone 'Europe/Rome')::date + 26),
  ('00000000-0000-0000-0000-00000000e200', 'E10', '00000000-0000-0000-0000-0000000000a1', (now() at time zone 'Europe/Rome')::date + 10),
  ('00000000-0000-0000-0000-00000000e300', 'E1', '00000000-0000-0000-0000-0000000000a1', (now() at time zone 'Europe/Rome')::date + 1);
select pg_temp.ok((select count(*) from public.group_games where group_id = '00000000-0000-0000-0000-00000000e100') = 25, 'con 26 giorni ci sono tutti i 25 giochi');
select pg_temp.ok((select count(*) from public.group_games where group_id = '00000000-0000-0000-0000-00000000e200') = 9 and (select min(game) from public.group_games where group_id = '00000000-0000-0000-0000-00000000e200') = 17, 'con 10 giorni se ne perdono 16');
select pg_temp.ok((select count(*) from public.group_games where group_id = '00000000-0000-0000-0000-00000000e300') = 0 and not (select giochi_attivi from public.groups where id = '00000000-0000-0000-0000-00000000e300'), 'con 1 giorno niente giochi');

-- 5) get_giochi e vincitori (come utente a1 di B)
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(jsonb_array_length((public.get_giochi('00000000-0000-0000-0000-00000000b000')->'giochi')) = 25 and (public.get_giochi('00000000-0000-0000-0000-00000000b000')->>'attivi')::boolean, 'get_giochi dà 25 giochi');
select pg_temp.ok((select (g->>'stato') from jsonb_array_elements(public.get_giochi('00000000-0000-0000-0000-00000000b000')->'giochi') g where (g->>'n')::int = 23) = 'aperto', 'il gioco 23 (ex 3) è aperto oggi');
-- domani il 23 è chiuso e ha vinto Anna (500 > 300): dono "regalo"
select set_config('giochi.ora_finta', (now() + interval '30 hours')::text, false);
select pg_temp.ok(private.vincitore_gioco('00000000-0000-0000-0000-00000000b000', 23) = '00000000-0000-0000-0000-0000000b0001', 'Anna ha vinto il gioco 23');
select pg_temp.ok(private.vincitore_gioco('00000000-0000-0000-0000-00000000b000', 22) = '00000000-0000-0000-0000-0000000b0002', 'Bruno ha vinto il gioco 22');
select pg_temp.ok('regalo' = any(private.unlocked_accessories('00000000-0000-0000-0000-0000000000a1')), 'Anna riceve il cappello regalo');
select pg_temp.ok('pazzo' = any(private.unlocked_accessories('00000000-0000-0000-0000-0000000000a2')), 'Bruno riceve il taglio Esplosione (gioco 22)');
select pg_temp.ok(not ('stellina' = any(private.unlocked_accessories('00000000-0000-0000-0000-0000000000a1'))), 'niente stellina');

-- 6) fine: 10 giorni dopo l'ultimo gioco (B: ultimo giorno = domani + 21) ; senza data il 31 gennaio
select set_config('giochi.ora_finta', '', false);
select pg_temp.ok(private.fine_gruppo_data('00000000-0000-0000-0000-00000000b000') = (select max(day) + 10 from public.group_games where group_id = '00000000-0000-0000-0000-00000000b000'), 'fine di B = ultimo gioco + 10');
select pg_temp.ok(private.fine_gruppo_data('00000000-0000-0000-0000-00000000c000') is not null, 'fine di C (senza data) calcolata');
select pg_temp.ok(to_char(private.fine_base(null, now()), 'MMDD') = '0131', 'senza data: 31 gennaio');

-- 7) save_avatar: i doni nuovi solo se ricevuti
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
do $$ begin
  perform public.save_avatar('{"pelle":1,"capelli":15,"coloreCapelli":1,"barba":0,"occhiali":0,"maglione":0,"accessori":[]}'::jsonb);
  raise exception 'FALLITO: i bigodini non erano ricevuti';
exception when others then
  if sqlerrm like 'FALLITO%' then raise; end if;
  if sqlerrm not like '%taglio%' then raise; end if;
end $$;
do $$ begin
  perform public.save_avatar('{"pelle":1,"capelli":13,"coloreCapelli":1,"barba":0,"occhiali":0,"maglione":0,"accessori":[],"card":"classica"}'::jsonb);
end $$;
do $$ begin
  perform public.save_avatar('{"pelle":1,"capelli":0,"coloreCapelli":1,"barba":0,"occhiali":0,"maglione":0,"accessori":[],"card":"vintage"}'::jsonb);
  raise exception 'FALLITO: la card vintage non era ricevuta';
exception when others then
  if sqlerrm like 'FALLITO%' then raise; end if;
  if sqlerrm not like '%card%' then raise; end if;
end $$;

-- 8) toppe personali in più: chi vince il gioco 11 (simbolo) può averne 2 di simboli, ma una sola parola
insert into public.group_members (id, group_id, display_name, user_id, joined_at) values
  ('00000000-0000-0000-0000-0000000a0001', '00000000-0000-0000-0000-00000000a000', 'Anna', '00000000-0000-0000-0000-0000000000a1', now());
insert into public.game_runs (group_id, member_id, game, tentativo, seme, started_at, finished_at, score) values
  ('00000000-0000-0000-0000-00000000a000', '00000000-0000-0000-0000-0000000a0001', 11, 1, 1, now() + interval '11 days 1 hour', now() + interval '11 days 2 hours', 400);
select set_config('giochi.ora_finta', (now() + interval '13 days')::text, false);
select pg_temp.ok('simbolo_extra' = any(private.unlocked_accessories('00000000-0000-0000-0000-0000000000a1')), 'Anna riceve il simbolo in più (gioco 11)');
insert into public.group_toppe (group_id, tipo, member_id, contenuto) values ('00000000-0000-0000-0000-00000000a000', 'simbolo', '00000000-0000-0000-0000-0000000a0001', '{}');
insert into public.group_toppe (group_id, tipo, member_id, contenuto) values ('00000000-0000-0000-0000-00000000a000', 'simbolo', '00000000-0000-0000-0000-0000000a0001', '{}');
do $$ begin
  insert into public.group_toppe (group_id, tipo, member_id, contenuto) values ('00000000-0000-0000-0000-00000000a000', 'simbolo', '00000000-0000-0000-0000-0000000a0001', '{}');
  raise exception 'FALLITO: un terzo simbolo non doveva passare';
exception when others then if sqlerrm like 'FALLITO%' then raise; end if; end $$;
insert into public.group_toppe (group_id, tipo, member_id, contenuto) values ('00000000-0000-0000-0000-00000000a000', 'parola', '00000000-0000-0000-0000-0000000a0001', '{}');
do $$ begin
  insert into public.group_toppe (group_id, tipo, member_id, contenuto) values ('00000000-0000-0000-0000-00000000a000', 'parola', '00000000-0000-0000-0000-0000000a0001', '{}');
  raise exception 'FALLITO: una seconda parola non doveva passare';
exception when others then if sqlerrm like 'FALLITO%' then raise; end if; end $$;

select 'TUTTO OK' as esito;
