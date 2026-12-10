-- La stella luminosa, nuova versione (Marzia, 7/12): la prende chi, finiti i 25 giochi, ha la SOMMA DEI PUNTEGGI più alta
-- (il migliore punteggio di ogni gioco, sommato), non per forza chi ha vinto più giochi. Si preferisce chi li ha giocati tutti
-- e 25; se nessuno li ha giocati tutti, conta chi ne ha giocati di più. A parità: chi è entrato per ultimo.
-- La scena parte quando sono tutti sull'albero (`avvia_stella_scena`) e la stella la appende solo chi la riceve (`appendi_stella`).
alter table public.albero add column if not exists stella_scena_il timestamptz;
alter table public.albero add column if not exists stella_messa_il timestamptz;

create or replace function public.stella_luminosa(p_group uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_me uuid := private.mio_membro(p_group);
  v_membro uuid;
  v_somma numeric;
  v_alb public.albero;
  k integer;
begin
  if v_me is null then raise exception 'Non fai parte di questo gruppo'; end if;
  for k in 1..25 loop
    if not private.gioco_deciso(p_group, k) then
      return jsonb_build_object('pronta', false, 'member_id', null, 'somma', null, 'scena_secondi', null, 'messa', false);
    end if;
  end loop;

  with migliori as (
    select r.member_id, r.game, max(r.score) as score
    from public.game_runs r
    where r.group_id = p_group and r.score is not null
    group by r.member_id, r.game
  ), totali as (
    select m.member_id, count(*) as giocati, sum(m.score) as punti
    from migliori m
    group by m.member_id
  )
  select t.member_id, t.punti into v_membro, v_somma
  from totali t join public.group_members gm on gm.id = t.member_id
  order by t.giocati desc, t.punti desc, gm.joined_at desc nulls last, gm.id
  limit 1;

  select * into v_alb from public.albero a where a.group_id = p_group;
  return jsonb_build_object(
    'pronta', true,
    'member_id', v_membro,
    'somma', v_somma,
    'scena_secondi', case when v_alb.stella_scena_il is null then null else extract(epoch from now() - v_alb.stella_scena_il) end,
    'messa', v_membro is null or v_alb.stella_messa_il is not null
  );
end;
$$;
revoke execute on function public.stella_luminosa(uuid) from public, anon;
grant execute on function public.stella_luminosa(uuid) to authenticated;

-- La scena parte una volta sola, per tutto il gruppo, la prima volta che si accorgono che sono tutti sull'albero.
create or replace function public.avvia_stella_scena(p_group uuid)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  j jsonb := public.stella_luminosa(p_group);
begin
  if not (j ->> 'pronta')::boolean or (j ->> 'messa')::boolean then
    raise exception 'La stella non è pronta';
  end if;
  update public.albero set stella_scena_il = coalesce(stella_scena_il, now()) where group_id = p_group;
  return public.stella_luminosa(p_group);
end;
$$;
revoke execute on function public.avvia_stella_scena(uuid) from public, anon;
grant execute on function public.avvia_stella_scena(uuid) to authenticated;

-- La stella la appende solo chi l'ha ricevuta, dopo che la scena è partita, una volta sola.
create or replace function public.appendi_stella(p_group uuid)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  j jsonb := public.stella_luminosa(p_group);
begin
  if not (j ->> 'pronta')::boolean then raise exception 'La stella non è ancora pronta'; end if;
  if (j ->> 'member_id') is distinct from private.mio_membro(p_group)::text then
    raise exception 'La stella la appende solo chi la riceve';
  end if;
  if j -> 'scena_secondi' = 'null'::jsonb then raise exception 'La scena non è ancora partita'; end if;
  if (j ->> 'messa')::boolean then raise exception 'La stella è già sull''albero'; end if;
  update public.albero set stella_messa_il = now() where group_id = p_group;
  return public.stella_luminosa(p_group);
end;
$$;
revoke execute on function public.appendi_stella(uuid) from public, anon;
grant execute on function public.appendi_stella(uuid) to authenticated;
