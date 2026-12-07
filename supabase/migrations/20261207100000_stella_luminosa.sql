-- La stella luminosa: quando tutti i 25 giochi sono decisi, la stella in cima all'albero si accende e va
-- a chi, tra chi li ha giocati TUTTI, ha la somma delle posizioni più alta (il "peggiore"). A parità:
-- somma dei punteggi più bassa, poi chi è entrato per ultimo. Nessuno ha giocato tutto → la stella è di tutti (member_id nullo).
-- Si legge soltanto: non scrive niente.
create or replace function public.stella_luminosa(p_group uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_me uuid := private.mio_membro(p_group);
  v_membro uuid;
  v_somma integer;
  k integer;
begin
  if v_me is null then raise exception 'Non fai parte di questo gruppo'; end if;
  for k in 1..25 loop
    if not private.gioco_deciso(p_group, k) then
      return jsonb_build_object('pronta', false, 'member_id', null, 'somma', null);
    end if;
  end loop;

  with migliori as (
    select distinct on (r.group_id, r.game, r.member_id) r.game, r.member_id, r.score, r.finished_at
    from public.game_runs r
    where r.group_id = p_group and r.score is not null
    order by r.group_id, r.game, r.member_id, r.score desc, r.finished_at asc
  ), posizioni as (
    select m.game, m.member_id, m.score,
           row_number() over (partition by m.game order by m.score desc, m.finished_at asc)::integer as pos
    from migliori m
  ), totali as (
    select p.member_id, sum(p.pos)::integer as somma, sum(p.score) as punti
    from posizioni p
    group by p.member_id
    having count(*) = 25
  )
  select t.member_id, t.somma into v_membro, v_somma
  from totali t join public.group_members gm on gm.id = t.member_id
  order by t.somma desc, t.punti asc, gm.joined_at desc nulls last, gm.id
  limit 1;

  return jsonb_build_object('pronta', true, 'member_id', v_membro, 'somma', v_somma);
end;
$$;
revoke execute on function public.stella_luminosa(uuid) from public, anon;
grant execute on function public.stella_luminosa(uuid) to authenticated;
