-- ULTIMA SPIAGGIA: una persona ha perso la password E il codice di recupero e non è collegata da nessuna parte.
-- Da incollare nel SQL editor di Supabase (solo chi gestisce il sito può farlo: dal sito non si può).
-- Non si vede e non si sceglie nessuna password: il database crea un link usa-e-getta (24 ore),
-- lo mandi alla persona in privato e LEI sceglie la nuova password. Poi crea subito un codice nuovo.

-- 1) Trova il posto della persona (cambia i due testi; i gruppi possono avere nomi uguali, guarda la data):
select gm.id as member_id, g.name as gruppo, g.created_at::date as creato, gm.display_name, gm.user_id is not null as e_entrato
from public.group_members gm
join public.groups g on g.id = gm.group_id
where g.name ilike '%NOME DEL GRUPPO%' and gm.display_name ilike '%NOME DELLA PERSONA%';

-- 2) Crea il link con il member_id trovato sopra. Il risultato è la parte finale dell'indirizzo:
--    il link completo è  https://secretfanta.vercel.app  +  il risultato  (es. https://secretfanta.vercel.app/reimposta/ab12…)
select private.crea_link_reimposta('INCOLLA-QUI-IL-MEMBER_ID');
