-- =====================================================================
-- Luci arcobaleno alla SETTIMA vittoria (richiesta di Marzia, 18/12), non più alla decima.
-- Conta il 1° posto (anche a pari merito) in giochi qualsiasi, nello stesso gruppo. Una volta sola per persona
-- (si controlla che non le abbia già ricevute: albero_doni.chiavi). Chi ha già 7-9 vittorie le riceve alla prossima.
-- Il numero 7 sta anche in lib/giochi/elenco.ts (VITTORIE_ARCOBALENO) per i testi del sito.
-- =====================================================================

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
  -- la SETTIMA vittoria (1° posto, anche a pari merito, in giochi qualsiasi): oltre ai soliti doni, le luci arcobaleno, una volta sola.
  -- ">= 6" e non "= 6": chi aveva già 7-9 vittorie con la vecchia regola (10) le riceve alla prossima vittoria.
  if v_pos = 1
     and (select count(*) from public.albero_doni d where d.member_id = v_me and d.posizione = 1) >= 6
     and not exists (select 1 from public.albero_doni d where d.member_id = v_me and 'l|arcobaleno' = any (d.chiavi)) then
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
