-- 1) riscuoti_tutti_doni ora riscuote i nuovi e restituisce TUTTI i miei doni (il telefono ricorda quali ha già mostrato)
--    [{gioco, posizione, oggetti, bonus}], così il pop-up non si perde se si chiude la pagina prima di vederlo.
create or replace function public.riscuoti_tutti_doni(p_group uuid)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_me uuid := private.mio_membro(p_group);
  g integer;
begin
  for g in 1..25 loop
    if not exists (select 1 from public.albero_doni d where d.member_id = v_me and d.gioco = g)
       and exists (select 1 from public.game_runs r where r.group_id = p_group and r.member_id = v_me and r.game = g and r.score is not null)
       and private.gioco_deciso(p_group, g) then
      perform public.riscuoti_doni(p_group, g);
    end if;
  end loop;
  return coalesce((select jsonb_agg(jsonb_build_object('gioco', d.gioco, 'posizione', d.posizione, 'oggetti', to_jsonb(d.chiavi), 'bonus', d.bonus) order by d.gioco)
                   from public.albero_doni d where d.member_id = v_me), '[]'::jsonb);
end;
$$;

-- 2) canale privato dell'albero (chi guarda + saluti): ci entrano e scrivono solo i membri del gruppo
create function private.canale_albero_ok(p_topic text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_topic ~ '^albero:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and exists (
      select 1 from public.group_members gm
      where gm.user_id = (select auth.uid())
        and gm.group_id = case when p_topic ~ '^albero:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then substr(p_topic, 8)::uuid end
    );
$$;
revoke execute on function private.canale_albero_ok(text) from public, anon;
grant execute on function private.canale_albero_ok(text) to authenticated;

create policy "albero: i membri ascoltano il canale" on realtime.messages
  for select to authenticated using (private.canale_albero_ok((select realtime.topic())));
create policy "albero: i membri scrivono sul canale" on realtime.messages
  for insert to authenticated with check (private.canale_albero_ok((select realtime.topic())));
