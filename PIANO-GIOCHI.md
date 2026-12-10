# Piano – Mini giochi dell'avvento (25 giochi, uno al giorno fino allo scambio)

Riscritto il 03/12/2026 (blocco F finito nel codice; il vecchio piano dei 5 e dei 10 giochi è stato tolto). **Chi lo esegue**: leggere prima `CLAUDE.md` e `STATO.md`, poi questo file. **Ramo**: quello indicato in STATO.md (oggi `claude/quirky-johnson-m6950q`), mai `main` senza l'ok di Marzia.
Le regole di interfaccia di CLAUDE.md valgono sempre (mobile first, tre tipi di tasto, feltro, contrasto, tasto finale chiaro, animazioni morbide **senza rimbalzi esagerati**, un solo tasto audio, suoni da `lib/suoni.ts`).

## 0. Permessi
Cancellare dati (anche di test), unire in `main`/pubblicare e aprire una PR si confermano caso per caso. **Ogni SQL sul database vero chiede la conferma di Marzia.**

## 1. Decisioni di Marzia (valide)
- Giochi **semplici da capire ma già mediamente difficili dal primo**, poi sempre più difficili; belli, senza errori, **stessa cura in tutti**; punteggi a grana fine (niente parimerito: a parità vince chi ha finito prima). Niente giochi di ritmo.
- **25 giochi**, uno al giorno, si aprono a mezzanotte (Europa/Roma) e si chiudono alla mezzanotte dopo; **l'ultimo cade il giorno dello scambio**. **3 tentativi** a testa, conta il migliore; classifica in diretta; vincitore annunciato alla chiusura.
- Premio (dono) per il **solo vincitore**, mai detto in anticipo (solo un indizio). Non esagerare con la quantità di doni; doni coerenti col gioco; stellina e fiocco non esistono più. Un solo copricapo alla volta (cappelli, corna e paraorecchie).
- **Numerazione = giorno del calendario** (gioco 1 = 1° giorno … 25 = giorno dello scambio).
- **Data dello scambio**: per avere tutti i giochi servono **almeno 26 giorni da oggi**; con meno si perdono quelli dei giorni già passati (pop-up che dice quanti, con "Scegli un altro giorno" / "Confermo questa data"). Vale anche per "Crea un gruppo", Organizza e i giorni proposti nella disponibilità. La data si **blocca dal primo giorno di gioco** (anche dopo lo scambio); prima si può cambiare e si ricalcola il calendario.
- **Pop-up "Sono arrivati nuovi giochi!"** (una volta per telefono) ai membri dei gruppi che perdono giochi e hanno la data ancora modificabile: il sito è in prova e cresce, la data è solo un traguardo; l'organizzatore ha "Cambia la data", gli altri "parlatene con l'organizzatore". Nessuna data si sposta da sola. Testo da confermare con Marzia prima della pubblicazione.
- **Fine del Secret Santa**: il gruppo si cancella **10 giorni dopo l'ultimo gioco** (o dopo lo scambio, se più tardi); **senza data il 31 gennaio**; mai prima di 7 giorni dal primo avviso; la cancellazione vera parte solo con l'ok di Marzia (`fine_cancella`).
- Nessun gesto del dito ricarica la pagina (`overscroll-behavior: none`, touch non passivi sul canvas).

## 2. Regole precise
- Finestra di ogni gioco: sempre dal database (`private.finestra_gioco`, tabella `group_games`) con `at time zone 'Europe/Rome'`.
- **Tentativo**: inizia con "Gioca" (il server crea la partita); una partita iniziata conta anche se si chiude la pagina (abbandonata = 0); si finisce entro durata massima + 60 s. Il punteggio arriva dal telefono e il server controlla che sia plausibile (`private.regole_gioco`: durata minima/massima, punteggio massimo, punti al secondo).
- **Vincitore**: miglior punteggio > 0; pareggio → chi ha finito prima. Nessuno ha giocato o tutti a 0 → nessun vincitore. Il gioco è "deciso" a chiusura avvenuta e senza partite ancora in corso.
- I doni sono legati alla **persona** (un dono ricevuto resta per sempre: `private.regali_vinti`).
- Chi gioca: i membri con `user_id`; non serve l'estrazione; chi entra a giochi in corso gioca quelli rimasti.

## 3. Database (migrazione `supabase/migrations/20261203100000_venticinque_giochi.sql`, **non ancora applicata**)
- `game_runs.game` 1-25 (le partite di prima, 1-5, diventano 21-25).
- `public.group_games (group_id, game, day)`: calendario per gruppo, un gioco al giorno; RLS senza regole (si legge solo dalle funzioni).
  - data fissata/cambiata → trigger `groups_calendario_giochi`: 25 giorni che finiscono lo scambio, solo da dopodomani in poi;
  - `data_bloccata(gruppo)` (RPC): vero dal primo giorno di gioco; il trigger `groups_data_e_giochi` rifiuta il cambio di data;
  - gruppi che esistono già: i giochi già aperti restano, gli altri da domani uno al giorno saltando i giorni occupati (data lontana → come un gruppo nuovo).
- `get_giochi` dà i giochi del gruppo in ordine di giorno (`n` = numero del gioco); `regole_gioco` 1-25 = `REGOLE_SERVER` in `lib/giochi/elenco.ts`.
- Doni: `private.premi_giochi` (tabella della sezione 5), `regali_calcolati` senza stellina e fiocco (olografici = sciarpa + occhiali + super + cuciture), `save_avatar` controlla anche barba, tagli, colori, maglioni 7-10, cuciture 5-6 e card; `max_toppe_gruppo` ammette 2 toppe personali del tipo con `simbolo_extra` / `parola_extra`.
- Fine: `fine_base_gruppo` (ultimo gioco o scambio + 10; senza data `fine_senza_data` = 31 gennaio).
- **Collaudo (fatto in locale il 03/12)**: Postgres 16 di prova con tutte le migrazioni in ordine + `test-e2e/sql/venticinque-prima.sql` (gruppi di prima) → migrazione → `venticinque-dopo.sql` (una trentina di controlli: rinumerazione, calendari, blocco, 26 giorni, vincitori e doni, save_avatar, toppe in più, fine). Esito "TUTTO OK".

## 4. Sito
- Calendario a 25 giorni (`components/giochi/calendario-avvento.tsx`: Pagine, Griglia, Fila) nella pagina `/gruppo/[id]/giochi`; regali scartati ricordati per gruppo nel telefono; sala prove `/prove/giochi` con dati finti.
- Pop-up `components/avviso-nuovi-giochi.tsx`, avviso data `components/avviso-data.tsx`, regole in `lib/giochi/avvento.ts` (`NUMERO_GIOCHI`, `GIORNI_MINIMI_GIOCHI`, `giochiPersiDa`).
- Motore comune `lib/giochi/motore.ts` (canvas, passo fisso 60 Hz, pausa automatica, Pointer Events, seme `mulberry32`, particelle `Effetti`); ogni gioco `lib/giochi/<nome>.ts` con logica **pura e deterministica** (`crea`, `aggiorna`, `disegna`) provabile senza browser; `components/giochi/partita.tsx` per 3-2-1, pausa, fine e invio del punteggio.

## 5. I 25 giochi e i loro doni (confermati da Marzia)
| n | gioco | gesto | dono |
|---|---|---|---|
| 1 | Il barattolo delle palline | trascina e lascia cadere (fusione di palline) | maglione di Natale classico (nordico, panna) |
| 2 | La tombola | tocco veloce | taglio "Bigodini" |
| 3 | Il vetro appannato | strofina | **parola personale in più** |
| 4 | Biscotti allo zenzero | segui una linea | maglione "Omino di zenzero" |
| 5 | Dolcetti in fila | scambia due vicini | cucitura "Caramelle" |
| 6 | Le tre tazze | attenzione | baffi di panna |
| 7 | Il trenino | striscia per girare | berretto da capotreno |
| 8 | Il vassoio dell'elfo | trascina piano | card **nordica** |
| 9 | Rompi il ghiaccio | trascina | capelli brina |
| 10 | Luci sull'albero | disegna un percorso | card **olografica** |
| 11 | Pacchi sul nastro | striscia | **simbolo personale in più** |
| 12 | Parole ricamate | tocca le lettere | maglione "GODO" |
| 13 | Il gomitolo | trascina | maglione "A trecce" |
| 14 | Il francobollo | tessere scorrevoli | card **vintage** |
| 15 | Il conto dell'elfo | tocca la risposta | occhiali a mezzaluna |
| 16 | Affetta il panettone | strisciare | paraorecchie di pelo |
| 17 | La renna saltatrice | tocco a tempo | cerchietto con le corna di renna |
| 18 | Calzini spaiati | memoria a coppie | maglione con le lucine |
| 19 | Trova l'intruso | occhio | cappello da detective |
| 20 | Il puntale | tieni premuto e lascia | cornice di lucine |
| 21 | Palline al volo | — | capelli neon |
| 22 | Campanelli | — | taglio "Esplosione" |
| 23 | Impila i regali | — | cappello regalo |
| 24 | Slitta slalom | — | 3 cornici ricamate |
| 25 | Palle di neve | — | cappello da cowboy |

Nel sito i doni stanno nella categoria a cui appartengono (editor del personaggio), con il simbolo ✦ "dono ricevuto". Le card (classica, nordica, vintage, olografica) le sceglie la persona pescata dal guardaroba. Bozze dei disegni: `/prove/doni-bozze` (non collegate al sito).

## 6. Collaudo (prima di dire "fatto")
1. **SQL**: le prove in `test-e2e/sql/` su un Postgres di prova (vedi sezione 3); sul database vero solo dopo la conferma di Marzia.
2. **Logica dei giochi**: `node --experimental-strip-types test-e2e/giochi-logica.ts` (bot forti, medi e "caos" per ogni gioco; `SOLO=n`, `DETTAGLI=1`, `STATS=1`). Oggi: "Tutto OK".
3. **Viaggio nel tempo** con utenti finti su telefoni simulati (Playwright, data dello scambio spostata via SQL), schermate a Marzia: `test-e2e/giochi-tempo.mjs` (da riadattare ai 25 giorni).
4. **Taratura col dito vero** (sala prove): ogni gioco difficile ma onesto; da rivedere tazze, vassoio, pacchi, luci, trenino, gomitolo e il divario tra bravi e a caso nel barattolo.

## 7. Cosa resta
1. **Pubblicazione** (migrazione + sito insieme): applicare `20261203100000_venticinque_giochi.sql` sul database vero **con la conferma di Marzia** (prima in una transazione annullata, poi per davvero), unire il ramo, controllare un gruppo vero e uno di prova col viaggio nel tempo. Finché la migrazione non c'è, l'anteprima con il database vero mostra un calendario e dei doni sbagliati.
2. Voci in `lib/novita-sito.ts` (nuovi giochi, card, doni nelle categorie), testo da far confermare a Marzia.
3. Albero e carte collezionabili (ramo/piano `claude/inspiring-noether-oy4x3b`, PIANO-ALBERO.md): una pallina a chi fa i 3 tentativi, due al podio, una speciale ogni tanto; da progettare dopo.
