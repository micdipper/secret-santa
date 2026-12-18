-- =====================================================================
-- Ex aequo nei mini giochi (richiesta di Marzia, 18/12)
-- Stesso punteggio = stessa posizione (1, 1, 3, 4…): niente più spareggio per chi ha finito prima.
--  * vincitori: TUTTI quelli col punteggio migliore (> 0) ricevono il dono del gioco (il vestiario è identico per tutti);
--  * doni dell'albero (palline, luci, tinsel): la posizione è quella condivisa, ma l'estrazione a sorte resta
--    separata per ognuno (ognuno riscuote da sé), quindi i pari merito ricevono lo stesso TIPO di premio
--    con le stesse probabilità, non per forza le stesse cose;
--  * la decima vittoria (luci arcobaleno) conta anche se il 1° posto è diviso.
-- Nuovo `private.vincitori_gioco`; `get_giochi` aggiunge `vincitori_member_ids` (e tiene `vincitore_member_id` = il primo).
-- =====================================================================

-- Tutti i vincitori (a gioco deciso): chi ha il punteggio migliore, se > 0
create or replace function private.vincitori_gioco(p_group uuid, p_game integer)
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  with migliori as (
    select r.member_id, max(r.score) as score
    from public.game_runs r
    where r.group_id = p_group and r.game = p_game and r.score > 0
    group by r.member_id
  )
  select m.member_id from migliori m
  where private.gioco_deciso(p_group, p_game) and m.score = (select max(x.score) from migliori x)
$$;
revoke execute on function private.vincitori_gioco(uuid, integer) from public, anon, authenticated;

-- Il "primo" vincitore (compatibilità con il sito vecchio): tra i pari merito, chi ha finito prima
create or replace function private.vincitore_gioco(p_group uuid, p_game integer)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select r.member_id from public.game_runs r
  where r.group_id = p_group and r.game = p_game and r.score > 0
    and r.member_id in (select private.vincitori_gioco(p_group, p_game))
  order by r.score desc, r.finished_at asc
  limit 1
$$;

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
        'vincitore_member_id', private.vincitore_gioco(p_group_id, k),
        'vincitori_member_ids', coalesce((select jsonb_agg(v) from private.vincitori_gioco(p_group_id, k) v), '[]'::jsonb)
      ) order by f.apre)
      from generate_series(1, 25) k, private.finestra_gioco(p_group_id, k) f
    ), '[]'::jsonb)
  );
end;
$$;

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
    where gm.user_id = p_uid and gm.id in (select private.vincitori_gioco(gm.group_id, p.k))
  )
$$;

create or replace function public.riscuoti_doni(p_group uuid, p_game integer)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_me uuid := private.mio_membro(p_group);
  v_pos integer;
  v_score integer;
  v_chiavi text[];
  v_bonus integer := 0;
  v_k text;
  v_alb public.albero;
  v_gia public.albero_doni;
begin
  if not private.gioco_deciso(p_group, p_game) then
    raise exception 'Il gioco non è ancora finito';
  end if;
  select * into v_gia from public.albero_doni d where d.member_id = v_me and d.gioco = p_game;
  if v_gia.member_id is not null then
    return jsonb_build_object('posizione', v_gia.posizione, 'oggetti', to_jsonb(v_gia.chiavi), 'bonus', v_gia.bonus, 'nuovi', false);
  end if;

  -- ex aequo: stesso punteggio = stessa posizione (1, 1, 3, 4…); niente spareggio per chi ha finito prima
  with migliori as (
    select r.member_id, max(r.score) as score
    from public.game_runs r
    where r.group_id = p_group and r.game = p_game and r.score is not null
    group by r.member_id
  ), classifica as (
    select m.member_id, m.score, rank() over (order by m.score desc)::integer as pos from migliori m
  )
  select c.pos, c.score into v_pos, v_score from classifica c where c.member_id = v_me;
  if v_pos is null then
    raise exception 'Non hai giocato a questo gioco';
  end if;
  if v_score <= 0 then v_pos := 99; end if;       -- sul podio solo con un punteggio

  v_chiavi := private.estrai_premio(v_pos);
  -- la decima vittoria: oltre ai soliti doni, le luci arcobaleno (una volta sola)
  if v_pos = 1 and (select count(*) from public.albero_doni d where d.member_id = v_me and d.posizione = 1) = 9 then
    v_chiavi := array_append(v_chiavi, 'l|arcobaleno'::text);
  end if;
  foreach v_k in array v_chiavi loop
    insert into public.albero_oggetti (group_id, member_id, chiave, origine, gioco) values (p_group, v_me, v_k, 'gioco', p_game);
  end loop;

  v_alb := private.albero_assicura(p_group);
  if v_alb.crescita < 1 then
    v_bonus := case v_pos when 1 then 3 when 2 then 2 when 3 then 1 else 0 end;
  end if;

  insert into public.albero_doni (member_id, gioco, group_id, posizione, chiavi, bonus) values (v_me, p_game, p_group, v_pos, v_chiavi, v_bonus);
  return jsonb_build_object('posizione', v_pos, 'oggetti', to_jsonb(v_chiavi), 'bonus', v_bonus, 'nuovi', true);
end;
$$;
