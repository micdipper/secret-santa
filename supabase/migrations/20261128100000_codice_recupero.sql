-- Recupero dell'accesso senza email e senza passare dall'organizzatore.
--
--  1. CODICE DI RECUPERO: ogni accesso ne ha uno (16 caratteri, 80 bit), mostrato una sola volta alla
--     persona. Nel database resta solo l'impronta (sha256). Con nome + codice si sceglie una nuova
--     password dalla schermata di accesso (`recupera_con_codice`); dopo 5 tentativi sbagliati la
--     persona è bloccata per 15 minuti (solo il recupero: il login normale non cambia).
--  2. CAMBIA PASSWORD da collegati (`cambia_password`): chiude le altre sessioni, tiene questa.
--  3. Il link "Reimposta password" dell'organizzatore è TOLTO (poco sicuro: chi lo crea potrebbe usarlo).
--     Resta solo come ultima spiaggia, creabile SOLO dal database da chi gestisce il sito
--     (`private.crea_link_reimposta`, mai chiamabile dal browser). Il link è usa-e-getta, vale 24 ore e
--     la persona sceglie da sola la password: nessuno la vede mai.
--
-- Le password restano cifrate (bcrypt) da Supabase Auth: nessuna è mai in chiaro nel database.

-- 1. Codici di recupero ---------------------------------------------------------------------------
create table private.recovery_codes (
  user_id         uuid primary key references auth.users (id) on delete cascade,
  code_hash       text not null,
  failed_attempts int not null default 0,
  locked_until    timestamptz,
  created_at      timestamptz not null default now()
);
alter table private.recovery_codes enable row level security; -- nessuna regola: accesso solo dalle funzioni
revoke all on private.recovery_codes from public, anon, authenticated;

-- Rende uguali "k7qm 4xnp…", "K7QM-4XNP…" e gli errori di lettura più comuni (O→0, I e L→1).
create function private.normalizza_codice(p_codice text)
returns text
language sql immutable set search_path = ''
as $$
  select translate(upper(regexp_replace(coalesce(p_codice, ''), '[^A-Za-z0-9]', '', 'g')), 'OIL', '011');
$$;

create function private.impronta_codice(p_codice text)
returns text
language sql immutable set search_path = ''
as $$
  select encode(extensions.digest(private.normalizza_codice(p_codice), 'sha256'), 'hex');
$$;

-- Crea (o rifà) il codice della persona collegata. Il vecchio smette di valere.
create function public.genera_codice_recupero()
returns text
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  -- 32 simboli senza O, I, L, U: 256 % 32 = 0, quindi ogni simbolo è ugualmente probabile
  v_alfabeto constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  v_byte bytea := extensions.gen_random_bytes(16);
  v_codice text := '';
begin
  if v_uid is null then
    raise exception 'Devi essere collegato.';
  end if;
  for i in 0..15 loop
    v_codice := v_codice || substr(v_alfabeto, (get_byte(v_byte, i) % 32) + 1, 1);
  end loop;

  insert into private.recovery_codes (user_id, code_hash)
  values (v_uid, private.impronta_codice(v_codice))
  on conflict (user_id) do update
    set code_hash = excluded.code_hash, failed_attempts = 0, locked_until = null, created_at = now();

  return substr(v_codice, 1, 4) || '-' || substr(v_codice, 5, 4) || '-' || substr(v_codice, 9, 4) || '-' || substr(v_codice, 13, 4);
end;
$$;

-- La persona collegata ha già un codice? (per ricordarglielo)
create function public.ho_codice_recupero()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from private.recovery_codes where user_id = (select auth.uid()));
$$;

-- Dalla schermata di accesso: nome (posto nel gruppo) + codice + nuova password.
-- Non lancia errori per i codici sbagliati: un errore annullerebbe anche il conteggio dei tentativi.
-- esito: ok | sbagliato | bloccato | senza_codice
create function public.recupera_con_codice(p_member_id uuid, p_codice text, p_password text)
returns table (esito text, login_email text, group_id uuid)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_member public.group_members;
  v_rec private.recovery_codes;
begin
  if char_length(coalesce(p_password, '')) < 8 then
    raise exception 'La password deve avere almeno 8 caratteri.';
  end if;

  select * into v_member from public.group_members where id = p_member_id;
  if not found or v_member.user_id is null then
    return query select 'sbagliato'::text, null::text, null::uuid;
    return;
  end if;

  select * into v_rec from private.recovery_codes where user_id = v_member.user_id for update;
  if not found then
    return query select 'senza_codice'::text, null::text, null::uuid;
    return;
  end if;
  if v_rec.locked_until is not null and v_rec.locked_until > now() then
    return query select 'bloccato'::text, null::text, null::uuid;
    return;
  end if;

  if v_rec.code_hash is distinct from private.impronta_codice(p_codice) then
    if v_rec.failed_attempts + 1 >= 5 then
      update private.recovery_codes set failed_attempts = 0, locked_until = now() + interval '15 minutes'
      where user_id = v_rec.user_id;
      return query select 'bloccato'::text, null::text, null::uuid;
    else
      update private.recovery_codes set failed_attempts = failed_attempts + 1 where user_id = v_rec.user_id;
      return query select 'sbagliato'::text, null::text, null::uuid;
    end if;
    return;
  end if;

  -- codice giusto: nuova password, sessioni vecchie chiuse, codice usato (se ne crea uno nuovo dopo l'ingresso)
  update auth.users
  set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
  where id = v_rec.user_id;
  delete from auth.sessions where user_id = v_rec.user_id;
  delete from private.recovery_codes where user_id = v_rec.user_id;

  return query select 'ok'::text, u.email::text, v_member.group_id from auth.users u where u.id = v_rec.user_id;
end;
$$;

-- 2. Cambia password da collegati -------------------------------------------------------------------
-- Non chiede la vecchia password (serve a chi l'ha dimenticata ma è ancora collegato).
-- Chiude tutte le altre sessioni di questa persona e tiene quella in uso.
create function public.cambia_password(p_password text)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_sessione uuid := nullif((select auth.jwt() ->> 'session_id'), '')::uuid;
begin
  if v_uid is null then
    raise exception 'Devi essere collegato.';
  end if;
  if char_length(coalesce(p_password, '')) < 8 then
    raise exception 'La password deve avere almeno 8 caratteri.';
  end if;

  update auth.users
  set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
  where id = v_uid;

  delete from auth.sessions where user_id = v_uid and id is distinct from v_sessione;
end;
$$;

-- 3. Link usa-e-getta: solo dal database -------------------------------------------------------------
drop function public.create_password_reset(uuid);
delete from private.password_resets where used_at is null; -- i link già creati dagli organizzatori non valgono più
alter table private.password_resets alter column created_by drop not null; -- ora li crea il database, non una persona

-- Per chi gestisce il sito (SQL editor di Supabase). Restituisce il pezzo di indirizzo da aggiungere al sito:
--   select private.crea_link_reimposta('<id del posto in group_members>');
create function private.crea_link_reimposta(p_member_id uuid)
returns text
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_member public.group_members;
  v_token text;
begin
  select * into v_member from public.group_members where id = p_member_id;
  if not found then
    raise exception 'Posto non trovato.';
  end if;
  if v_member.user_id is null then
    raise exception 'Questa persona non è ancora entrata: non ha una password da reimpostare.';
  end if;

  delete from private.password_resets where member_id = p_member_id and used_at is null;
  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into private.password_resets (token_hash, member_id, user_id)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), p_member_id, v_member.user_id);
  return '/reimposta/' || v_token;
end;
$$;

-- Aperto dal link: come prima, ma toglie anche il codice di recupero (la persona ne crea uno nuovo subito dopo).
create or replace function public.use_password_reset(p_token text, p_password text)
returns table (login_email text, group_id uuid)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_reset private.password_resets;
  v_group uuid;
begin
  if char_length(coalesce(p_password, '')) < 8 then
    raise exception 'La password deve avere almeno 8 caratteri.';
  end if;

  select * into v_reset from private.password_resets
  where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
  for update;

  if not found or v_reset.used_at is not null or v_reset.expires_at < now() then
    raise exception 'Questo link non è più valido. Chiedi un link nuovo a chi gestisce il sito.';
  end if;

  update auth.users
  set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
  where id = v_reset.user_id;

  delete from auth.sessions where user_id = v_reset.user_id;
  delete from private.recovery_codes where user_id = v_reset.user_id;

  update private.password_resets set used_at = now() where token_hash = v_reset.token_hash;
  select gm.group_id into v_group from public.group_members gm where gm.id = v_reset.member_id;

  return query select u.email::text, v_group from auth.users u where u.id = v_reset.user_id;
end;
$$;

-- Permessi: nessuna di queste funzioni è per l'organizzatore.
revoke execute on function private.normalizza_codice(text), private.impronta_codice(text) from public, anon, authenticated;
revoke execute on function private.crea_link_reimposta(uuid) from public, anon, authenticated;
revoke execute on function public.genera_codice_recupero() from public, anon;
revoke execute on function public.ho_codice_recupero() from public, anon;
revoke execute on function public.cambia_password(text) from public, anon;
revoke execute on function public.recupera_con_codice(uuid, text, text) from public;
grant execute on function public.genera_codice_recupero() to authenticated;
grant execute on function public.ho_codice_recupero() to authenticated;
grant execute on function public.cambia_password(text) to authenticated;
grant execute on function public.recupera_con_codice(uuid, text, text) to anon, authenticated;
