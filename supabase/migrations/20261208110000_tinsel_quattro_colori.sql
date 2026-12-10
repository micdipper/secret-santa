-- Tinsel: restano 4 colori (rosso, verde, argento, oro). Blu e viola non esistono più (Marzia, 8/12).
-- Chi ne aveva uno lo ritrova: blu → argento, viola → oro (stessa rarità o simile).
update public.albero_oggetti set chiave = 't|argento' where chiave = 't|blu';
update public.albero_oggetti set chiave = 't|oro' where chiave = 't|viola';
update private.albero_regali_segreti set chiave = 't|argento' where chiave = 't|blu';
update private.albero_regali_segreti set chiave = 't|oro' where chiave = 't|viola';
update public.albero_doni d set chiavi = (select array_agg(case c when 't|blu' then 't|argento' when 't|viola' then 't|oro' else c end order by n) from unnest(d.chiavi) with ordinality as t(c, n))
where exists (select 1 from unnest(d.chiavi) c where c in ('t|blu', 't|viola'));
delete from public.albero_catalogo where chiave in ('t|blu', 't|viola');

-- Luce o tinsel di un gruppo di colori: il gruppo raro non esiste più né per le luci (oro, bianco) né per i tinsel (oro, argento):
-- vale come il medio.
create or replace function private.filo_a_caso(p_tipo text, p_gruppo text)
returns text
language sql volatile security definer set search_path = ''
as $$
  select c.chiave from public.albero_catalogo c
  where c.tipo = case p_tipo when 'l' then 'luce' else 'tinsel' end
    and c.colore = any (case p_gruppo
      when 'comune' then array['verde', 'rosso']
      else case p_tipo when 'l' then array['oro', 'bianco'] else array['oro', 'argento'] end end)
  order by random() limit 1
$$;
