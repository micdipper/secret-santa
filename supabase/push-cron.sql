-- Notifiche push: il "postino" che ogni 5 minuti controlla la coda e, SOLO se c'è qualcosa da consegnare, chiede al sito di mandarla.
-- Da incollare UNA volta nel SQL editor di Supabase (solo chi gestisce il sito), dopo aver:
--   1) applicato le migrazioni 20261204120000_notifiche_push.sql e 20261209120000_push_controllo.sql
--   2) messo su Vercel: NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:...), PUSH_SECRET
--      (le chiavi VAPID si creano con: npx web-push generate-vapid-keys)
-- Sostituisci INCOLLA-QUI-PUSH_SECRET con lo STESSO valore di PUSH_SECRET su Vercel.
-- Il controllo (`where private.push_serve()`) gira solo nel database: a coda vuota il sito di Vercel non viene chiamato
-- e non consuma CPU. Ritardo massimo di una notifica: ~5 minuti (per cambiarlo, cambia '*/5 * * * *').
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'push-ogni-5-minuti',
  '*/5 * * * *',
  $$ select net.http_post(
       url := 'https://secretfanta.vercel.app/api/push',
       headers := jsonb_build_object('Authorization', 'Bearer INCOLLA-QUI-PUSH_SECRET'),
       timeout_milliseconds := 20000
     ) where private.push_serve() $$
);

-- Per fermarlo:  select cron.unschedule('push-ogni-5-minuti');
