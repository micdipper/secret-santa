-- Correzioni al recupero dell'accesso dopo la revisione del codice (29/11), sopra 20261128100000.
--
--  1. NIENTE PIÙ BLOCCO dopo 5 codici sbagliati: bastava conoscere l'id di un posto (lo vede chiunque abbia il
--     link d'invito) per tenere fuori dal recupero un'altra persona, ogni 15 minuti, per sempre. Il codice ha 80 bit:
--     non si indovina nemmeno provando senza fine, quindi il blocco non proteggeva da niente di reale.
--  2. PASSWORD AL MASSIMO 72 BYTE: bcrypt ne usa 72 e l'accesso (GoTrue) rifiuta quelle più lunghe; scritta
--     direttamente nel database, una password più lunga cambiava ma poi non permetteva più di entrare.
--  3. Recuperare con il codice o cambiare la password chiude anche i link usa-e-getta ancora aperti di quella persona.

create or replace function public.genera_codice_recupero()
returns text
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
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
  on conflict (user_id) do update set code_hash = excluded.code_hash, created_at = now();

  return substr(v_codice, 1, 4) || '-' || substr(v_codice, 5, 4) || '-' || substr(v_codice, 9, 4) || '-' || substr(v_codice, 13, 4);
end;
$$;

-- esito: ok | sbagliato | senza_codice
create or replace function public.recupera_con_codice(p_member_id uuid, p_codice text, p_password text)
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
  if octet_length(p_password) > 72 then
    raise exception 'La password è troppo lunga (al massimo 72 caratteri).';
  end if;

  select * into v_member from public.group_members where id = p_member_id;
  if not found or v_member.user_id is null then
    return query select 'sbagliato'::text, null::text, null::uuid;
    return;
  end if;

  select * into v_rec from private.recovery_codes where user_id = v_member.user_id;
  if not found then
    return query select 'senza_codice'::text, null::text, null::uuid;
    return;
  end if;
  if v_rec.code_hash is distinct from private.impronta_codice(p_codice) then
    return query select 'sbagliato'::text, null::text, null::uuid;
    return;
  end if;

  -- codice giusto: nuova password, sessioni e link vecchi chiusi, codice usato (se ne crea uno nuovo dopo l'ingresso)
  update auth.users
  set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
  where id = v_rec.user_id;
  delete from auth.sessions where user_id = v_rec.user_id;
  delete from private.recovery_codes where user_id = v_rec.user_id;
  delete from private.password_resets where user_id = v_rec.user_id and used_at is null;

  return query select 'ok'::text, u.email::text, v_member.group_id from auth.users u where u.id = v_rec.user_id;
end;
$$;

create or replace function public.cambia_password(p_password text)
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
  if octet_length(p_password) > 72 then
    raise exception 'La password è troppo lunga (al massimo 72 caratteri).';
  end if;

  update auth.users
  set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
  where id = v_uid;

  delete from auth.sessions where user_id = v_uid and id is distinct from v_sessione;
  delete from private.password_resets where user_id = v_uid and used_at is null;
end;
$$;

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
  if octet_length(p_password) > 72 then
    raise exception 'La password è troppo lunga (al massimo 72 caratteri).';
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

-- le colonne del blocco non servono più
alter table private.recovery_codes drop column failed_attempts, drop column locked_until;
