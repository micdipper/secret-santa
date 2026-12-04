-- ⚠ ATTENZIONE: la funzione private.push_promemoria() qui sotto (giochi) usa il VECCHIO calendario (ultimi 5 giorni prima dello scambio).
-- È stata sostituita da 20261204150000_push_promemoria_calendario.sql (ramo claude/inspiring-noether-oy4x3b), che legge il calendario
-- per gruppo (public.group_games) e tace durante la manutenzione dei giochi. Sul database vero vale già quella.
-- Non riapplicare questo file da solo dopo quella: rimetterebbe il vecchio calendario.

-- Notifiche sul telefono (Web Push). Piano: PIANO-NOTIFICHE.md.
-- Schema: iscrizioni dei telefoni + preferenze + una "coda" (outbox) che i trigger riempiono e che il sito
-- (app/api/push, chiamata ogni minuto da pg_cron: supabase/push-cron.sql) svuota mandando le notifiche vere.
-- Qui dentro NON c'è nessuna chiamata di rete: così si prova tutto in un Postgres locale.

-- ---------------------------------------------------------------------
-- 1) Iscrizioni dei telefoni e preferenze
-- ---------------------------------------------------------------------
-- Ogni gruppo è un'identità a sé (un accesso per gruppo), e un telefono ha UNA sola iscrizione push:
-- la stessa iscrizione si registra per ogni accesso che si apre da quel telefono (portachiavi).
create table public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  endpoint   text not null check (char_length(endpoint) between 20 and 1000 and endpoint like 'https://%'),
  p256dh     text not null check (char_length(p256dh) between 20 and 200),
  auth       text not null check (char_length(auth) between 10 and 100),
  created_at timestamptz not null default now(),
  unique (user_id, endpoint)
);
create index push_subscriptions_endpoint_idx on public.push_subscriptions (endpoint);

create table public.push_preferenze (
  user_id uuid primary key references auth.users (id) on delete cascade,
  chat    boolean not null default true,
  novita  boolean not null default true,
  giochi  boolean not null default true,
  albero  boolean not null default true
);

alter table public.push_subscriptions enable row level security;
alter table public.push_preferenze enable row level security;
revoke all on public.push_subscriptions, public.push_preferenze from anon, authenticated;
-- niente policy e niente grant: si passa solo dalle funzioni qui sotto (le chiavi delle iscrizioni non escono mai)

create function public.registra_push(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
begin
  if v_me is null then
    raise exception 'Non sei collegato';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (v_me, p_endpoint, p_p256dh, p_auth)
  on conflict (user_id, endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth;
  -- al massimo 5 telefoni a persona: si tengono i più recenti
  delete from public.push_subscriptions s
  where s.user_id = v_me and s.id in (
    select id from public.push_subscriptions where user_id = v_me order by created_at desc offset 5
  );
end;
$$;

create function public.togli_push(p_endpoint text)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.push_subscriptions where user_id = (select auth.uid()) and endpoint = p_endpoint;
$$;

-- Le mie preferenze (di base tutto acceso) e se questo telefono è iscritto
create function public.mie_preferenze_push(p_endpoint text default null)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'chat', coalesce(p.chat, true), 'novita', coalesce(p.novita, true),
    'giochi', coalesce(p.giochi, true), 'albero', coalesce(p.albero, true),
    'iscritto', exists (select 1 from public.push_subscriptions s
                        where s.user_id = (select auth.uid()) and s.endpoint = p_endpoint)
  )
  from (select 1) x
  left join public.push_preferenze p on p.user_id = (select auth.uid())
  where (select auth.uid()) is not null
$$;

create function public.salva_preferenze_push(p_chat boolean, p_novita boolean, p_giochi boolean, p_albero boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
begin
  if v_me is null then
    raise exception 'Non sei collegato';
  end if;
  insert into public.push_preferenze (user_id, chat, novita, giochi, albero)
  values (v_me, coalesce(p_chat, true), coalesce(p_novita, true), coalesce(p_giochi, true), coalesce(p_albero, true))
  on conflict (user_id) do update
    set chat = excluded.chat, novita = excluded.novita, giochi = excluded.giochi, albero = excluded.albero;
end;
$$;

revoke execute on function public.registra_push(text, text, text), public.togli_push(text),
  public.mie_preferenze_push(text), public.salva_preferenze_push(boolean, boolean, boolean, boolean) from public, anon;
grant execute on function public.registra_push(text, text, text), public.togli_push(text),
  public.mie_preferenze_push(text), public.salva_preferenze_push(boolean, boolean, boolean, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- 2) La coda
-- ---------------------------------------------------------------------
create table private.push_coda (
  id             bigint generated always as identity primary key,
  user_id        uuid not null references auth.users (id) on delete cascade,
  tipo           text not null check (tipo in ('chat', 'novita', 'giochi', 'albero')),
  titolo         text not null,
  corpo          text not null,
  url            text not null,
  tag            text,                    -- notifiche con lo stesso tag si sostituiscono sul telefono
  chiave         text,                    -- evita i doppioni dei promemoria (stessa persona, stessa chiave)
  consegna_dopo  timestamptz not null,
  creata_at      timestamptz not null default now(),
  inviata_at     timestamptz
);
create unique index push_coda_chiave_idx on private.push_coda (user_id, chiave) where chiave is not null;
create index push_coda_da_inviare_idx on private.push_coda (consegna_dopo) where inviata_at is null;

-- Ore di silenzio (ora italiana): dalle 22 alle 8 non suona niente, le notifiche aspettano le 8 del mattino.
create function private.push_quando(p_adesso timestamptz)
returns timestamptz
language sql immutable set search_path = ''
as $$
  select case
    when extract(hour from p_adesso at time zone 'Europe/Rome') >= 22
      then (((p_adesso at time zone 'Europe/Rome')::date + 1)::timestamp + interval '8 hours') at time zone 'Europe/Rome'
    when extract(hour from p_adesso at time zone 'Europe/Rome') < 8
      then (((p_adesso at time zone 'Europe/Rome')::date)::timestamp + interval '8 hours') at time zone 'Europe/Rome'
    else p_adesso
  end
$$;

-- Mette in coda una notifica per una persona (solo se ha almeno un telefono iscritto e quel tipo acceso)
create function private.push_accoda(p_user uuid, p_tipo text, p_titolo text, p_corpo text, p_url text,
                                    p_tag text default null, p_chiave text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_pref public.push_preferenze;
  v_si   boolean := true;
begin
  if p_user is null or not exists (select 1 from public.push_subscriptions s where s.user_id = p_user) then
    return;
  end if;
  select * into v_pref from public.push_preferenze where user_id = p_user;
  if found then
    v_si := case p_tipo when 'chat' then v_pref.chat when 'novita' then v_pref.novita
                        when 'giochi' then v_pref.giochi else v_pref.albero end;
  end if;
  if not v_si then
    return;
  end if;
  insert into private.push_coda (user_id, tipo, titolo, corpo, url, tag, chiave, consegna_dopo)
  values (p_user, p_tipo, p_titolo, p_corpo, p_url, p_tag, p_chiave, private.push_quando(private.adesso()))
  on conflict do nothing;
end;
$$;
revoke execute on function private.push_accoda(uuid, text, text, text, text, text, text), private.push_quando(timestamptz)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3) Trigger: Santa Chat e post delle Novità
-- ---------------------------------------------------------------------
-- Il testo dei messaggi NON va mai nella notifica (si vede dalla schermata bloccata) e non rivela chi scrive:
-- chi riceve sa già di avere un Babbo, chi regala sa già a chi regala.
create function private.push_da_santa_message()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_nome text;
  v_user uuid;
begin
  select g.name into v_nome from public.groups g where g.id = new.group_id;
  if new.dal_babbo then
    select gm.user_id into v_user from public.group_members gm where gm.id = new.receiver_member_id;
    perform private.push_accoda(v_user, 'chat', 'Santa Chat · ' || v_nome, 'Il tuo Babbo Segreto ti ha scritto',
                                '/gruppo/' || new.group_id || '/santa-chat', 'chat-' || new.group_id);
  else
    select gm.user_id into v_user
    from public.assignments a join public.group_members gm on gm.id = a.giver_member_id
    where a.group_id = new.group_id and a.receiver_member_id = new.receiver_member_id;
    perform private.push_accoda(v_user, 'chat', 'Santa Chat · ' || v_nome, 'Ti ha risposto la persona a cui fai il regalo',
                                '/gruppo/' || new.group_id || '/santa-chat', 'chat-' || new.group_id);
  end if;
  return null;
end;
$$;
create trigger push_da_santa_message after insert on public.santa_messages
  for each row execute function private.push_da_santa_message();

create function private.push_da_feed()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_nome  text;
  v_autor text;
  r       record;
begin
  if new.tipo <> 'post' then
    return null;
  end if;
  select g.name into v_nome from public.groups g where g.id = new.group_id;
  select gm.display_name into v_autor from public.group_members gm where gm.id = new.member_id;
  for r in
    select gm.user_id from public.group_members gm
    where gm.group_id = new.group_id and gm.user_id is not null and gm.id is distinct from new.member_id
  loop
    perform private.push_accoda(r.user_id, 'novita', v_nome, coalesce(v_autor, 'Qualcuno') || ' ha postato nelle Novità',
                                '/gruppo/' || new.group_id || '/novita', 'novita-' || new.group_id);
  end loop;
  return null;
end;
$$;
create trigger push_da_feed after insert on public.feed_events
  for each row execute function private.push_da_feed();

-- ---------------------------------------------------------------------
-- 4) Promemoria a orario (li lancia pg_cron ogni ora; i doppioni li ferma la chiave)
-- ---------------------------------------------------------------------
-- Albero (PIANO-ALBERO.md, ramo claude/inspiring-noether-oy4x3b): 2 annaffiate al giorno a testa, finché l'albero cresce.
-- Le tabelle dell'albero possono non esserci ancora (la migrazione dell'albero si applica a parte): in quel caso non fa niente.
-- Mattina (9-18): a chi non ha ancora annaffiato oggi. Sera (dalle 18): a chi ha ancora annaffiate libere.
create function private.push_promemoria_albero()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_ora  integer := extract(hour from private.adesso() at time zone 'Europe/Rome');
  v_oggi date := private.oggi_roma();
  r      record;
begin
  if to_regclass('public.albero') is null or to_regclass('public.albero_annaffiate') is null or v_ora < 9 or v_ora >= 22 then
    return;
  end if;
  for r in
    select a.group_id as gruppo, g.name as nome, gm.user_id,
           (select count(*) from public.albero_annaffiate x
            where x.member_id = gm.id and x.giorno = v_oggi and not x.bonus) as fatte
    from public.albero a
    join public.groups g on g.id = a.group_id
    join public.group_members gm on gm.group_id = a.group_id and gm.user_id is not null
    where a.sbloccato_il is not null and a.crescita < 1
  loop
    if v_ora < 18 and r.fatte = 0 then
      perform private.push_accoda(r.user_id, 'albero', 'Albero · ' || r.nome, 'L''albero ha sete: oggi puoi annaffiarlo 2 volte',
                                  '/gruppo/' || r.gruppo || '/albero', null, 'albero-mattina:' || r.gruppo || ':' || v_oggi);
    elsif v_ora >= 18 and r.fatte < 2 then
      perform private.push_accoda(r.user_id, 'albero', 'Albero · ' || r.nome,
                                  'Ultime ore per annaffiare l''albero: ' ||
                                    case when r.fatte = 1 then 'ti resta 1 annaffiata' else 'ti restano 2 annaffiate' end,
                                  '/gruppo/' || r.gruppo || '/albero', null, 'albero-sera:' || r.gruppo || ':' || v_oggi);
    end if;
  end loop;
end;
$$;
revoke execute on function private.push_promemoria_albero() from public, anon, authenticated;

-- Gioco nuovo: dalle 9 alle 18 del giorno in cui si apre. Ultime ore: dalle 18, solo a chi ha ancora tentativi.
create function private.push_promemoria()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_ora   integer := extract(hour from private.adesso() at time zone 'Europe/Rome');
  v_oggi  date := private.oggi_roma();
  r       record;
begin
  perform private.push_promemoria_albero();
  if v_ora < 9 or v_ora >= 22 then
    return 0;
  end if;
  for r in
    select g.id as gruppo, g.name as nome, k as gioco, gm.user_id, gm.id as member,
           (select count(*) from public.game_runs gr where gr.member_id = gm.id and gr.game = k) as fatti
    from public.groups g
    join public.group_members gm on gm.group_id = g.id and gm.user_id is not null
    cross join generate_series(1, 5) k
    where g.giochi_attivi and g.exchange_date is not null and g.exchange_date - (5 - k) = v_oggi
  loop
    if v_ora < 18 then
      perform private.push_accoda(r.user_id, 'giochi', 'Mini giochi · ' || r.nome, 'Si è aperto un nuovo gioco: hai 3 tentativi!',
                                  '/gruppo/' || r.gruppo || '/giochi', null, 'gioco-inizio:' || r.gruppo || ':' || r.gioco);
    end if;
    if v_ora >= 18 and r.fatti < 3 then
      perform private.push_accoda(r.user_id, 'giochi', 'Mini giochi · ' || r.nome,
                                  'Ultime ore: il gioco chiude a mezzanotte e ' ||
                                    case when r.fatti = 2 then 'ti resta 1 tentativo' else 'ti restano ' || (3 - r.fatti) || ' tentativi' end,
                                  '/gruppo/' || r.gruppo || '/giochi', null, 'gioco-fine:' || r.gruppo || ':' || r.gioco);
    end if;
  end loop;
  return 1;
end;
$$;
revoke execute on function private.push_promemoria() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 5) Per il sito (solo il server, con la chiave segreta)
-- ---------------------------------------------------------------------
-- Prende le notifiche pronte (e le segna già come inviate: al massimo una volta), con i telefoni dove mandarle.
create function public.push_da_inviare(p_max integer default 200)
returns table (id bigint, tipo text, titolo text, corpo text, url text, tag text, endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.push_promemoria();
  delete from private.push_coda c where c.creata_at < now() - interval '2 days';
  return query
  with prese as (
    update private.push_coda c set inviata_at = now()
    where c.id in (
      select c2.id from private.push_coda c2
      where c2.inviata_at is null
        and c2.consegna_dopo <= private.adesso()
        and c2.consegna_dopo > private.adesso() - interval '12 hours' -- più vecchie di così non servono più
      order by c2.id limit greatest(least(p_max, 500), 1)
      for update skip locked
    )
    returning c.id, c.user_id, c.tipo, c.titolo, c.corpo, c.url, c.tag
  )
  select p.id, p.tipo, p.titolo, p.corpo, p.url, p.tag, s.endpoint, s.p256dh, s.auth
  from prese p join public.push_subscriptions s on s.user_id = p.user_id;
end;
$$;

-- Telefoni che Apple/Google dicono spenti (404/410): si tolgono
create function public.push_togli_spente(p_endpoints text[])
returns integer
language sql security definer set search_path = ''
as $$
  with d as (delete from public.push_subscriptions where endpoint = any (p_endpoints) returning 1)
  select count(*)::integer from d
$$;

revoke execute on function public.push_da_inviare(integer), public.push_togli_spente(text[]) from public, anon, authenticated;
grant execute on function public.push_da_inviare(integer), public.push_togli_spente(text[]) to service_role;
