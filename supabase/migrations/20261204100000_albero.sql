-- L'albero del gruppo (PIANO-ALBERO.md): crescita, annaffiate, scatolone di ognuno, cose appese, regali, lettere, doni dei minigiochi.
--
-- Regole di sicurezza:
--  · Tutto si scrive SOLO con le funzioni qui sotto (security definer); le tabelle non si toccano dal sito.
--  · Mittente dei regali e delle lettere, e cosa c'è dentro un regalo, stanno in tabelle PRIVATE (private.*): nessuno le legge,
--    né il destinatario né l'organizzatore; il destinatario le vede solo aprendo il regalo / leggendo la lettera.
--  · Il contenuto dello scatolone è visibile solo al proprietario; le cose APPESE sono visibili a tutto il gruppo.
--  · Se una persona sparisce dal gruppo, le sue cose APPESE restano sull'albero (member_id diventa null), quelle nello scatolone si perdono.
--  · Quando un gruppo viene cancellato (fine Secret Santa) tutto sparisce a cascata.
--
-- Catalogo (82 voci): 70 palline (16 lisce + 50 decorate + 4 speciali), 6 colori di luci, 6 colori di tinsel.
-- Le chiavi sono le stesse di lib/albero.ts (chiavePallina): p|forma|colore|motivo, l|colore, t|colore.
-- Un DOPPIONE è un'altra riga con la stessa chiave: nessun tetto (×2, ×3, ×4…).
-- ⚠ Le 25 minigiochi (altro ramo): riscuoti_doni() non assume quanti sono; basta che private.gioco_deciso() sappia dire
--   quando un gioco è chiuso.

-- ---------------------------------------------------------------------
-- Catalogo
-- ---------------------------------------------------------------------
create table public.albero_catalogo (
  chiave   text primary key,
  tipo     text not null check (tipo in ('pallina', 'luce', 'tinsel')),
  forma    text,
  colore   text not null,
  motivo   text,
  speciale boolean not null default false
);

-- 16 lisce: 4 forme × 4 colori
insert into public.albero_catalogo (chiave, tipo, forma, colore, motivo)
select 'p|' || f || '|' || c || '|tinta', 'pallina', f, c, 'tinta'
from unnest(array['tonda', 'goccia', 'ghiacciolo', 'pigna']) f,
     unnest(array['vermiglio', 'verde', 'oro', 'crema']) c;

-- 50 decorate: 5 coppie di colori × (rotonda e goccia: rete, stelline, squame; ghiacciolo e pigna: rete, squame)
insert into public.albero_catalogo (chiave, tipo, forma, colore, motivo)
select 'p|' || fm.f || '|' || c || '|' || fm.m, 'pallina', fm.f, c, fm.m
from (values
  ('tonda', 'rete'), ('tonda', 'stelline'), ('tonda', 'squame'),
  ('goccia', 'rete'), ('goccia', 'stelline'), ('goccia', 'squame'),
  ('ghiacciolo', 'rete'), ('ghiacciolo', 'squame'),
  ('pigna', 'rete'), ('pigna', 'squame')
) as fm (f, m),
unnest(array['vermiglio-crema', 'verde-oro', 'crema-oro', 'blu-crema', 'viola-crema']) c;

-- 4 speciali
insert into public.albero_catalogo (chiave, tipo, forma, colore, motivo, speciale) values
  ('p|tonda|olo|', 'pallina', 'tonda', 'olo', null, true),
  ('p|goccia|brina|', 'pallina', 'goccia', 'brina', null, true),
  ('p|pigna|neon|', 'pallina', 'pigna', 'neon', null, true),
  ('p|fiocco|brina|', 'pallina', 'fiocco', 'brina', null, true);

-- luci e tinsel
insert into public.albero_catalogo (chiave, tipo, colore)
select 'l|' || c, 'luce', c from unnest(array['verde', 'rosso', 'oro', 'bianco', 'blu', 'viola']) c;
insert into public.albero_catalogo (chiave, tipo, colore)
select 't|' || c, 'tinsel', c from unnest(array['rosso', 'verde', 'argento', 'oro', 'blu', 'viola']) c;

do $$
begin
  if (select count(*) from public.albero_catalogo) <> 82
     or (select count(*) from public.albero_catalogo where tipo = 'pallina') <> 70
     or (select count(*) from public.albero_catalogo where tipo = 'pallina' and not speciale and motivo = 'tinta') <> 16
     or (select count(*) from public.albero_catalogo where tipo = 'pallina' and not speciale and motivo <> 'tinta') <> 50 then
    raise exception 'Catalogo dell''albero sbagliato';
  end if;
end $$;

alter table public.albero_catalogo enable row level security;
revoke all on public.albero_catalogo from anon, authenticated;
grant select on public.albero_catalogo to authenticated;
create policy "catalogo albero: leggibile da chi è collegato"
  on public.albero_catalogo for select to authenticated using (true);

-- ---------------------------------------------------------------------
-- Tabelle
-- ---------------------------------------------------------------------
-- Un albero per gruppo (si crea la prima volta che qualcuno lo apre)
create table public.albero (
  group_id     uuid primary key references public.groups (id) on delete cascade,
  sbloccato_il timestamptz,                                   -- null = ancora bloccato
  persone      integer check (persone between 1 and 50),      -- quante persone c'erano allo sblocco (fissa il valore di un'annaffiata)
  crescita     numeric(10, 8) not null default 0 check (crescita between 0 and 1),
  finito_il    timestamptz,
  created_at   timestamptz not null default now()
);

-- Annaffiate: 2 al giorno a persona (giorno ora di Roma); le bonus del podio non contano nelle 2 e valgono metà
create table public.albero_annaffiate (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.groups (id) on delete cascade,
  member_id  uuid not null references public.group_members (id) on delete cascade,
  giorno     date not null,
  ordine     smallint not null check (ordine between 0 and 2),   -- 1 e 2 normali, 0 bonus
  bonus      boolean not null default false,
  valore     numeric(10, 8) not null check (valore > 0),
  created_at timestamptz not null default now(),
  check ((bonus and ordine = 0) or (not bonus and ordine in (1, 2)))
);
create unique index albero_annaffiate_giorno_uidx on public.albero_annaffiate (member_id, giorno, ordine) where not bonus;
create index albero_annaffiate_group_idx on public.albero_annaffiate (group_id);

-- Lo scatolone di ognuno (e, se `posto` non è null, quello che è appeso all'albero)
create table public.albero_oggetti (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.groups (id) on delete cascade,
  member_id  uuid references public.group_members (id) on delete set null,   -- se la persona sparisce, le cose appese restano sull'albero
  chiave     text not null references public.albero_catalogo (chiave),
  tipo       text generated always as (left(chiave, 1)) stored,        -- p, l, t
  origine    text not null check (origine in ('iniziale', 'gioco', 'regalo')),
  gioco      integer,
  posto      smallint,                                                 -- palline 0-59, luci e tinsel 0-5
  appeso_il  timestamptz,
  created_at timestamptz not null default now(),
  check (posto is null or (left(chiave, 1) = 'p' and posto between 0 and 59) or (left(chiave, 1) in ('l', 't') and posto between 0 and 5))
);
create unique index albero_oggetti_posto_uidx on public.albero_oggetti (group_id, tipo, posto) where posto is not null;
create index albero_oggetti_member_idx on public.albero_oggetti (member_id);
create index albero_oggetti_group_idx on public.albero_oggetti (group_id);

create function private.albero_membro_via()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.albero_oggetti where member_id = old.id and posto is null;
  return old;
end;
$$;
create trigger albero_membro_via before delete on public.group_members
  for each row execute function private.albero_membro_via();

-- Doni già riscossi per ogni minigioco (così non si riscuote due volte)
create table public.albero_doni (
  member_id  uuid not null references public.group_members (id) on delete cascade,
  gioco      integer not null,
  group_id   uuid not null references public.groups (id) on delete cascade,
  posizione  integer not null,
  chiavi     text[] not null,
  bonus      integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (member_id, gioco)
);
create index albero_doni_group_idx on public.albero_doni (group_id);

-- Regali sotto l'albero: qui solo l'aspetto (lo vedono tutti); cosa c'è dentro e da chi arriva sta in private.albero_regali_segreti
create table public.albero_regali (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid not null references public.groups (id) on delete cascade,
  per_member_id uuid not null references public.group_members (id) on delete cascade,
  carta         text not null check (carta in ('vermiglio', 'notte', 'verde', 'senape', 'rosa', 'crema')),
  motivo        text not null check (motivo in ('tinta', 'pois', 'zucchero', 'tartan', 'maglia', 'velluto')),
  fiocco        text not null check (fiocco in ('oro', 'argento', 'vermiglio', 'crema', 'abete', 'rosa')),
  etichetta     text not null check (etichetta in ('crema', 'vermiglio', 'verde', 'senape', 'rosa', 'notte')),
  punti         text not null default repeat('.', 960) check (char_length(punti) = 960 and punti ~ '^[0-7.]+$'),  -- il ricamo: 40 × 24
  created_at    timestamptz not null default now()
);
create index albero_regali_group_idx on public.albero_regali (group_id);
create index albero_regali_per_idx on public.albero_regali (per_member_id);

create table private.albero_regali_segreti (
  regalo_id    uuid primary key references public.albero_regali (id) on delete cascade,
  da_member_id uuid not null references public.group_members (id) on delete cascade,
  chiave       text not null references public.albero_catalogo (chiave),
  firmato      boolean not null
);
alter table private.albero_regali_segreti enable row level security; -- nessuna regola: si tocca solo dalle funzioni

-- Lettere incastrate tra i rami (qui chi la riceve e se è sull'albero o tenuta; testo e mittente sono privati)
create table public.albero_lettere (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid not null references public.groups (id) on delete cascade,
  per_member_id uuid not null references public.group_members (id) on delete cascade,
  stato         text not null default 'sull_albero' check (stato in ('sull_albero', 'tenuta')),
  created_at    timestamptz not null default now()
);
create index albero_lettere_group_idx on public.albero_lettere (group_id);
create index albero_lettere_per_idx on public.albero_lettere (per_member_id);

create table private.albero_lettere_segreti (
  lettera_id   uuid primary key references public.albero_lettere (id) on delete cascade,
  group_id     uuid not null references public.groups (id) on delete cascade,
  da_member_id uuid not null references public.group_members (id) on delete cascade,
  testo        text not null check (char_length(testo) between 1 and 150),
  firmato      boolean not null,
  unique (group_id, da_member_id)                                    -- una lettera a testa
);
alter table private.albero_lettere_segreti enable row level security;

-- Regole di lettura (le scritture passano tutte dalle funzioni)
alter table public.albero enable row level security;
alter table public.albero_annaffiate enable row level security;
alter table public.albero_oggetti enable row level security;
alter table public.albero_doni enable row level security;
alter table public.albero_regali enable row level security;
alter table public.albero_lettere enable row level security;
revoke all on public.albero, public.albero_annaffiate, public.albero_oggetti, public.albero_doni, public.albero_regali, public.albero_lettere from anon, authenticated;
grant select on public.albero, public.albero_annaffiate, public.albero_oggetti, public.albero_doni, public.albero_regali, public.albero_lettere to authenticated;

create policy "albero: il mio gruppo" on public.albero for select to authenticated
  using (group_id in (select private.my_group_ids()));
create policy "annaffiate: il mio gruppo" on public.albero_annaffiate for select to authenticated
  using (group_id in (select private.my_group_ids()));
create policy "oggetti: i miei, e quelli appesi del mio gruppo" on public.albero_oggetti for select to authenticated
  using (member_id in (select private.my_member_ids())
         or (posto is not null and group_id in (select private.my_group_ids())));
create policy "doni: i miei" on public.albero_doni for select to authenticated
  using (member_id in (select private.my_member_ids()));
create policy "regali: l'aspetto lo vede il gruppo" on public.albero_regali for select to authenticated
  using (group_id in (select private.my_group_ids()));
create policy "lettere: chi c'è e per chi lo vede il gruppo" on public.albero_lettere for select to authenticated
  using (group_id in (select private.my_group_ids()));

-- ---------------------------------------------------------------------
-- Aiuti
-- ---------------------------------------------------------------------
-- Il mio posto (membro) in un gruppo
create function private.mio_membro(p_group uuid)
returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare
  v uuid;
begin
  select gm.id into v from public.group_members gm
  where gm.group_id = p_group and gm.user_id = (select auth.uid());
  if v is null then
    raise exception 'Non fai parte di questo gruppo';
  end if;
  return v;
end;
$$;

-- Quote a testa (stesse regole di lib/albero.ts)
create function private.quota_palline(p_persone integer)
returns integer language sql immutable set search_path = ''
as $$ select greatest(2, ceil(60.0 / greatest(1, p_persone)))::integer $$;

create function private.quota_luci(p_persone integer)
returns integer language sql immutable set search_path = ''
as $$ select case when p_persone <= 1 then 6 when p_persone = 2 then 3 when p_persone <= 20 then 2 else 1 end $$;

create function private.quota_tinsel(p_persone integer)
returns integer language sql immutable set search_path = ''
as $$ select case when p_persone <= 1 then 6 when p_persone = 2 then 3 when p_persone <= 5 then 2 else 1 end $$;

-- Crea l'albero se manca e lo sblocca quando tutti gli ENTRATI hanno fatto il sondaggio e messo qualcosa in bacheca
create function private.albero_assicura(p_group uuid)
returns public.albero
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v public.albero;
  v_entrati integer;
  v_mancano integer;
begin
  insert into public.albero (group_id) values (p_group) on conflict (group_id) do nothing;
  select * into v from public.albero where group_id = p_group for update;
  if v.sbloccato_il is null then
    select count(*) into v_entrati from public.group_members gm where gm.group_id = p_group and gm.user_id is not null;
    select count(*) into v_mancano from public.group_members gm
    where gm.group_id = p_group and gm.user_id is not null
      and (not exists (select 1 from public.quiz_results q where q.group_id = p_group and q.user_id = gm.user_id)
           or not exists (select 1 from public.moodboard_items mi where mi.member_id = gm.id));
    if v_entrati >= 1 and v_mancano = 0 then
      update public.albero set sbloccato_il = now(), persone = least(50, v_entrati) where group_id = p_group returning * into v;
    end if;
  end if;
  return v;
end;
$$;

-- Una pallina standard a caso: decorata con probabilità p_dec, altrimenti liscia. La scelta decorata/liscia si fa UNA volta
-- (random() dentro un WHERE si rifarebbe per ogni riga e falserebbe le percentuali); dentro il tipo scelto ognuna ha la stessa probabilità.
create function private.pallina_a_caso(p_dec numeric)
returns text
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_decorata boolean := random() < p_dec;
  v text;
begin
  select c.chiave into v from public.albero_catalogo c
  where c.tipo = 'pallina' and not c.speciale and (c.motivo <> 'tinta') = v_decorata
  order by random() limit 1;
  return v;
end;
$$;

create function private.speciale_a_caso()
returns text
language sql volatile security definer set search_path = ''
as $$ select c.chiave from public.albero_catalogo c where c.speciale order by random() limit 1 $$;

-- Una luce o un tinsel di un certo gruppo di colori: comuni (verde, rosso), medi (oro, bianco/argento), rari (blu, viola)
create function private.filo_a_caso(p_tipo text, p_gruppo text)
returns text
language sql volatile security definer set search_path = ''
as $$
  select c.chiave from public.albero_catalogo c
  where c.tipo = case p_tipo when 'l' then 'luce' else 'tinsel' end
    and c.colore = any (case p_gruppo
      when 'comune' then array['verde', 'rosso']
      when 'medio' then case p_tipo when 'l' then array['oro', 'bianco'] else array['oro', 'argento'] end
      else array['blu', 'viola'] end)
  order by random() limit 1
$$;

-- Cosa si vince in un minigioco, secondo la posizione (tabella in PIANO-ALBERO.md). Ritorna le chiavi delle cose.
--   4° e oltre: 1 pallina (decorata 70%).
--   3°: 80% 2 palline (decorate 80%, 15% uguali tra loro) · 14% luce/tinsel verde o rosso · 4% oro/argento · 2% blu/viola.
--   2°: 65% 2 palline (decorate 88%, 5% uguali tra loro) · 22% · 8% · 5%.
--   1°: 40% 2 palline sempre diverse (decorate 95%, 15% che una sia speciale) · 30% una luce · 30% un tinsel; colore della luce o
--       del tinsel: 30% comune, 45% medio, 25% raro.
-- Chi vince palline non vince luci o tinsel.
create function private.estrai_premio(p_pos integer)
returns text[]
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_r numeric := random();
  v_x numeric;
  v_a text;
  v_b text;
  v_dec numeric;
  v_doppie numeric;
  v_gruppo text;
  v_tipo text;
  v_prova integer := 0;
begin
  if p_pos >= 4 then
    return array[private.pallina_a_caso(0.70)];
  end if;

  if p_pos = 1 then
    if v_r < 0.40 then
      v_a := private.pallina_a_caso(0.95);
      v_b := private.pallina_a_caso(0.95);
      while v_b = v_a and v_prova < 50 loop           -- sempre diverse tra loro
        v_b := private.pallina_a_caso(0.95);
        v_prova := v_prova + 1;
      end loop;
      if random() < 0.15 then                          -- una delle due è speciale
        if random() < 0.5 then v_a := private.speciale_a_caso(); else v_b := private.speciale_a_caso(); end if;
      end if;
      return array[v_a, v_b];
    end if;
    v_tipo := case when v_r < 0.70 then 'l' else 't' end;
    v_x := random();
    v_gruppo := case when v_x < 0.30 then 'comune' when v_x < 0.75 then 'medio' else 'raro' end;
    return array[private.filo_a_caso(v_tipo, v_gruppo)];
  end if;

  -- 2° e 3°
  if p_pos = 2 then
    v_dec := 0.88; v_doppie := 0.05;
    if v_r < 0.65 then v_gruppo := null; elsif v_r < 0.87 then v_gruppo := 'comune'; elsif v_r < 0.95 then v_gruppo := 'medio'; else v_gruppo := 'raro'; end if;
  else
    v_dec := 0.80; v_doppie := 0.15;
    if v_r < 0.80 then v_gruppo := null; elsif v_r < 0.94 then v_gruppo := 'comune'; elsif v_r < 0.98 then v_gruppo := 'medio'; else v_gruppo := 'raro'; end if;
  end if;
  if v_gruppo is null then
    v_a := private.pallina_a_caso(v_dec);
    v_b := case when random() < v_doppie then v_a else private.pallina_a_caso(v_dec) end;
    return array[v_a, v_b];
  end if;
  return array[private.filo_a_caso(case when random() < 0.5 then 'l' else 't' end, v_gruppo)];
end;
$$;

-- Fa crescere l'albero (le annaffiate arrivano da annaffia e dai bonus del podio)
create function private.albero_cresci(p_group uuid, p_valore numeric)
returns void
language sql volatile security definer set search_path = ''
as $$
  update public.albero a
  set crescita = case when a.crescita + p_valore >= 0.9999 then 1 else a.crescita + p_valore end,
      finito_il = case when a.crescita + p_valore >= 0.9999 then coalesce(a.finito_il, now()) else a.finito_il end
  where a.group_id = p_group and a.sbloccato_il is not null and a.crescita < 1
$$;

-- Il kit iniziale: 2 palline standard a caso, tutte con la stessa probabilità (mai speciali), una volta sola per persona
create function private.albero_kit(p_group uuid, p_member uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.albero_oggetti o where o.member_id = p_member and o.origine = 'iniziale') then
    insert into public.albero_oggetti (group_id, member_id, chiave, origine)
    select p_group, p_member, private.pallina_a_caso(50.0 / 66), 'iniziale' from generate_series(1, 2);
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Il sito: stato completo dell'albero (una chiamata sola)
-- ---------------------------------------------------------------------
create function public.get_albero(p_group uuid)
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
      'quota', jsonb_build_object('palline', private.quota_palline(v_persone), 'luci', private.quota_luci(v_persone), 'tinsel', private.quota_tinsel(v_persone))
    ),
    'mancano', case when v.sbloccato_il is null then coalesce((
      select jsonb_agg(gm.display_name order by gm.display_name) from public.group_members gm
      where gm.group_id = p_group and gm.user_id is not null
        and (not exists (select 1 from public.quiz_results q where q.group_id = p_group and q.user_id = gm.user_id)
             or not exists (select 1 from public.moodboard_items mi where mi.member_id = gm.id))
    ), '[]'::jsonb) else '[]'::jsonb end,
    'miei', coalesce((
      select jsonb_agg(jsonb_build_object('id', o.id, 'chiave', o.chiave, 'posto', o.posto, 'origine', o.origine) order by o.created_at, o.id)
      from public.albero_oggetti o where o.member_id = v_me), '[]'::jsonb),
    'appesi', coalesce((
      select jsonb_agg(jsonb_build_object('tipo', o.tipo, 'posto', o.posto, 'chiave', o.chiave, 'mio', coalesce(o.member_id = v_me, false)))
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

-- Annaffiare: 2 al giorno a testa (giorno ora di Roma), solo mentre l'albero cresce
create function public.annaffia(p_group uuid)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_me uuid := private.mio_membro(p_group);
  v public.albero;
  v_oggi date := private.oggi_roma();
  v_n integer;
  v_valore numeric;
begin
  v := private.albero_assicura(p_group);
  if v.sbloccato_il is null then
    raise exception 'L''albero non è ancora sbloccato';
  end if;
  if v.crescita >= 1 then
    raise exception 'L''albero è già cresciuto';
  end if;
  select count(*) into v_n from public.albero_annaffiate a where a.member_id = v_me and a.giorno = v_oggi and not a.bonus;
  if v_n >= 2 then
    raise exception 'Hai già fatto le due annaffiate di oggi';
  end if;
  v_valore := round(1.0 / (greatest(1, v.persone) * 2 * 10), 8);
  begin
    insert into public.albero_annaffiate (group_id, member_id, giorno, ordine, valore) values (p_group, v_me, v_oggi, v_n + 1, v_valore);
  exception when unique_violation then
    raise exception 'Hai già fatto le due annaffiate di oggi';
  end;
  perform private.albero_cresci(p_group, v_valore);
  select * into v from public.albero where group_id = p_group;
  return jsonb_build_object('crescita', v.crescita, 'finito', v.finito_il is not null, 'annaffiate_oggi', v_n + 1);
end;
$$;

-- Appendere una cosa dello scatolone all'albero: solo a crescita finita, rispettando i posti e le quote
create function public.appendi_oggetto(p_group uuid, p_oggetto uuid, p_posto integer)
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
  v_max := case o.tipo when 'p' then 60 else 6 end;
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

-- Togliere una cosa MIA dall'albero (torna nello scatolone)
create function public.togli_oggetto(p_oggetto uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  o public.albero_oggetti;
begin
  select * into o from public.albero_oggetti x where x.id = p_oggetto for update;
  if o.id is null or o.member_id is distinct from private.mio_membro(o.group_id) then
    raise exception 'Puoi togliere solo le cose che hai appeso tu';
  end if;
  update public.albero_oggetti set posto = null, appeso_il = null where id = o.id;
end;
$$;

-- Riscuotere i doni di un minigioco (una volta sola a persona): serve il gioco chiuso e almeno una partita finita.
-- Dà le cose, e ai primi tre anche le annaffiate bonus (3, 2, 1; valgono metà e solo finché l'albero cresce).
create function public.riscuoti_doni(p_group uuid, p_game integer)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_me uuid := private.mio_membro(p_group);
  v_pos integer;
  v_score integer;
  v_chiavi text[];
  v_bonus integer := 0;
  v_k text;
  v_valore numeric;
  v_alb public.albero;
  v_gia public.albero_doni;
  i integer;
begin
  if not private.gioco_deciso(p_group, p_game) then
    raise exception 'Il gioco non è ancora finito';
  end if;
  select * into v_gia from public.albero_doni d where d.member_id = v_me and d.gioco = p_game;
  if v_gia.member_id is not null then
    return jsonb_build_object('posizione', v_gia.posizione, 'oggetti', to_jsonb(v_gia.chiavi), 'bonus', v_gia.bonus, 'nuovi', false);
  end if;

  with migliori as (
    select distinct on (r.member_id) r.member_id, r.score, r.finished_at
    from public.game_runs r
    where r.group_id = p_group and r.game = p_game and r.score is not null
    order by r.member_id, r.score desc, r.finished_at asc
  ), classifica as (
    select m.member_id, m.score, row_number() over (order by m.score desc, m.finished_at asc)::integer as pos from migliori m
  )
  select c.pos, c.score into v_pos, v_score from classifica c where c.member_id = v_me;
  if v_pos is null then
    raise exception 'Non hai giocato a questo gioco';
  end if;
  if v_score <= 0 then v_pos := 99; end if;       -- sul podio solo con un punteggio

  v_chiavi := private.estrai_premio(v_pos);
  foreach v_k in array v_chiavi loop
    insert into public.albero_oggetti (group_id, member_id, chiave, origine, gioco) values (p_group, v_me, v_k, 'gioco', p_game);
  end loop;

  v_bonus := case v_pos when 1 then 3 when 2 then 2 when 3 then 1 else 0 end;
  if v_bonus > 0 then
    v_alb := private.albero_assicura(p_group);
    if v_alb.sbloccato_il is not null and v_alb.crescita < 1 then
      v_valore := round(1.0 / (greatest(1, v_alb.persone) * 2 * 10) / 2, 8);
      for i in 1..v_bonus loop
        insert into public.albero_annaffiate (group_id, member_id, giorno, ordine, bonus, valore) values (p_group, v_me, private.oggi_roma(), 0, true, v_valore);
        perform private.albero_cresci(p_group, v_valore);
      end loop;
    else
      v_bonus := 0;
    end if;
  end if;

  insert into public.albero_doni (member_id, gioco, group_id, posizione, chiavi, bonus) values (v_me, p_game, p_group, v_pos, v_chiavi, v_bonus);
  return jsonb_build_object('posizione', v_pos, 'oggetti', to_jsonb(v_chiavi), 'bonus', v_bonus, 'nuovi', true);
end;
$$;

-- Riscuote i doni di TUTTI i minigiochi chiusi a cui ho giocato e non ancora riscossi (da chiamare quando si apre il gruppo).
-- Ritorna solo i doni nuovi: [{gioco, posizione, oggetti, bonus}]. Giochi controllati: 1-25.
create function public.riscuoti_tutti_doni(p_group uuid)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_me uuid := private.mio_membro(p_group);
  v_out jsonb := '[]'::jsonb;
  g integer;
  j jsonb;
begin
  for g in 1..25 loop
    if not exists (select 1 from public.albero_doni d where d.member_id = v_me and d.gioco = g)
       and exists (select 1 from public.game_runs r where r.group_id = p_group and r.member_id = v_me and r.game = g and r.score is not null)
       and private.gioco_deciso(p_group, g) then
      j := public.riscuoti_doni(p_group, g);
      v_out := v_out || (j || jsonb_build_object('gioco', g));
    end if;
  end loop;
  return v_out;
end;
$$;

-- Fare un regalo: solo con un DOPPIONE del proprio scatolone (cosa non appesa e con un'altra identica non appesa).
-- Sotto l'albero ci stanno al massimo 10 regali.
create function public.fai_regalo(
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
  select * into o from public.albero_oggetti x where x.id = p_oggetto and x.group_id = p_group for update;
  if o.id is null or o.member_id is distinct from v_me or o.posto is not null then
    raise exception 'Puoi regalare solo cose del tuo scatolone';
  end if;
  if (select count(*) from public.albero_oggetti x where x.member_id = v_me and x.chiave = o.chiave and x.posto is null) < 2 then
    raise exception 'Puoi regalare solo i doppioni';
  end if;
  if p_per is null or p_per = v_me or not exists (select 1 from public.group_members gm where gm.id = p_per and gm.group_id = p_group) then
    raise exception 'Scegli a chi regalarlo';
  end if;
  if (select count(*) from public.albero_regali r where r.group_id = p_group) >= 10 then
    raise exception 'Sotto l''albero non c''è più posto: aspetta che qualcuno apra i suoi regali';
  end if;
  insert into public.albero_regali (group_id, per_member_id, carta, motivo, fiocco, etichetta, punti)
  values (p_group, p_per, p_carta, p_motivo, p_fiocco, p_etichetta, v_punti)
  returning id into v_id;                                  -- i check della tabella controllano carta, texture, fiocco, toppa e ricamo
  insert into private.albero_regali_segreti (regalo_id, da_member_id, chiave, firmato) values (v_id, v_me, o.chiave, coalesce(p_firmato, false));
  delete from public.albero_oggetti where id = o.id;
  return v_id;
end;
$$;

-- Aprire un regalo (solo chi lo riceve): la cosa va nel suo scatolone; si vede chi l'ha mandato solo se ha firmato
create function public.apri_regalo(p_regalo uuid)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  r public.albero_regali;
  s private.albero_regali_segreti;
  v_da text;
begin
  select * into r from public.albero_regali x where x.id = p_regalo for update;
  if r.id is null or r.per_member_id <> private.mio_membro(r.group_id) then
    raise exception 'Questo regalo non è per te';
  end if;
  select * into s from private.albero_regali_segreti x where x.regalo_id = r.id;
  select case when s.firmato then gm.display_name end into v_da from public.group_members gm where gm.id = s.da_member_id;
  insert into public.albero_oggetti (group_id, member_id, chiave, origine) values (r.group_id, r.per_member_id, s.chiave, 'regalo');
  delete from public.albero_regali where id = r.id;
  return jsonb_build_object('chiave', s.chiave, 'da', v_da);
end;
$$;

-- Lettere: una a testa per gruppo, 150 caratteri, nomi censurati; sull'albero ne stanno al massimo 14
create function public.scrivi_lettera(p_group uuid, p_per uuid, p_testo text, p_firmato boolean)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_me uuid := private.mio_membro(p_group);
  v_t text := btrim(coalesce(p_testo, ''));
  v_id uuid;
begin
  if p_per is null or p_per = v_me or not exists (select 1 from public.group_members gm where gm.id = p_per and gm.group_id = p_group) then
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

-- Leggere una lettera (solo chi la riceve)
create function public.leggi_lettera(p_lettera uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  l public.albero_lettere;
  s private.albero_lettere_segreti;
  v_da text;
begin
  select * into l from public.albero_lettere x where x.id = p_lettera;
  if l.id is null or l.per_member_id <> private.mio_membro(l.group_id) then
    raise exception 'Questa lettera non è per te';
  end if;
  select * into s from private.albero_lettere_segreti x where x.lettera_id = l.id;
  select case when s.firmato then gm.display_name end into v_da from public.group_members gm where gm.id = s.da_member_id;
  return jsonb_build_object('testo', s.testo, 'da', v_da, 'stato', l.stato);
end;
$$;

-- «La tengo con me»: la lettera lascia l'albero e va sul piano della cassettiera in bacheca
create function public.tieni_lettera(p_lettera uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  l public.albero_lettere;
begin
  select * into l from public.albero_lettere x where x.id = p_lettera for update;
  if l.id is null or l.per_member_id <> private.mio_membro(l.group_id) then
    raise exception 'Questa lettera non è per te';
  end if;
  update public.albero_lettere set stato = 'tenuta' where id = l.id;
end;
$$;

-- Permessi: solo chi è collegato
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.get_albero(uuid)', 'public.annaffia(uuid)', 'public.appendi_oggetto(uuid, uuid, integer)', 'public.togli_oggetto(uuid)',
    'public.riscuoti_doni(uuid, integer)', 'public.riscuoti_tutti_doni(uuid)',
    'public.fai_regalo(uuid, uuid, uuid, text, text, text, text, text, boolean)', 'public.apri_regalo(uuid)',
    'public.scrivi_lettera(uuid, uuid, text, boolean)', 'public.leggi_lettera(uuid)', 'public.tieni_lettera(uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  -- le funzioni «private» non sono chiamabili dal sito
  foreach f in array array[
    'private.mio_membro(uuid)', 'private.albero_assicura(uuid)', 'private.pallina_a_caso(numeric)', 'private.speciale_a_caso()',
    'private.filo_a_caso(text, text)', 'private.estrai_premio(integer)', 'private.albero_cresci(uuid, numeric)', 'private.albero_kit(uuid, uuid)',
    'private.quota_palline(integer)', 'private.quota_luci(integer)', 'private.quota_tinsel(integer)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;
