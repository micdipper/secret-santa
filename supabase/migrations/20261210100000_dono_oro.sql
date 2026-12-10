-- Dono per chi ha donato dei soldi al sito (Marzia, 10/12): lo sfondo tondo del personaggio diventa oro
-- olografico e, la prima volta che apre il sito, compare un pop-up di ringraziamento.
-- Il segno sta sul posto nel gruppo (group_members), così vale anche prima che la persona entri.
-- I telefoni NON possono scriverlo: i permessi sulle colonne di group_members (insert solo group_id e
-- display_name, update solo avatar e busta aperta) restano com'erano; lo assegna solo chi gestisce il
-- database, con supabase/dono-oro-manuale.sql.
alter table public.group_members add column dono_oro boolean not null default false;
