-- Lo sfondo oro olografico (dono per chi ha donato, group_members.dono_oro) diventa un dono del guardaroba:
-- si mette e si toglie dall'editor del personaggio e si vede in ogni posto dove compare la toppa
-- (post, Santa Chat, classifiche...), perché sta nel personaggio: look.accessori contiene "sfondo_oro".
-- Come per gli altri doni, save_avatar lo accetta solo se è stato ricevuto (private.unlocked_accessories).

create or replace function private.unlocked_accessories(p_uid uuid)
returns text[]
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_tutti text[];
begin
  if p_uid is null then
    return array[]::text[];
  end if;
  insert into private.regali_vinti (user_id, regalo)
  select p_uid, r from unnest(private.regali_calcolati(p_uid)) as r
  on conflict do nothing;
  -- chi ha donato (assegnato a mano in group_members.dono_oro): lo sfondo oro è suo per sempre, come ogni dono
  insert into private.regali_vinti (user_id, regalo)
  select p_uid, 'sfondo_oro'
  where exists (select 1 from public.group_members gm where gm.user_id = p_uid and gm.dono_oro)
  on conflict do nothing;

  v_tutti := array(select regalo from private.regali_vinti where user_id = p_uid order by quando, regalo);
  -- i due olografici: per chi ha ricevuto (anche in momenti diversi) tutti e 4 i doni "del sito"
  if v_tutti @> array['sciarpa', 'occhiali', 'super', 'cuciture']::text[]
     and not v_tutti @> array['olografico', 'occhiali_olo']::text[] then
    insert into private.regali_vinti (user_id, regalo)
    values (p_uid, 'olografico'), (p_uid, 'occhiali_olo')
    on conflict do nothing;
    v_tutti := array(select regalo from private.regali_vinti where user_id = p_uid order by quando, regalo);
  end if;
  return v_tutti;
end;
$$;

-- Appena il dono viene assegnato, lo sfondo oro è già acceso nel personaggio (poi la persona lo può togliere dal guardaroba)
create function private.accendi_sfondo_oro()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.dono_oro and new.user_id is not null then
    insert into private.regali_vinti (user_id, regalo) values (new.user_id, 'sfondo_oro') on conflict do nothing;
    update public.profiles
    set look = jsonb_set(look, '{accessori}', coalesce(look->'accessori', '[]'::jsonb) || '"sfondo_oro"'::jsonb), updated_at = now()
    where user_id = new.user_id and not coalesce(look->'accessori', '[]'::jsonb) ? 'sfondo_oro';
  end if;
  return new;
end;
$$;
revoke execute on function private.accendi_sfondo_oro() from public, anon, authenticated;

create trigger sfondo_oro_acceso
  after update of dono_oro on public.group_members
  for each row when (new.dono_oro and not old.dono_oro)
  execute function private.accendi_sfondo_oro();

-- Chi ha già il dono (assegnato prima di questa migrazione): stesso effetto, adesso
insert into private.regali_vinti (user_id, regalo)
select gm.user_id, 'sfondo_oro' from public.group_members gm where gm.dono_oro and gm.user_id is not null
on conflict do nothing;
update public.profiles p
set look = jsonb_set(p.look, '{accessori}', coalesce(p.look->'accessori', '[]'::jsonb) || '"sfondo_oro"'::jsonb), updated_at = now()
where p.user_id in (select gm.user_id from public.group_members gm where gm.dono_oro and gm.user_id is not null)
  and not coalesce(p.look->'accessori', '[]'::jsonb) ? 'sfondo_oro';
