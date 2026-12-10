-- Le lettere che ho tenuto, per mostrarle sul piano della cassettiera in bacheca (senza dover aprire tutto l'albero)
create or replace function public.mie_lettere_tenute(p_group uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_me uuid := private.mio_membro(p_group);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', l.id, 'testo', s.testo, 'da', case when s.firmato then dm.display_name end) order by l.created_at)
    from public.albero_lettere l
    join private.albero_lettere_segreti s on s.lettera_id = l.id
    join public.group_members dm on dm.id = s.da_member_id
    where l.group_id = p_group and l.stato = 'tenuta' and l.per_member_id = v_me), '[]'::jsonb);
end;
$$;
revoke execute on function public.mie_lettere_tenute(uuid) from public, anon;
grant execute on function public.mie_lettere_tenute(uuid) to authenticated;
