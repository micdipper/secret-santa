-- Il promemoria dei giochi (notifiche) legge il calendario per gruppo (public.group_games) invece dei vecchi "ultimi 5 giorni",
-- e tace finché i mini giochi sono in manutenzione. Il resto della funzione è identico a 20261204120000_notifiche_push.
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
