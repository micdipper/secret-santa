-- Notifica "il sito è stato aggiornato": la lancia chi gestisce il sito (SQL editor di Supabase) dopo ogni pubblicazione:
--   select private.push_aggiornamento_sito();
-- Arriva a chi ha almeno un telefono iscritto e non ha spento le "Novità" (stessa scelta dei post del gruppo).
-- Una volta al giorno per persona (stessa chiave = nessun doppione); per un secondo aggiornamento nello stesso giorno
-- basta darle un nome diverso: select private.push_aggiornamento_sito('sera'). Nelle ore di silenzio (22-8) aspetta le 8.
-- Il testo è generico: non anticipa niente delle novità.
create function private.push_aggiornamento_sito(p_chiave text default null)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_chiave text := 'aggiornamento-' || coalesce(p_chiave, to_char(private.adesso() at time zone 'Europe/Rome', 'YYYY-MM-DD'));
  r record;
begin
  for r in select distinct s.user_id from public.push_subscriptions s loop
    perform private.push_accoda(r.user_id, 'novita', 'Secret Santa', 'Il sito è stato aggiornato: ci sono novità da esplorare!',
                                '/', 'aggiornamento-sito', v_chiave);
  end loop;
  return (select count(*) from private.push_coda where chiave = v_chiave)::integer;
end;
$$;
revoke execute on function private.push_aggiornamento_sito(text) from public, anon, authenticated;
