# Piano – Mini giochi dell'avvento (25 giochi, uno al giorno fino allo scambio)

Riscritto il 03/12/2026 (blocco F finito nel codice; il vecchio piano dei 5 e dei 10 giochi è stato tolto). **Chi lo esegue**: leggere prima `CLAUDE.md` e `STATO.md`, poi questo file. **Ramo**: quello indicato in STATO.md (oggi `claude/quirky-johnson-m6950q`), mai `main` senza l'ok di Marzia.
Le regole di interfaccia di CLAUDE.md valgono sempre (mobile first, tre tipi di tasto, feltro, contrasto, tasto finale chiaro, animazioni morbide **senza rimbalzi esagerati**, un solo tasto audio, suoni da `lib/suoni.ts`).

## 0. Permessi
Cancellare dati (anche di test), unire in `main`/pubblicare e aprire una PR si confermano caso per caso. **Ogni SQL sul database vero chiede la conferma di Marzia.**

## 1. Decisioni di Marzia (valide)
- Giochi **semplici da capire ma già mediamente difficili dal primo**, poi sempre più difficili; belli, senza errori, **stessa cura in tutti**; punteggi a grana fine (per evitare i pareggi; se capitano sono **ex aequo**, vedi sezione 2). Niente giochi di ritmo.
- **25 giochi**, uno al giorno, si aprono a mezzanotte (Europa/Roma) e si chiudono alla mezzanotte dopo. **Indipendenti dalla data dello scambio** (10/12): li avvia l'organizzatore dalla sezione Mini giochi; la sezione si apre subito per tutti, il primo gioco parte alla mezzanotte, poi uno al giorno per 25 giorni (anche dopo lo scambio). **3 tentativi** a testa, conta il migliore; classifica in diretta; vincitore annunciato alla chiusura.
- Premio (dono) per il **solo vincitore**, mai detto in anticipo (solo un indizio). Non esagerare con la quantità di doni; doni coerenti col gioco; stellina e fiocco non esistono più. Un solo copricapo alla volta (cappelli, corna e paraorecchie).
- **Numerazione = giorno del calendario** (gioco 1 = 1° giorno … 25 = 25° giorno dall'avvio).
- **Data dello scambio**: serve solo a ricordare il giorno dello scambio. Cambiarla non cambia niente sui giochi, non si blocca mai; **niente più pop-up di avviso data** (`avviso-data`, `avviso-nuovi-giochi` tolti), niente regola dei 26 giorni.
- **Avvio**: `public.avvia_giochi(gruppo)`, solo l'organizzatore, una volta sola: scrive `group_games` con i giorni da domani a +25. Prima dell'avvio: l'organizzatore vede "Avvia i mini giochi" (pop-up di conferma), gli altri "Li avvia l'organizzatore"; la scheda sul gruppo non ha mai il lucchetto.
- **Tetto del 31 gennaio**: il sito chiude e ogni gruppo si cancella al più tardi quel giorno (`fine_senza_data`, per tutti). All'avvio `public.giochi_persi_avvio(gruppo)` dice quanti giochi cadrebbero dopo e il pop-up avvisa ("Il sito sta per chiudere: N giochi su 25 non riusciranno a essere giocati"); resta possibile avviare. Con il primo avviso la cancellazione non è mai prima di 7 giorni.
- **Notifica** "Sono partiti i mini giochi!": il primo giorno del calendario (quando il primo gioco è davvero aperto), non all'avvio.
- **Fine del Secret Santa**: il gruppo si cancella **10 giorni dopo l'ultimo gioco** (o dopo lo scambio, se più tardi), **mai oltre il 31 gennaio**; senza data né giochi il 31 gennaio; mai prima di 7 giorni dal primo avviso; la cancellazione vera parte solo con l'ok di Marzia (`fine_cancella`).
- Nessun gesto del dito ricarica la pagina (`overscroll-behavior: none`, touch non passivi sul canvas).

## 2. Regole precise
- Finestra di ogni gioco: sempre dal database (`private.finestra_gioco`, tabella `group_games`) con `at time zone 'Europe/Rome'`.
- **Tentativo**: inizia con "Gioca" (il server crea la partita); una partita iniziata conta anche se si chiude la pagina (abbandonata = 0); si finisce entro durata massima + 60 s. Il punteggio arriva dal telefono e il server controlla che sia plausibile (`private.regole_gioco`: durata minima/massima, punteggio massimo, punti al secondo).
- **Vincitore** (ex aequo dal 18/12, `private.vincitori_gioco`): miglior punteggio > 0; **a pari punteggio vincono tutti** (stessa posizione 1, 1, 3, 4…, nessuno spareggio per chi ha finito prima). Il dono del personaggio è lo stesso per tutti i pari merito; i doni dell'albero (palline, luci, tinsel) hanno la posizione condivisa ma l'estrazione a sorte è separata per ognuno (stesso tipo di premio, non per forza le stesse cose); la decima vittoria (luci arcobaleno) conta anche se il 1° posto è diviso. `get_giochi` dà `vincitori_member_ids` (e `vincitore_member_id` = il primo, per compatibilità). Nessuno ha giocato o tutti a 0 → nessun vincitore. Il gioco è "deciso" a chiusura avvenuta e senza partite ancora in corso.
- I doni sono legati alla **persona** (un dono ricevuto resta per sempre: `private.regali_vinti`).
- Chi gioca: i membri con `user_id`; non serve l'estrazione; chi entra a giochi in corso gioca quelli rimasti.

## 3. Database (migrazioni `20261203100000_venticinque_giochi.sql` ✅ applicata il 4/12 e `20261210180000_giochi_avviati_dall_organizzatore.sql` ✅ applicata il 10/12, che toglie il legame con la data)
- `game_runs.game` 1-25 (le partite di prima, 1-5, diventano 21-25).
- `public.group_games (group_id, game, day)`: calendario per gruppo, un gioco al giorno; RLS senza regole (si legge solo dalle funzioni).
  - `public.avvia_giochi(gruppo)` (solo organizzatore, una volta sola): scrive i 25 giorni da domani; `public.giochi_persi_avvio(gruppo)`: quanti giochi cadono dopo il tetto del 31 gennaio (per il pop-up all'avvio). La data dello scambio non c'entra: **nessun trigger sulla data** (`groups_data_e_giochi`, `groups_calendario_giochi`, `data_bloccata` non esistono più);
  - gruppi che esistono già (10/12): i calendari già scritti con la vecchia regola non si toccano (15 gruppi); i gruppi senza calendario non hanno giochi finché l'organizzatore non li avvia.
- `get_giochi` dà i giochi del gruppo in ordine di giorno (`n` = numero del gioco); `regole_gioco` 1-25 = `REGOLE_SERVER` in `lib/giochi/elenco.ts`.
- Doni: `private.premi_giochi` (tabella della sezione 5), `regali_calcolati` senza stellina e fiocco (olografici = sciarpa + occhiali + super + cuciture), `save_avatar` controlla anche barba, tagli, colori, maglioni 7-10, cuciture 5-6 e card; `max_toppe_gruppo` ammette 2 toppe personali del tipo con `simbolo_extra` / `parola_extra`.
- Fine: `fine_base_gruppo` = il minore tra il tetto (`fine_senza_data` = 31 gennaio) e (ultimo gioco o scambio, il più tardi) + 10.
- **Collaudo (fatto in locale il 03/12)**: Postgres 16 di prova con tutte le migrazioni in ordine + `test-e2e/sql/venticinque-prima.sql` (gruppi di prima) → migrazione → `venticinque-dopo.sql` (una trentina di controlli: rinumerazione, calendari, blocco, 26 giorni, vincitori e doni, save_avatar, toppe in più, fine). Esito "TUTTO OK".

## 4. Sito
- Calendario a 25 giorni (`components/giochi/calendario-avvento.tsx`: Pagine, Griglia, Fila) nella pagina `/gruppo/[id]/giochi`; regali scartati ricordati per gruppo nel telefono; sala prove `/prove/giochi` con dati finti.
- Avvio: `components/avvia-giochi.tsx` (tasto + pop-up di conferma con l'avviso del tetto), usato nella pagina `/gruppo/[id]/giochi` solo dall'organizzatore; regole in `lib/giochi/avvento.ts` (`NUMERO_GIOCHI`). Test: `tests/e2e/avvia-giochi.spec.ts`, `tests/db/giochi.test.ts` (avvio, tetto, data indipendente), `tests/db/fine-santa.test.ts`, `tests/db/notifiche-push.test.ts`.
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
| 25 | Pandoom (ha preso il posto di "Palle di neve" il 26/12) | levetta per muoversi, levetta per girare, tasto "Tira" | cappello da cowboy |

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
