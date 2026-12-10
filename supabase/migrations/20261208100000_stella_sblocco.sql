-- La stella si può mettere in cima solo dal giorno dopo l'ultimo gioco, dalle 18 (ora italiana) in poi (Marzia, 8/12).
-- `stella_luminosa` ora dice anche fra quanti secondi si sblocca (`sblocca_tra`, 0 se già sbloccata);
-- `appendi_stella` rifiuta prima di quel momento.
create or replace function public.stella_luminosa(p_group uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_me uuid := private.mio_membro(p_group);
  v_membro uuid;
  v_somma numeric;
  v_alb public.albero;
  v_sblocco timestamptz;
  k integer;
begin
  if v_me is null then raise exception 'Non fai parte di questo gruppo'; end if;
  for k in 1..25 loop
    if not private.gioco_deciso(p_group, k) then
      return jsonb_build_object('pronta', false, 'member_id', null, 'somma', null, 'scena_secondi', null, 'messa', false, 'sblocca_tra', null);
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

  -- il giorno dopo l'ultimo gioco, alle 18 (la finestra del gioco 25 si chiude a mezzanotte)
  select f.chiude + interval '18 hours' into v_sblocco from private.finestra_gioco(p_group, 25) f;

  select * into v_alb from public.albero a where a.group_id = p_group;
  return jsonb_build_object(
    'pronta', true,
    'member_id', v_membro,
    'somma', v_somma,
    'scena_secondi', case when v_alb.stella_scena_il is null then null else extract(epoch from now() - v_alb.stella_scena_il) end,
    'messa', v_membro is null or v_alb.stella_messa_il is not null,
    'sblocca_tra', greatest(0, ceil(extract(epoch from v_sblocco - private.adesso())))
  );
end;
$$;
revoke execute on function public.stella_luminosa(uuid) from public, anon;
grant execute on function public.stella_luminosa(uuid) to authenticated;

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
  if (j ->> 'sblocca_tra')::numeric > 0 then raise exception 'La stella si può mettere in cima dalle 18 del giorno dopo l''ultimo gioco'; end if;
  update public.albero set stella_messa_il = now() where group_id = p_group;
  return public.stella_luminosa(p_group);
end;
$$;
revoke execute on function public.appendi_stella(uuid) from public, anon;
grant execute on function public.appendi_stella(uuid) to authenticated;
