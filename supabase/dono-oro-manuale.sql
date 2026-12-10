-- Dono "sfondo oro olografico" per chi ha donato (si lancia a mano nel database, mai dal sito).
-- 1) Guarda chi viene trovato (controlla che non ci siano omonimi), poi 2) assegna il dono.
-- Ogni gruppo è un'identità a sé: se la stessa persona sta in più gruppi, ripeti per ognuno.

-- 1) Chi c'è con quel nome nel gruppo?
select gm.id, g.name as gruppo, gm.display_name, gm.user_id is not null as e_entrato, gm.dono_oro
from public.group_members gm
join public.groups g on g.id = gm.group_id
where lower(g.name) = lower('i santi segreti')
  and lower(gm.display_name) in (lower('Peppocola'), lower('Pippo'));

-- 2) Assegna il dono (deve aggiornare esattamente le righe viste sopra)
update public.group_members gm
set dono_oro = true
from public.groups g
where g.id = gm.group_id
  and lower(g.name) = lower('i santi segreti')
  and lower(gm.display_name) in (lower('Peppocola'), lower('Pippo'));

-- Per toglierlo: stessa cosa con dono_oro = false.
