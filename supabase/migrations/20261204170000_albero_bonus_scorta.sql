-- Annaffiate bonus del podio (decisioni di Marzia, 4/12):
--  • sono un dono in più dei giochi: 3, 2, 1 per il 1°, 2°, 3°; si accumulano in una SCORTA (non scadono);
--  • si danno anche se l'albero non è ancora sbloccato (in previsione); non si danno più se l'albero è già cresciuto;
--  • le annaffiate di ogni giorno (2 a testa) invece non si accumulano: se non le fai le perdi.
--  Si usano dopo le due del giorno; valgono metà di una normale.
-- Scorta = bonus dei doni riscossi − annaffiate bonus già fatte.
-- I doni (palline, luci, tinsel) si danno anche prima che l'albero sia cresciuto: si usano solo dopo, dallo scatolone.
-- La regola «chi manca per sbloccare» sta in un posto solo (private.albero_mancanti).

create function private.albero_mancanti(p_group uuid)
returns setof public.group_members
language sql stable security definer set search_path = ''
as $$
  select gm.* from public.group_members gm
  where gm.group_id = p_group and gm.user_id is not null
    and (not exists (select 1 from public.quiz_results q where q.group_id = p_group and q.user_id = gm.user_id)
         or not exists (select 1 from public.moodboard_items mi where mi.member_id = gm.id))
$$;
revoke execute on function private.albero_mancanti(uuid) from public, anon, authenticated;

create or replace function private.albero_sbloccabile(p_group uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.group_members gm where gm.group_id = p_group and gm.user_id is not null)
     and not exists (select 1 from private.albero_mancanti(p_group))
     and (not exists (select 1 from public.group_members gm where gm.group_id = p_group and gm.user_id is null)
          or exists (select 1 from public.groups g where g.id = p_group and g.status <> 'aperto'))
$$;

-- Quante annaffiate bonus ho ancora
create function private.bonus_rimasti(p_member uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select (coalesce((select sum(d.bonus) from public.albero_doni d where d.member_id = p_member), 0)
        - (select count(*) from public.albero_annaffiate a where a.member_id = p_member and a.bonus))::integer
$$;
revoke execute on function private.bonus_rimasti(uuid) from public, anon, authenticated;

create or replace function public.annaffia(p_group uuid)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_me uuid := private.mio_membro(p_group);
  v public.albero;
  v_oggi date := private.oggi_roma();
  v_n integer;
  v_valore numeric;
begin
  v := private.albero_assicura(p_group);
  if v.sbloccato_il is null then
    raise exception 'L''albero non è ancora sbloccato';
  end if;
  if v.crescita >= 1 then
    raise exception 'L''albero è già cresciuto';
  end if;
  select count(*) into v_n from public.albero_annaffiate a where a.member_id = v_me and a.giorno = v_oggi and not a.bonus;
  v_valore := round(1.0 / (greatest(1, v.persone) * 2 * 10), 8);
  if v_n < 2 then
    begin
      insert into public.albero_annaffiate (group_id, member_id, giorno, ordine, valore) values (p_group, v_me, v_oggi, v_n + 1, v_valore);
    exception when unique_violation then
      raise exception 'Hai già fatto le due annaffiate di oggi';
    end;
    v_n := v_n + 1;
  elsif private.bonus_rimasti(v_me) > 0 then
    -- finite le due del giorno: si usa una bonus della scorta (vale metà)
    insert into public.albero_annaffiate (group_id, member_id, giorno, ordine, bonus, valore) values (p_group, v_me, v_oggi, 0, true, round(v_valore / 2, 8));
    v_valore := round(v_valore / 2, 8);
  else
    raise exception 'Hai già fatto le due annaffiate di oggi';
  end if;
  perform private.albero_cresci(p_group, v_valore);
  select * into v from public.albero where group_id = p_group;
  return jsonb_build_object('crescita', v.crescita, 'finito', v.finito_il is not null, 'annaffiate_oggi', v_n, 'bonus_annaffiate', private.bonus_rimasti(v_me));
end;
$$;

-- Riscuotere i doni di un minigioco (una volta sola a persona). Le cose si danno sempre; ai primi tre anche le annaffiate bonus
-- (3, 2, 1), ma solo se l'albero non è ancora cresciuto. Non le applica: vanno nella scorta.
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

  with migliori as (
    select distinct on (r.member_id) r.member_id, r.score, r.finished_at
    from public.game_runs r
    where r.group_id = p_group and r.game = p_game and r.score is not null
    order by r.member_id, r.score desc, r.finished_at asc
  ), classifica as (
    select m.member_id, m.score, row_number() over (order by m.score desc, m.finished_at asc)::integer as pos from migliori m
  )
  select c.pos, c.score into v_pos, v_score from classifica c where c.member_id = v_me;
  if v_pos is null then
    raise exception 'Non hai giocato a questo gioco';
  end if;
  if v_score <= 0 then v_pos := 99; end if;       -- sul podio solo con un punteggio

  v_chiavi := private.estrai_premio(v_pos);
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

-- Lo stato dell'albero: in più la scorta di bonus, la regola unica di «chi manca» e l'id delle cose mie appese
create or replace function public.get_albero(p_group uuid)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_me uuid := private.mio_membro(p_group);
  v public.albero;
  v_oggi date := private.oggi_roma();
  v_persone integer;
begin
  v := private.albero_assicura(p_group);
  perform private.albero_kit(p_group, v_me);
  v_persone := coalesce(v.persone, (select count(*)::integer from public.group_members gm where gm.group_id = p_group and gm.user_id is not null));

  return jsonb_build_object(
    'albero', jsonb_build_object(
      'sbloccato', v.sbloccato_il is not null,
      'crescita', v.crescita,
      'finito', v.finito_il is not null,
      'annaffiate_oggi', (select count(*) from public.albero_annaffiate a where a.member_id = v_me and a.giorno = v_oggi and not a.bonus),
      'bonus_annaffiate', private.bonus_rimasti(v_me),
      'quota', jsonb_build_object('palline', private.quota_palline(v_persone), 'luci', private.quota_luci(v_persone), 'tinsel', private.quota_tinsel(v_persone))
    ),
    'mancano', case when v.sbloccato_il is null then coalesce((select jsonb_agg(m.display_name order by m.display_name) from private.albero_mancanti(p_group) m), '[]'::jsonb) else '[]'::jsonb end,
    'miei', coalesce((
      select jsonb_agg(jsonb_build_object('id', o.id, 'chiave', o.chiave, 'posto', o.posto) order by o.created_at, o.id)
      from public.albero_oggetti o where o.member_id = v_me), '[]'::jsonb),
    'appesi', coalesce((
      select jsonb_agg(jsonb_build_object('tipo', o.tipo, 'posto', o.posto, 'chiave', o.chiave, 'mio', coalesce(o.member_id = v_me, false),
                                          'oggetto', case when o.member_id = v_me then o.id end))
      from public.albero_oggetti o where o.group_id = p_group and o.posto is not null), '[]'::jsonb),
    'regali', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'per', pm.display_name, 'per_me', r.per_member_id = v_me, 'mio', s.da_member_id = v_me,
        'carta', r.carta, 'motivo', r.motivo, 'fiocco', r.fiocco, 'etichetta', r.etichetta, 'punti', r.punti,
        'firma', case when r.per_member_id = v_me and s.firmato then dm.display_name end) order by r.created_at)
      from public.albero_regali r
      join public.group_members pm on pm.id = r.per_member_id
      join private.albero_regali_segreti s on s.regalo_id = r.id
      join public.group_members dm on dm.id = s.da_member_id
      where r.group_id = p_group), '[]'::jsonb),
    'lettere', coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'per', pm.display_name, 'per_me', l.per_member_id = v_me, 'mia', s.da_member_id = v_me) order by l.created_at)
      from public.albero_lettere l
      join public.group_members pm on pm.id = l.per_member_id
      join private.albero_lettere_segreti s on s.lettera_id = l.id
      where l.group_id = p_group and l.stato = 'sull_albero'), '[]'::jsonb),
    'lettere_tenute', coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'testo', s.testo, 'da', case when s.firmato then dm.display_name end) order by l.created_at)
      from public.albero_lettere l
      join private.albero_lettere_segreti s on s.lettera_id = l.id
      join public.group_members dm on dm.id = s.da_member_id
      where l.group_id = p_group and l.stato = 'tenuta' and l.per_member_id = v_me), '[]'::jsonb)
  );
end;
$$;
