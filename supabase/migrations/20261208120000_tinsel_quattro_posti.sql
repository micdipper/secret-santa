-- I posti per i tinsel sull'albero diventano 4 (prima 6) (Marzia, 8/12). Le luci restano 6.
-- I tinsel appesi nei posti 4 e 5 tornano nello scatolone di chi li aveva messi.
update public.albero_oggetti set posto = null, appeso_il = null where tipo = 't' and posto >= 4;

do $$
declare
  v_nome text;
begin
  select c.conname into v_nome from pg_constraint c
  where c.conrelid = 'public.albero_oggetti'::regclass and c.contype = 'c' and pg_get_constraintdef(c.oid) like '%between 0 and 5%';
  if v_nome is not null then
    execute format('alter table public.albero_oggetti drop constraint %I', v_nome);
  end if;
end $$;
alter table public.albero_oggetti add constraint albero_oggetti_posto_check
  check (posto is null or (left(chiave, 1) = 'p' and posto between 0 and 59) or (left(chiave, 1) = 'l' and posto between 0 and 5) or (left(chiave, 1) = 't' and posto between 0 and 3));

-- Quanti tinsel ognuno può appendere: 1 persona 4, 2 persone 2, fino a 5 persone 2, oltre 1 (invariato, tranne il tetto di una persona sola)
create or replace function private.quota_tinsel(p_persone integer)
returns integer language sql immutable set search_path = ''
as $$ select case when p_persone <= 1 then 4 when p_persone = 2 then 2 when p_persone <= 5 then 2 else 1 end $$;

create or replace function public.appendi_oggetto(p_group uuid, p_oggetto uuid, p_posto integer)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_me uuid := private.mio_membro(p_group);
  v public.albero;
  o public.albero_oggetti;
  v_quota integer;
  v_miei integer;
  v_max integer;
begin
  v := private.albero_assicura(p_group);
  if v.sbloccato_il is null or v.crescita < 1 then
    raise exception 'Lo scatolone si usa quando l''albero è cresciuto';
  end if;
  select * into o from public.albero_oggetti x where x.id = p_oggetto and x.group_id = p_group for update;
  if o.id is null or o.member_id is distinct from v_me then
    raise exception 'Non è una cosa del tuo scatolone';
  end if;
  if o.posto is not null then
    raise exception 'È già appesa all''albero';
  end if;
  v_max := case o.tipo when 'p' then 60 when 'l' then 6 else 4 end;
  if p_posto is null or p_posto < 0 or p_posto >= v_max then
    raise exception 'Posto non valido';
  end if;
  v_quota := case o.tipo when 'p' then private.quota_palline(v.persone) when 'l' then private.quota_luci(v.persone) else private.quota_tinsel(v.persone) end;
  select count(*) into v_miei from public.albero_oggetti x where x.member_id = v_me and x.tipo = o.tipo and x.posto is not null;
  if v_miei >= v_quota then
    raise exception 'Hai già appeso tutto quello che puoi (massimo %)', v_quota;
  end if;
  begin
    update public.albero_oggetti set posto = p_posto, appeso_il = now() where id = o.id;
  exception when unique_violation then
    raise exception 'Quel posto è già occupato';
  end;
end;
$$;
