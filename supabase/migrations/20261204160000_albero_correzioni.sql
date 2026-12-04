-- Correzioni dopo la revisione del codice dell'albero.
-- 1) Sblocco: non basta che i già entrati abbiano finito. Servono tutti i nomi entrati, oppure l'estrazione fatta (da lì l'invito
--    non vale più e `persone` non cambia). Prima l'albero poteva svegliarsi con l'organizzatore da solo e `persone` = 1.
-- 2) La scheda nella pagina del gruppo legge lo stato senza scrivere (`stato_albero`); `get_albero` resta per la pagina dell'albero.
-- 3) Regali e lettere: solo ad albero cresciuto e solo a chi è già entrato nel gruppo.

create function private.albero_sbloccabile(p_group uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.group_members gm where gm.group_id = p_group and gm.user_id is not null)
     and not exists (
       select 1 from public.group_members gm
       where gm.group_id = p_group and gm.user_id is not null
         and (not exists (select 1 from public.quiz_results q where q.group_id = p_group and q.user_id = gm.user_id)
              or not exists (select 1 from public.moodboard_items mi where mi.member_id = gm.id)))
     and (not exists (select 1 from public.group_members gm where gm.group_id = p_group and gm.user_id is null)
          or exists (select 1 from public.groups g where g.id = p_group and g.status <> 'aperto'))
$$;

create or replace function private.albero_assicura(p_group uuid)
returns public.albero
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v public.albero;
begin
  insert into public.albero (group_id) values (p_group) on conflict (group_id) do nothing;
  select * into v from public.albero where group_id = p_group for update;
  if v.sbloccato_il is null and private.albero_sbloccabile(p_group) then
    update public.albero set sbloccato_il = now(),
      persone = least(50, (select count(*) from public.group_members gm where gm.group_id = p_group and gm.user_id is not null))
    where group_id = p_group returning * into v;
  end if;
  return v;
end;
$$;

create function public.stato_albero(p_group uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v public.albero;
begin
  perform private.mio_membro(p_group);
  select * into v from public.albero where group_id = p_group;
  return jsonb_build_object(
    'sbloccato', coalesce(v.sbloccato_il is not null, false) or private.albero_sbloccabile(p_group),
    'crescita', coalesce(v.crescita, 0),
    'finito', coalesce(v.finito_il is not null, false));
end;
$$;
revoke execute on function public.stato_albero(uuid), private.albero_sbloccabile(uuid) from public, anon;
grant execute on function public.stato_albero(uuid) to authenticated;
revoke execute on function private.albero_sbloccabile(uuid) from authenticated;

create or replace function public.fai_regalo(
  p_group uuid, p_oggetto uuid, p_per uuid,
  p_carta text, p_motivo text, p_fiocco text, p_etichetta text, p_punti text, p_firmato boolean
)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_me uuid := private.mio_membro(p_group);
  o public.albero_oggetti;
  v_id uuid;
  v_punti text := coalesce(nullif(p_punti, ''), repeat('.', 960));
begin
  if not exists (select 1 from public.albero a where a.group_id = p_group and a.finito_il is not null) then
    raise exception 'Lo scatolone si usa quando l''albero è cresciuto';
  end if;
  select * into o from public.albero_oggetti x where x.id = p_oggetto and x.group_id = p_group for update;
  if o.id is null or o.member_id is distinct from v_me or o.posto is not null then
    raise exception 'Puoi regalare solo cose del tuo scatolone';
  end if;
  if (select count(*) from public.albero_oggetti x where x.member_id = v_me and x.chiave = o.chiave and x.posto is null) < 2 then
    raise exception 'Puoi regalare solo i doppioni';
  end if;
  if p_per is null or p_per = v_me or not exists (select 1 from public.group_members gm where gm.id = p_per and gm.group_id = p_group and gm.user_id is not null) then
    raise exception 'Scegli a chi regalarlo';
  end if;
  if (select count(*) from public.albero_regali r where r.group_id = p_group) >= 10 then
    raise exception 'Sotto l''albero non c''è più posto: aspetta che qualcuno apra i suoi regali';
  end if;
  insert into public.albero_regali (group_id, per_member_id, carta, motivo, fiocco, etichetta, punti)
  values (p_group, p_per, p_carta, p_motivo, p_fiocco, p_etichetta, v_punti)
  returning id into v_id;
  insert into private.albero_regali_segreti (regalo_id, da_member_id, chiave, firmato) values (v_id, v_me, o.chiave, coalesce(p_firmato, false));
  delete from public.albero_oggetti where id = o.id;
  return v_id;
end;
$$;

create or replace function public.scrivi_lettera(p_group uuid, p_per uuid, p_testo text, p_firmato boolean)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_me uuid := private.mio_membro(p_group);
  v_t text := btrim(coalesce(p_testo, ''));
  v_id uuid;
begin
  if not exists (select 1 from public.albero a where a.group_id = p_group and a.finito_il is not null) then
    raise exception 'Le lettere si scrivono quando l''albero è cresciuto';
  end if;
  if p_per is null or p_per = v_me or not exists (select 1 from public.group_members gm where gm.id = p_per and gm.group_id = p_group and gm.user_id is not null) then
    raise exception 'Scegli a chi scrivere';
  end if;
  if char_length(v_t) = 0 then
    raise exception 'La lettera è vuota';
  end if;
  if char_length(v_t) > 150 then
    raise exception 'La lettera è troppo lunga (massimo 150 caratteri)';
  end if;
  if exists (select 1 from private.albero_lettere_segreti s where s.group_id = p_group and s.da_member_id = v_me) then
    raise exception 'Hai già scritto la tua lettera';
  end if;
  if (select count(*) from public.albero_lettere l where l.group_id = p_group and l.stato = 'sull_albero') >= 14 then
    raise exception 'Sull''albero non c''è più posto per le lettere';
  end if;
  insert into public.albero_lettere (group_id, per_member_id) values (p_group, p_per) returning id into v_id;
  insert into private.albero_lettere_segreti (lettera_id, group_id, da_member_id, testo, firmato)
  values (v_id, p_group, v_me, private.censura_nomi(p_group, v_t), coalesce(p_firmato, false));
  return v_id;
end;
$$;
