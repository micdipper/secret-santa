-- F8 – Blocco F: 25 mini giochi (PIANO-GIOCHI.md). UNA migrazione, da applicare INSIEME alla pubblicazione del sito.
--
-- 1) Numerazione = giorno del calendario: le partite già giocate (game 1-5) diventano 21-25. Doni, classifiche e vincitori restano.
-- 2) Calendario scritto per gruppo (public.group_games: gruppo, gioco, giorno), INDIPENDENTE dalla data dello scambio:
--    - lo scrive l'organizzatore con public.avvia_giochi: 25 giorni di fila da domani (il primo gioco apre alla mezzanotte,
--      l'avvio apre solo la sezione); la data dello scambio si cambia sempre e non sposta niente;
--    - public.giochi_persi_avvio dice quanti giochi non farebbero in tempo prima del tetto del 31 gennaio (per l'avviso all'avvio);
--    - gruppi che esistono già: chi aveva già aperto i vecchi 5 giochi li tiene (21-25) e riceve gli altri 20 da domani;
--      gli altri gruppi non hanno giochi finché l'organizzatore non li avvia.
-- 3) private.regole_gioco 1-25 (stessi valori di REGOLE_SERVER in lib/giochi/elenco.ts), doni dei 25 giochi.
-- 4) Doni: tolti stellina e fiocco; il dono "ricevi tutti gli altri" (olografici) ora vuole sciarpa, occhiali, super, cuciture.
--    save_avatar controlla anche i doni nuovi; con simbolo_extra / parola_extra si possono creare 2 toppe personali di quel tipo.
-- 5) Fine del Secret Santa: 10 giorni dopo l'ultimo gioco (o lo scambio, se più tardi) ma MAI dopo il 31 gennaio (tetto del sito); senza data né giochi, il 31 gennaio.

-- ---------------------------------------------------------------------
-- 1) Rinumerazione delle partite
-- ---------------------------------------------------------------------
alter table public.game_runs drop constraint game_runs_game_check;
update public.game_runs set game = game + 20;
alter table public.game_runs add constraint game_runs_game_check check (game between 1 and 25);

-- ---------------------------------------------------------------------
-- 2) Calendario per gruppo
-- ---------------------------------------------------------------------
create table public.group_games (
  group_id uuid not null references public.groups (id) on delete cascade,
  game     smallint not null check (game between 1 and 25),
  day      date not null,
  primary key (group_id, game),
  unique (group_id, day)
);
alter table public.group_games enable row level security; -- nessuna regola: si legge solo dalle funzioni
revoke all on public.group_games from anon, authenticated;

-- Il calendario NON dipende dalla data dello scambio (che serve solo a ricordare quando ci si scambia i regali):
-- lo scrive l'organizzatore con "Avvia i mini giochi" (public.avvia_giochi). I 25 giochi sono 25 giorni di fila a partire
-- da DOMANI: il primo si apre alla mezzanotte, l'avvio apre solo la sezione. Una volta sola per gruppo.

-- Giochi che mancano nel calendario: uno al giorno da p_dal in poi, saltando i giorni occupati (solo per i gruppi che già giocavano)
create function private.completa_calendario(p_group uuid, p_dal date)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_n integer;
  v_giorno date := p_dal;
begin
  for v_n in 1..25 loop
    continue when exists (select 1 from public.group_games where group_id = p_group and game = v_n);
    while exists (select 1 from public.group_games where group_id = p_group and day = v_giorno) loop
      v_giorno := v_giorno + 1;
    end loop;
    insert into public.group_games (group_id, game, day) values (p_group, v_n, v_giorno);
    v_giorno := v_giorno + 1;
  end loop;
  update public.groups set giochi_attivi = true where id = p_group;
end;
$$;

-- I gruppi che esistono già: chi aveva già aperto i vecchi 5 giochi (nel calendario nuovo sono 21-25) li tiene dove sono e
-- riceve gli altri 20 da domani, uno al giorno. Gli altri gruppi NON hanno giochi finché l'organizzatore non li avvia.
do $$
declare
  g record;
  v_oggi date := private.oggi_roma();
begin
  for g in select id, exchange_date from public.groups where exchange_date is not null and giochi_attivi loop
    insert into public.group_games (group_id, game, day)
    select g.id, 20 + k, g.exchange_date - (5 - k) from generate_series(1, 5) k
    where g.exchange_date - (5 - k) <= v_oggi;
    if exists (select 1 from public.group_games where group_id = g.id) then
      perform private.completa_calendario(g.id, v_oggi + 1);
    end if;
  end loop;
  update public.groups set giochi_attivi = exists (select 1 from public.group_games gg where gg.group_id = public.groups.id);
end;
$$;
drop function private.completa_calendario(uuid, date);

-- La data dello scambio non blocca e non tocca più i giochi: via il trigger che la bloccava e ricalcolava i giorni
drop trigger groups_data_e_giochi on public.groups;
drop function private.groups_data_e_giochi();

-- Il sito chiude il tetto (31 gennaio, impostazione "fine_senza_data"; o 7 giorni dopo il primo avviso, se più tardi):
-- quanti dei 25 giochi non farebbero in tempo se si avviassero oggi (il primo è domani, l'ultimo è il 25° giorno da oggi).
create function private.giochi_persi(p_group uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select greatest(0, 25 - (
    greatest(private.fine_base(null, g.created_at), private.oggi_roma() + private.impostazione('fine_avviso_giorni')) - private.oggi_roma() - 1
  ))::integer
  from public.groups g where g.id = p_group
$$;

-- Per la pagina dei giochi (solo chi è nel gruppo): quanti giochi si perderebbero avviando adesso
create function public.giochi_persi_avvio(p_group uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select case when p_group in (select private.my_group_ids()) then private.giochi_persi(p_group) end
$$;

-- "Avvia i mini giochi": solo l'organizzatore, una volta sola. Scrive i 25 giorni (da domani); i giochi dopo il tetto non si giocheranno.
create function public.avvia_giochi(p_group uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not exists (select 1 from public.groups where id = p_group and organizer_id = v_uid) then
    raise exception 'Solo l''organizzatore può avviare i mini giochi.';
  end if;
  if exists (select 1 from public.group_games where group_id = p_group) then
    raise exception 'I mini giochi sono già stati avviati.';
  end if;
  insert into public.group_games (group_id, game, day)
  select p_group, n, private.oggi_roma() + n from generate_series(1, 25) n;
  update public.groups set giochi_attivi = true where id = p_group;
end;
$$;

-- Quando apre e chiude il gioco k (null se il gruppo non ha quel gioco)
create or replace function private.finestra_gioco(p_group uuid, p_game integer)
returns table (apre timestamptz, chiude timestamptz)
language sql stable security definer set search_path = ''
as $$
  select (gg.day::timestamp at time zone 'Europe/Rome'),
         ((gg.day + 1)::timestamp at time zone 'Europe/Rome')
  from public.group_games gg
  where gg.group_id = p_group and gg.game = p_game
$$;

-- Il calendario: i giochi del gruppo in ordine di giorno
create or replace function public.get_giochi(p_group_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_member uuid;
  v_ora timestamptz := private.adesso();
begin
  select gm.id into v_member from public.group_members gm where gm.group_id = p_group_id and gm.user_id = v_uid;
  if v_uid is null or v_member is null then
    raise exception 'Non fai parte di questo gruppo.';
  end if;
  return jsonb_build_object(
    'attivi', exists (select 1 from public.group_games gg where gg.group_id = p_group_id),
    'ora_server', v_ora,
    'mio_member_id', v_member,
    'giochi', coalesce((
      select jsonb_agg(jsonb_build_object(
        'n', k,
        'stato', case when v_ora < f.apre then 'bloccato' when v_ora < f.chiude then 'aperto' else 'chiuso' end,
        'apre_alle', f.apre,
        'chiude_alle', f.chiude,
        'miei_tentativi', (select count(*) from public.game_runs r where r.member_id = v_member and r.game = k),
        'deciso', private.gioco_deciso(p_group_id, k),
        'vincitore_member_id', private.vincitore_gioco(p_group_id, k)
      ) order by f.apre)
      from generate_series(1, 25) k, private.finestra_gioco(p_group_id, k) f
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function private.giochi_persi(uuid) from public, anon, authenticated;
revoke execute on function public.giochi_persi_avvio(uuid), public.avvia_giochi(uuid) from public, anon;
grant execute on function public.giochi_persi_avvio(uuid), public.avvia_giochi(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3) Regole dei giochi 1-25 (= REGOLE_SERVER di lib/giochi/elenco.ts)
-- ---------------------------------------------------------------------
create or replace function private.regole_gioco(p_game integer)
returns table (durata_min integer, durata_max integer, score_max integer, punti_al_secondo integer)
language sql immutable set search_path = ''
as $$
  select r.durata_min, r.durata_max, r.score_max, r.punti_al_secondo from (values
    (1,  3,  95,  45000,   600),
    (2,  3,  65,   3000,    80),
    (3,  3, 205,   2400,   200),
    (4,  3, 125,   2600,   300),
    (5,  3,  65,  14000,   300),
    (6,  5, 135,   2500,   120),
    (7,  2, 105,   1500,    30),
    (8,  3, 105,   5000,    70),
    (9,  3, 185,   6000,    60),
    (10, 4, 125,   4000,    90),
    (11, 3,  85,   5000,    90),
    (12, 3,  80,   2500,    80),
    (13, 4, 200,  12000,   200),
    (14, 5, 125,   3500,    90),
    (15, 3,  95,   3000,    90),
    (16, 1,  50,   4000,    80),
    (17, 2, 600,  15000,    30),
    (18, 2, 300,  15000,   150),
    (19, 1,  65,   5000,   100),
    (20, 8, 120,   2000,   200),
    (21, 1,  50,   8000,   260),
    (22, 2, 600,  12000,    60),
    (23, 2, 600,   6000,    25),
    (24, 3, 300, 3000000, 15000),
    (25, 5,  65,   6000,   160)
  ) as r (game, durata_min, durata_max, score_max, punti_al_secondo)
  where r.game = p_game
$$;

-- ---------------------------------------------------------------------
-- 4) Doni
-- ---------------------------------------------------------------------
create or replace function private.premi_giochi(p_uid uuid)
returns text[]
language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(p.premio order by p.k), '{}')
  from (values
    (1, 'palline'), (2, 'bigodini'), (3, 'parola_extra'), (4, 'zenzero'), (5, 'cornice_caramelle'),
    (6, 'baffi_panna'), (7, 'capotreno'), (8, 'card_nordica'), (9, 'brina'), (10, 'card_olografica'),
    (11, 'simbolo_extra'), (12, 'godo'), (13, 'trecce'), (14, 'card_vintage'), (15, 'mezzaluna'),
    (16, 'paraorecchie'), (17, 'corna'), (18, 'lucine'), (19, 'detective'), (20, 'cornice_lucine'),
    (21, 'neon'), (22, 'pazzo'), (23, 'regalo'), (24, 'cornici'), (25, 'cowboy')
  ) as p (k, premio)
  where exists (
    select 1 from public.group_members gm
    where gm.user_id = p_uid and private.vincitore_gioco(gm.group_id, p.k) = gm.id
  )
$$;

-- I doni di adesso, senza stellina e fiocco (stesso corpo di 20261120100000_secret_secret_santa, rinominato in regali_per_sempre)
create or replace function private.regali_calcolati(p_uid uuid)
returns text[]
language sql stable security definer set search_path = ''
as $$
  with mie as (
    select mi.* from public.moodboard_items mi join public.group_members gm on gm.id = mi.member_id where gm.user_id = p_uid
  ),
  bacheche as (
    select gm.id, (select r.profilo from public.quiz_results r where r.group_id = gm.group_id and r.user_id = p_uid) as profilo
    from public.group_members gm where gm.user_id = p_uid
  ),
  base as (
    select array_remove(array[
      case when exists (
        select 1 from bacheche b
        where b.profilo is not null
          and exists (select 1 from public.group_toppe t where t.member_id = b.id)
          and (select count(distinct mie.content->>'toppa') from mie where mie.member_id = b.id and mie.kind = 'toppa'
               and mie.content->>'toppa' = any(case b.profilo
                 when 'IMPEGNO_ALTO_RICEVE_TUTTO' then array['aa-pc','aa-carry','aa-lupo','aa-sisifo','aa-hot','aa-at-work','aa-carry-p','aa-overthinker']
                 when 'IMPEGNO_ALTO_ESIGENTE' then array['ae-martelletto','ae-gioielli','ae-unghie','ae-imprenditore','ae-legge','ae-diva','ae-grindset','ae-obbligandoti']
                 when 'IMPEGNO_BASSO_RICEVE_TUTTO' then array['ba-pugno','ba-shaka','oreo','ba-tiger','ba-tiger-p','ba-amo-noi','ba-zero-effort','ba-chills']
                 when 'IMPEGNO_BASSO_ESIGENTE' then array['be-lupetto','be-scontrino','be-lupo','be-iphone','be-tenuto','be-spero','be-bella-merda','be-baddie']
                 else array['bo-caricamento','bo-zuppa','bo-lupi','bo-pandoro','bo-boh','bo-buffering','bo-nonhocapito','bo-boiled']
               end)) = 8
      ) then 'sciarpa' end,
      case when exists (select 1 from public.group_members gm where gm.user_id = p_uid and gm.envelope_opened_at is not null) then 'occhiali' end,
      case when exists (
        select 1 from public.santa_messages s
        join public.group_members gm on gm.user_id = p_uid
        where (not s.dal_babbo and s.receiver_member_id = gm.id)
           or (s.dal_babbo and exists (
                 select 1 from public.assignments a
                 where a.giver_member_id = gm.id and a.receiver_member_id = s.receiver_member_id))
      ) then 'super' end,
      case when exists (
        select 1 from public.feed_events e join public.group_members gm on gm.id = e.member_id
        where gm.user_id = p_uid and e.tipo = 'post'
      ) and (
        select count(*) from public.feed_reactions r join public.group_members gm on gm.id = r.member_id where gm.user_id = p_uid
      ) >= 5 then 'cuciture' end
    ], null) as a
  )
  select (case when a @> array['sciarpa', 'occhiali', 'super', 'cuciture']::text[]
               then a || array['olografico', 'occhiali_olo'] else a end)
         || private.premi_giochi(p_uid)
         || (case when exists (select 1 from public.group_members gm where gm.user_id = p_uid and gm.cappello_natale_at is not null)
                  then array['natale'] else array[]::text[] end)
  from base;
$$;


-- Stellina e fiocco non esistono più
delete from private.regali_vinti where regalo in ('stellina', 'fiocco');

create or replace function private.unlocked_accessories(p_uid uuid)
returns text[]
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_tutti text[];
begin
  if p_uid is null then
    return array[]::text[];
  end if;
  insert into private.regali_vinti (user_id, regalo)
  select p_uid, r from unnest(private.regali_calcolati(p_uid)) as r
  on conflict do nothing;

  v_tutti := array(select regalo from private.regali_vinti where user_id = p_uid order by quando, regalo);
  -- i due olografici: per chi ha ricevuto (anche in momenti diversi) tutti e 4 i doni "del sito"
  if v_tutti @> array['sciarpa', 'occhiali', 'super', 'cuciture']::text[]
     and not v_tutti @> array['olografico', 'occhiali_olo']::text[] then
    insert into private.regali_vinti (user_id, regalo)
    values (p_uid, 'olografico'), (p_uid, 'occhiali_olo')
    on conflict do nothing;
    v_tutti := array(select regalo from private.regali_vinti where user_id = p_uid order by quando, regalo);
  end if;
  return v_tutti;
end;
$$;

-- Toppe personali: una per tipo, due con il dono simbolo_extra / parola_extra
create or replace function private.max_toppe_gruppo()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_utente uuid;
  v_max integer := 1;
begin
  if new.member_id is null then
    if (select count(*) from public.group_toppe where group_id = new.group_id and member_id is null and tipo = new.tipo and id <> new.id) >= 4 then
      raise exception 'Al massimo 4 toppe del gruppo per tipo.';
    end if;
  else
    select user_id into v_utente from public.group_members where id = new.member_id;
    if (new.tipo || '_extra') = any(private.unlocked_accessories(v_utente)) then
      v_max := 2;
    end if;
    if (select count(*) from public.group_toppe where member_id = new.member_id and tipo = new.tipo and id <> new.id) >= v_max then
      raise exception 'Hai già creato tutte le toppe di questo tipo che puoi avere.';
    end if;
  end if;
  return new;
end;
$$;

-- Il personaggio: i doni si usano solo se ricevuti
create or replace function public.save_avatar(p_look jsonb)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_ok text[];
  v_acc text;
begin
  if v_uid is null then
    raise exception 'Devi aver fatto l''accesso.';
  end if;
  v_ok := private.unlocked_accessories(v_uid);
  for v_acc in select jsonb_array_elements_text(coalesce(p_look->'accessori', '[]'::jsonb)) loop
    if not v_acc = any(v_ok) then
      raise exception 'Questo accessorio non è ancora sbloccato.';
    end if;
  end loop;
  if (p_look->>'capelli' = '12' and not 'super' = any(v_ok))
     or (p_look->>'capelli' = '13' and not 'pazzo' = any(v_ok))
     or (p_look->>'capelli' = '15' and not 'bigodini' = any(v_ok)) then
    raise exception 'Questo taglio non è ancora sbloccato.';
  end if;
  if p_look->>'barba' = '5' and not 'baffi_panna' = any(v_ok) then
    raise exception 'Questa barba non è ancora sbloccata.';
  end if;
  if (p_look->>'coloreCapelli' = '7' and not 'olografico' = any(v_ok))
     or (p_look->>'coloreCapelli' = '8' and not 'neon' = any(v_ok))
     or (p_look->>'coloreCapelli' = '9' and not 'brina' = any(v_ok)) then
    raise exception 'Questo colore non è ancora sbloccato.';
  end if;
  if (p_look->>'maglione' = '6' and not 'godo' = any(v_ok))
     or (p_look->>'maglione' = '7' and not 'lucine' = any(v_ok))
     or (p_look->>'maglione' = '8' and not 'palline' = any(v_ok))
     or (p_look->>'maglione' = '9' and not 'zenzero' = any(v_ok))
     or (p_look->>'maglione' = '10' and not 'trecce' = any(v_ok)) then
    raise exception 'Questo maglione non è ancora sbloccato.';
  end if;
  if p_look->>'cucitura' = '1' and not 'cuciture' = any(v_ok) then
    raise exception 'Questa cucitura non è ancora sbloccata.';
  end if;
  if (p_look->>'cucitura' in ('2', '3', '4') and not 'cornici' = any(v_ok))
     or (p_look->>'cucitura' = '5' and not 'cornice_lucine' = any(v_ok))
     or (p_look->>'cucitura' = '6' and not 'cornice_caramelle' = any(v_ok)) then
    raise exception 'Questa cornice non è ancora sbloccata.';
  end if;
  if p_look->>'card' in ('nordica', 'vintage', 'olografica') and not ('card_' || (p_look->>'card')) = any(v_ok) then
    raise exception 'Questa card non è ancora sbloccata.';
  end if;
  insert into public.profiles (user_id, look, updated_at) values (v_uid, p_look, now())
  on conflict (user_id) do update set look = excluded.look, updated_at = now();
end;
$$;

-- ---------------------------------------------------------------------
-- 5) Fine del Secret Santa
-- ---------------------------------------------------------------------
-- Il tetto del sito: il 31 gennaio (anche per i gruppi con la data dello scambio e coi giochi)
update private.impostazioni set valore = 20270131 where chiave = 'fine_senza_data';

-- Giorno "di base" del gruppo: 10 giorni dopo l'ultimo gioco o lo scambio (il più tardi), ma mai oltre il tetto del sito (31 gennaio).
-- Senza data e senza giochi: il tetto. (greatest e least ignorano i vuoti)
create function private.fine_base_gruppo(p_group uuid)
returns date
language sql stable security definer set search_path = ''
as $$
  select least(
    private.fine_base(null, g.created_at),
    greatest(g.exchange_date, (select max(gg.day) from public.group_games gg where gg.group_id = g.id)) + private.impostazione('fine_dopo_giorni')
  )
  from public.groups g where g.id = p_group
$$;

create or replace function private.fine_gruppo_data(p_group uuid)
returns date
language sql stable security definer set search_path = ''
as $$
  select greatest(private.fine_base_gruppo(g.id), g.avviso_fine_dal + private.impostazione('fine_avviso_giorni'))
  from public.groups g where g.id = p_group;
$$;

create or replace function private.aggiorna_fine(p_group uuid)
returns date
language plpgsql security definer set search_path = ''
as $$
declare
  v_base date;
  v_oggi date := private.oggi_roma();
  v_giorni integer := private.impostazione('fine_avviso_giorni');
  v_dal date;
begin
  select private.fine_base_gruppo(g.id), g.avviso_fine_dal into v_base, v_dal
  from public.groups g where g.id = p_group;
  if v_base is null then
    return null;
  end if;
  if v_base - v_giorni > v_oggi then
    -- l'avviso non è (più) dovuto: se c'era un ricordo vecchio si azzera
    if v_dal is not null and greatest(v_base, v_dal + v_giorni) - v_giorni > v_oggi then
      update public.groups set avviso_fine_dal = null where id = p_group;
    end if;
  elsif v_dal is null then
    update public.groups set avviso_fine_dal = v_oggi where id = p_group;
  end if;
  return private.fine_gruppo_data(p_group);
end;
$$;
revoke execute on function private.fine_base_gruppo(uuid) from public, anon, authenticated;
