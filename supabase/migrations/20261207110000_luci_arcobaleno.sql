-- Luci ARCOBALENO (decisione di Marzia, 7/12): al posto delle luci blu e viola ci sono le luci arcobaleno, speciali:
-- non si estraggono dai premi normali, ma arrivano con la DECIMA vittoria (1° posto) nei minigiochi, insieme ai soliti doni.
-- Chi aveva già luci blu o viola le ritrova: blu → bianche, viola → oro (stessa rarità o simile, niente arcobaleno regalato).
update public.albero_oggetti set chiave = 'l|bianco' where chiave = 'l|blu';
update public.albero_oggetti set chiave = 'l|oro' where chiave = 'l|viola';
update private.albero_regali_segreti set chiave = 'l|bianco' where chiave = 'l|blu';
update private.albero_regali_segreti set chiave = 'l|oro' where chiave = 'l|viola';
update public.albero_doni d set chiavi = (select array_agg(case c when 'l|blu' then 'l|bianco' when 'l|viola' then 'l|oro' else c end order by n) from unnest(d.chiavi) with ordinality as t(c, n))
where exists (select 1 from unnest(d.chiavi) c where c in ('l|blu', 'l|viola'));
delete from public.albero_catalogo where chiave in ('l|blu', 'l|viola');
insert into public.albero_catalogo (chiave, tipo, colore) values ('l|arcobaleno', 'luce', 'arcobaleno') on conflict do nothing;

-- Luce o tinsel di un gruppo di colori. Le luci rare non esistono più (l'arcobaleno si vince solo con le 10 vittorie):
-- per le luci il gruppo raro vale come il medio (oro, bianco); i tinsel rari (blu, viola) restano.
create or replace function private.filo_a_caso(p_tipo text, p_gruppo text)
returns text
language sql volatile security definer set search_path = ''
as $$
  select c.chiave from public.albero_catalogo c
  where c.tipo = case p_tipo when 'l' then 'luce' else 'tinsel' end
    and c.colore = any (case p_gruppo
      when 'comune' then array['verde', 'rosso']
      when 'medio' then case p_tipo when 'l' then array['oro', 'bianco'] else array['oro', 'argento'] end
      else case p_tipo when 'l' then array['oro', 'bianco'] else array['blu', 'viola'] end end)
  order by random() limit 1
$$;

-- Riscuotere i doni di un minigioco: identica a prima, in più alla DECIMA vittoria (1° posto, con un punteggio) si riceve anche una luce arcobaleno.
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
