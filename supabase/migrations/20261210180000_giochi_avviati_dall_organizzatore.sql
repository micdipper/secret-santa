-- Mini giochi indipendenti dalla data dello scambio (richiesta di Marzia, 10/12).
-- Prima il calendario (public.group_games) lo scriveva un trigger a ogni cambio di data (25 giorni che finivano lo scambio) e la data si
-- bloccava dal primo giorno di gioco. Ora li AVVIA L'ORGANIZZATORE (public.avvia_giochi): la sezione si apre subito per tutti, il primo gioco
-- si apre alla mezzanotte, poi uno al giorno per 25 giorni. La data dello scambio serve solo a ricordare il giorno: non tocca più i giochi.
-- I calendari che esistono già (scritti con la vecchia regola) NON si toccano: chi era già partito o aveva il calendario in programma
-- prosegue così; i gruppi senza calendario non hanno giochi finché l'organizzatore non li avvia.

-- 1) Via il legame con la data: trigger, blocco della data e ricalcolo del calendario
drop trigger groups_calendario_giochi on public.groups;
drop trigger groups_data_e_giochi on public.groups;
drop function private.groups_calendario_giochi();
drop function private.groups_data_e_giochi();
drop function private.calendario_data(uuid);
drop function public.data_bloccata(uuid);
drop function private.data_bloccata(uuid);

-- 2) Tetto del sito (31 gennaio, impostazione "fine_senza_data"; o 7 giorni dopo il primo avviso, se più tardi):
--    quanti dei 25 giochi non farebbero in tempo se si avviassero oggi (il primo è domani, l'ultimo è il 25° giorno da oggi).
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

-- "Avvia i mini giochi": solo l'organizzatore, una volta sola. Scrive i 25 giorni da domani; i giochi dopo il tetto non si giocheranno.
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

revoke execute on function private.giochi_persi(uuid) from public, anon, authenticated;
revoke execute on function public.giochi_persi_avvio(uuid), public.avvia_giochi(uuid) from public, anon;
grant execute on function public.giochi_persi_avvio(uuid), public.avvia_giochi(uuid) to authenticated;

-- 3) Fine del gruppo: 10 giorni dopo l'ultimo gioco o lo scambio (il più tardi), ma mai oltre il tetto del sito (31 gennaio).
--    Senza data e senza giochi: il tetto. (greatest e least ignorano i vuoti)
create or replace function private.fine_base_gruppo(p_group uuid)
returns date
language sql stable security definer set search_path = ''
as $$
  select least(
    private.fine_base(null, g.created_at),
    greatest(g.exchange_date, (select max(gg.day) from public.group_games gg where gg.group_id = g.id)) + private.impostazione('fine_dopo_giorni')
  )
  from public.groups g where g.id = p_group
$$;

-- 4) Notifica dei giochi: il primo giorno del calendario arriva «Sono partiti i mini giochi!» (solo quando il primo gioco è davvero aperto)
create or replace function private.push_promemoria()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_ora   integer := extract(hour from private.adesso() at time zone 'Europe/Rome');
  v_oggi  date := private.oggi_roma();
  r       record;
begin
  perform private.push_promemoria_albero();
  if v_ora < 9 or v_ora >= 22 or coalesce(private.impostazione('giochi_manutenzione'), 0) = 1 then
    return 0;
  end if;
  for r in
    select g.id as gruppo, g.name as nome, gg.game as gioco, gm.user_id, gm.id as member,
           (v_oggi = (select min(x.day) from public.group_games x where x.group_id = g.id)) as primo,
           (select count(*) from public.game_runs gr where gr.member_id = gm.id and gr.game = gg.game) as fatti
    from public.groups g
    join public.group_games gg on gg.group_id = g.id and gg.day = v_oggi
    join public.group_members gm on gm.group_id = g.id and gm.user_id is not null
  loop
    if v_ora < 18 then
      -- il primo giorno del calendario: "sono partiti i giochi" (solo quando il primo gioco è davvero aperto, non quando l'organizzatore li avvia)
      perform private.push_accoda(r.user_id, 'giochi', 'Mini giochi · ' || r.nome,
                                  case when r.primo then 'Sono partiti i mini giochi! Il primo è aperto: hai 3 tentativi.'
                                       else 'Si è aperto un nuovo gioco: hai 3 tentativi!' end,
                                  '/gruppo/' || r.gruppo || '/giochi', null, 'gioco-inizio:' || r.gruppo || ':' || r.gioco);
    end if;
    if v_ora >= 18 and r.fatti < 3 then
      perform private.push_accoda(r.user_id, 'giochi', 'Mini giochi · ' || r.nome,
                                  'Ultime ore: il gioco chiude a mezzanotte e ' ||
                                    case when r.fatti = 2 then 'ti resta 1 tentativo' else 'ti restano ' || (3 - r.fatti) || ' tentativi' end,
                                  '/gruppo/' || r.gruppo || '/giochi', null, 'gioco-fine:' || r.gruppo || ':' || r.gioco);
    end if;
  end loop;
  return 1;
end;
$$;
