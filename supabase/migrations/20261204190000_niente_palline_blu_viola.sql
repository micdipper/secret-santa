-- Via le palline blu e viola (decisione di Marzia, 5/12): restano 50 palline = 16 lisce + 30 decorate (3 coppie di colori) + 4 speciali.
-- Chi ne aveva già una la trova in un'altra coppia (blu→rossa e crema, viola→verde e oro); luci e tinsel non cambiano.
update public.albero_oggetti set chiave = replace(replace(chiave, 'blu-crema', 'vermiglio-crema'), 'viola-crema', 'verde-oro') where chiave like '%blu-crema%' or chiave like '%viola-crema%';
update private.albero_regali_segreti set chiave = replace(replace(chiave, 'blu-crema', 'vermiglio-crema'), 'viola-crema', 'verde-oro') where chiave like '%blu-crema%' or chiave like '%viola-crema%';
update public.albero_doni d set chiavi = (select array_agg(replace(replace(c, 'blu-crema', 'vermiglio-crema'), 'viola-crema', 'verde-oro') order by n) from unnest(d.chiavi) with ordinality as t(c, n))
where exists (select 1 from unnest(d.chiavi) c where c like '%blu-crema%' or c like '%viola-crema%');
delete from public.albero_catalogo where chiave like 'p|%|blu-crema|%' or chiave like 'p|%|viola-crema|%';

-- il kit iniziale: 2 palline standard (16 lisce + 30 decorate = 46), decorata con la stessa probabilità di ognuna
create or replace function private.albero_kit(p_group uuid, p_member uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.albero_oggetti o where o.member_id = p_member and o.origine = 'iniziale') then
    insert into public.albero_oggetti (group_id, member_id, chiave, origine)
    select p_group, p_member, private.pallina_a_caso(30.0 / 46), 'iniziale' from generate_series(1, 2);
  end if;
end;
$$;

do $$
begin
  if (select count(*) from public.albero_catalogo where tipo = 'pallina') <> 50
     or (select count(*) from public.albero_catalogo where tipo = 'pallina' and not speciale and motivo <> 'tinta') <> 30 then
    raise exception 'Catalogo delle palline sbagliato';
  end if;
end $$;
