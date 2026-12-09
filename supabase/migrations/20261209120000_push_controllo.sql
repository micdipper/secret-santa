-- Notifiche push: il "postino" non deve svegliare il sito se non c'è niente da consegnare.
-- Prima pg_cron chiamava /api/push ogni minuto anche a coda vuota (1.440 chiamate al giorno = CPU di Vercel sprecata,
-- e il piano Hobby ha messo il sito in pausa). Ora il cron chiede PRIMA al database: la chiamata parte solo se serve.
-- Prepara i promemoria a orario (come fa push_da_inviare) e dice se c'è almeno una notifica pronta per un telefono iscritto.
create function private.push_serve()
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.push_promemoria();
  return exists (
    select 1
    from private.push_coda c
    join public.push_subscriptions s on s.user_id = c.user_id
    where c.inviata_at is null
      and c.consegna_dopo <= private.adesso()
      and c.consegna_dopo > private.adesso() - interval '12 hours'
  );
end;
$$;
revoke execute on function private.push_serve() from public, anon, authenticated;
