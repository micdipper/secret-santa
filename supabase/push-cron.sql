-- Notifiche push: il "postino" che ogni minuto chiede al sito di mandare quelle in coda.
-- Da incollare UNA volta nel SQL editor di Supabase (solo chi gestisce il sito), dopo aver:
--   1) applicato la migrazione 20261204120000_notifiche_push.sql
--   2) messo su Vercel: NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:...), PUSH_SECRET
--      (le chiavi VAPID si creano con: npx web-push generate-vapid-keys)
-- Sostituisci INCOLLA-QUI-PUSH_SECRET con lo STESSO valore di PUSH_SECRET su Vercel.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'push-ogni-minuto',
  '* * * * *',
  $$ select net.http_post(
       url := 'https://secretfanta.vercel.app/api/push',
       headers := jsonb_build_object('Authorization', 'Bearer INCOLLA-QUI-PUSH_SECRET'),
       timeout_milliseconds := 20000
     ) $$
);

-- Per fermarlo:  select cron.unschedule('push-ogni-minuto');
