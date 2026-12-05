-- get_albero deve restituire anche quante persone ha l'albero (la pagina ne ha bisogno per contare le annaffiate):
-- la versione delle bonus scorta l'aveva persa. Tutto il resto è identico.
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
      'persone', v_persone,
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
