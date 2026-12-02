-- Interruttore dei mini giochi: finché 'giochi_manutenzione' vale 1 nessuno può iniziare una partita
-- (il tasto "Gioca" mostra il pop-up "in manutenzione"). Per riaprire i giochi:
--   update private.impostazioni set valore = 0 where chiave = 'giochi_manutenzione';
insert into private.impostazioni (chiave, valore, nota) values
  ('giochi_manutenzione', 1, '1 = mini giochi in manutenzione (non si può iniziare nessuna partita); 0 = giochi aperti');

-- Come prima, con in più il controllo dell'interruttore. Il testo dell'errore è un segnale per il sito.
create or replace function public.start_game_run(p_group_id uuid, p_game integer)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_member uuid;
  v_ora timestamptz := private.adesso();
  v_apre timestamptz;
  v_chiude timestamptz;
  v_fatti integer;
  v_run public.game_runs;
begin
  select gm.id into v_member from public.group_members gm where gm.group_id = p_group_id and gm.user_id = v_uid;
  if v_uid is null or v_member is null then
    raise exception 'Non fai parte di questo gruppo.';
  end if;
  if coalesce(private.impostazione('giochi_manutenzione'), 0) = 1 then
    raise exception 'GIOCHI_MANUTENZIONE';
  end if;
  select f.apre, f.chiude into v_apre, v_chiude from private.finestra_gioco(p_group_id, p_game) f;
  if v_apre is null then
    raise exception 'Questo gruppo non ha i giochi.';
  end if;
  if v_ora < v_apre then
    raise exception 'Questo gioco non è ancora aperto.';
  end if;
  if v_ora >= v_chiude then
    raise exception 'Questo gioco è chiuso.';
  end if;
  -- una partita alla volta per persona e gioco (evita doppi tocchi e due telefoni insieme)
  perform pg_advisory_xact_lock(hashtextextended(v_member::text || ':' || p_game, 0));
  select count(*) into v_fatti from public.game_runs r where r.member_id = v_member and r.game = p_game;
  if v_fatti >= 3 then
    raise exception 'Hai finito i tentativi per questo gioco.';
  end if;
  insert into public.game_runs (group_id, member_id, game, tentativo, seme, started_at)
  values (p_group_id, v_member, p_game, v_fatti + 1, (random() * 2147483646)::integer, v_ora)
  returning * into v_run;
  return jsonb_build_object('id', v_run.id, 'seme', v_run.seme, 'tentativo', v_run.tentativo, 'rimasti', 3 - v_run.tentativo);
end;
$$;
