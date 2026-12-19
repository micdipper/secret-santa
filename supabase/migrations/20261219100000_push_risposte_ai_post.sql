-- Notifiche per le risposte ai post delle Novità (richiesta di Marzia, 19/12):
-- all'autore del post: «Tizio ha risposto al tuo post»; agli altri del gruppo: «Tizio ha risposto al post di Caio».
-- Non arriva a chi risponde. Mai il testo della risposta. Tipo «novita» (stesso interruttore dei post), ore di silenzio comprese.
create function private.push_da_risposta()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_nome   text;
  v_chi    text;
  v_autore uuid;
  v_nomeau text;
  r        record;
begin
  select g.name into v_nome from public.groups g where g.id = new.group_id;
  select gm.display_name into v_chi from public.group_members gm where gm.id = new.member_id;
  select e.member_id into v_autore from public.feed_events e where e.id = new.event_id;
  select gm.display_name into v_nomeau from public.group_members gm where gm.id = v_autore;
  for r in
    select gm.id, gm.user_id from public.group_members gm
    where gm.group_id = new.group_id and gm.user_id is not null and gm.id is distinct from new.member_id
  loop
    perform private.push_accoda(
      r.user_id, 'novita', v_nome,
      coalesce(v_chi, 'Qualcuno') || case when r.id = v_autore then ' ha risposto al tuo post'
                                          else ' ha risposto al post di ' || coalesce(v_nomeau, 'qualcuno') end,
      '/gruppo/' || new.group_id || '/novita', 'risposta-' || new.event_id);
  end loop;
  return null;
end;
$$;
create trigger push_da_risposta after insert on public.feed_replies
  for each row execute function private.push_da_risposta();
