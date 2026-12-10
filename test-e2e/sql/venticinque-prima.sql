-- Collaudo F8, parte 1: i dati "di prima" (schema fino a 20261129100000). Poi si applica 20261203100000_venticinque_giochi.sql
-- e si lancia venticinque-dopo.sql. Da fare su un Postgres di prova, mai sul database vero.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a1@t.local'), ('00000000-0000-0000-0000-0000000000a2', 'a2@t.local'),
  ('00000000-0000-0000-0000-0000000000a3', 'a3@t.local');

-- B: data tra 2 giorni, creata "8 giorni fa" (così i vecchi 5 giochi esistono: oggi ne sono già aperti 3)
select set_config('giochi.ora_finta', (now() - interval '8 days')::text, false);
insert into public.groups (id, name, organizer_id, exchange_date) values
  ('00000000-0000-0000-0000-00000000b000', 'B vicino con giochi aperti', '00000000-0000-0000-0000-0000000000a1', (now() at time zone 'Europe/Rome')::date + 2);
-- A: data tra 10 giorni, creata oggi (giochi non ancora aperti)
select set_config('giochi.ora_finta', '', false);
insert into public.groups (id, name, organizer_id, exchange_date) values
  ('00000000-0000-0000-0000-00000000a000', 'A tra 10 giorni', '00000000-0000-0000-0000-0000000000a1', (now() at time zone 'Europe/Rome')::date + 10),
  ('00000000-0000-0000-0000-00000000c000', 'C lontano', '00000000-0000-0000-0000-0000000000a1', (now() at time zone 'Europe/Rome')::date + 40),
  ('00000000-0000-0000-0000-00000000d000', 'D senza data', '00000000-0000-0000-0000-0000000000a1', null);

insert into public.group_members (id, group_id, display_name, user_id, joined_at) values
  ('00000000-0000-0000-0000-0000000b0001', '00000000-0000-0000-0000-00000000b000', 'Anna', '00000000-0000-0000-0000-0000000000a1', now()),
  ('00000000-0000-0000-0000-0000000b0002', '00000000-0000-0000-0000-00000000b000', 'Bruno', '00000000-0000-0000-0000-0000000000a2', now()),
  ('00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-00000000c000', 'Anna', '00000000-0000-0000-0000-0000000000a1', now());

-- vecchio gioco 3 (oggi per B): partite finite
insert into public.game_runs (group_id, member_id, game, tentativo, seme, started_at, finished_at, score) values
  ('00000000-0000-0000-0000-00000000b000', '00000000-0000-0000-0000-0000000b0001', 3, 1, 1, now() - interval '1 hour', now() - interval '59 minutes', 500),
  ('00000000-0000-0000-0000-00000000b000', '00000000-0000-0000-0000-0000000b0002', 3, 1, 2, now() - interval '1 hour', now() - interval '58 minutes', 300),
-- vecchio gioco 2 (ieri per B)
  ('00000000-0000-0000-0000-00000000b000', '00000000-0000-0000-0000-0000000b0002', 2, 1, 3, now() - interval '25 hours', now() - interval '24 hours 58 minutes', 900);
