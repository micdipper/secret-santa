# Piano – Mini giochi dell'avvento (25 giochi, uno al giorno fino allo scambio)

Scritto il 15/11/2026, aggiornato il 29/11/2026. **Chi lo esegue**: leggere prima `CLAUDE.md` e `STATO.md`, poi questo file. Lavorare a blocchi, una sessione per blocco. **Ramo**: quello di lavoro indicato in STATO.md (oggi `claude/quirky-johnson-m6950q`), mai `main` senza l'ok di Marzia.
Le regole di interfaccia di CLAUDE.md valgono sempre (mobile first, tre tipi di tasto, feltro, contrasto, tasto finale chiaro, animazioni morbide **senza rimbalzi esagerati**, un solo tasto audio, suoni da `lib/suoni.ts`).
Le sezioni 3-8 descrivono i primi 5 giochi, il database e il motore comune (come sono oggi sul sito); le sezioni 9-11 il lavoro in corso.

## 0. Permessi
Marzia dà i permessi una volta sola all'inizio (regole `allow` in `.claude/settings.json`, niente regole larghe). Restano da confermare caso per caso: **cancellare dati** (anche di test), **unire in `main`/pubblicare**, **aprire una PR**. Ogni SQL sul database chiede la sua conferma.

## 1. Decisioni di Marzia (valide)
- Giochi **semplici da capire ma già mediamente difficili dal primo**, poi sempre più difficili. Belli, "catchy", senza errori. **Stessa cura in tutti**: nessun gioco "speciale" con animazioni più ricche degli altri.
- Uno al giorno, si apre a **mezzanotte (Europa/Roma)**; **l'ultimo si gioca il giorno dello scambio**. Ogni gioco è aperto da 00:00 a 24:00 del suo giorno; il vincitore si annuncia alla chiusura anche se qualcuno non ha giocato; il gioco del giorno dello scambio si chiude alla mezzanotte dopo.
- **3 tentativi** a testa, conta il punteggio migliore; classifica e punteggi **in diretta**.
- Premio per il **solo vincitore** di ogni gioco; mai detto in anticipo (solo un indizio). Doni dei primi 5 giochi: capelli acceso unico · taglio pazzo · maglione "GODO" · 3 cornici ricamate · cappello da cowboy.
- Niente giochi di ritmo (l'audio ha ritardi diversi sui telefoni).

## 2. Regole precise
- Giorno e finestra di ogni gioco: sempre calcolati nel database con `at time zone 'Europe/Rome'`; il calendario di ogni gruppo è scritto nel database (sezione 11).
- **Tentativo**: inizia quando si preme "Gioca" (il server crea la partita); una partita iniziata conta anche se si chiude la pagina (abbandonata = 0). Si può iniziare solo a gioco aperto e finire entro durata massima + 60 s.
- **Vincitore**: punteggio migliore più alto (> 0); pareggio → vince chi l'ha fatto per primo (`finished_at`). Nessuno ha giocato o tutti a 0 → nessun vincitore.
- I premi sono legati alla **persona** (il personaggio è unico in tutti i gruppi).
- Chi gioca: i membri con `user_id`; non serve l'estrazione. Chi entra a giochi in corso gioca quelli rimasti.

## 3. Database (una migrazione: `supabase/migrations/2026111xxxxxxx_giochi.sql`)
Leggere la skill `supabase-postgres-best-practices` prima di scriverla. Applicare con `apply_migration` (Marzia approva).

### 3.1 Ora "finta" per i test
`private.adesso()` → `coalesce(nullif(current_setting('giochi.ora_finta', true), '')::timestamptz, now())`.
Tutte le funzioni dei giochi usano `private.adesso()` e `private.oggi_roma()` (`(private.adesso() at time zone 'Europe/Rome')::date`). Nei test SQL si fa `select set_config('giochi.ora_finta', '…', true)` dentro una transazione annullata. (Gli utenti non possono chiamare `set_config` via API: verificarlo con `get_advisors`.)

### 3.2 Tabelle
- `groups.giochi_attivi boolean not null default false`.
- `public.game_runs`:
  `id uuid pk` · `group_id uuid fk groups on delete cascade` · `member_id uuid fk group_members on delete cascade` · `game smallint check 1..5` · `tentativo smallint check 1..3` · `seme integer not null` (casuale, dal server) · `started_at timestamptz default now()` · `finished_at timestamptz` · `score integer` (null = in corso/abbandonata) · `stats jsonb` (contatori per controllo, max 2 KB) · `unique (member_id, game, tentativo)` · indice `(group_id, game, score desc, finished_at)`.
- RLS su `game_runs`: **select** per i membri del gruppo (`group_id in (select private.my_group_ids())`); **nessun** insert/update/delete diretto (solo funzioni `security definer`).
- Realtime: `alter publication supabase_realtime add table public.game_runs;` (senza, nessun aggiornamento e nessun errore).

### 3.3 Funzioni
- `private.regole_gioco(k)` → durata massima (s), durata minima (s), punteggio massimo, punti massimi al secondo (tabella in sezione 6, colonna "controlli").
- `private.finestra_gioco(group_id, k)` → apertura/chiusura (timestamptz) oppure null se giochi non attivi.
- `private.vincitore_gioco(group_id, k)` → `member_id` o null; null se il gioco non è ancora chiuso.
- `public.get_giochi(p_group_id)` → per ogni k: `stato` ('bloccato' | 'aperto' | 'chiuso'), `apre_alle`, `chiude_alle`, `miei_tentativi`, `vincitore_member_id` (solo se chiuso), più `ora_server` (per i countdown: il client calcola lo scarto con il suo orologio).
- `public.start_game_run(p_group_id, p_game)` → controlla: accesso fatto, membro del gruppo, giochi attivi, gioco aperto ora, tentativi < 3. Inserisce la partita con `seme` casuale; restituisce `id`, `seme`, `tentativo`.
- `public.finish_game_run(p_run_id, p_score, p_stats)` → controlla: partita mia, non ancora finita, `adesso <= started_at + durata_max + 60 s`, `adesso - started_at >= durata_min`, `0 <= score <= punteggio_max`, `score <= punti_al_secondo × secondi trascorsi + margine`. Se un controllo fallisce: salva `score = 0` e restituisce l'errore "Partita non valida" (niente dettagli). Restituisce posizione in classifica e se è il nuovo record personale.
- Trigger `before insert or update of exchange_date on groups`: blocco della data (sezione 2) + ricalcolo di `giochi_attivi`. Vale anche per `create_group`.
- `private.unlocked_accessories`: partire SEMPRE dalla sua **ultima versione** nelle migrazioni (cercarla con grep in `supabase/migrations/`; il 15/11 era `20261115100000_chat_censura_premi`) e lasciare invariato tutto il resto. Aggiungere:
  `neon` = vincitore del gioco 1 in un suo gruppo · `pazzo` = gioco 2 · `godo` = gioco 3 · `cornici` = gioco 4 · `cowboy` = gioco 5. **Non** contano per i premi olografici ("tutti e 6").
  Stessa regola per `public.save_avatar`: partire dall'ultima versione (`20261115200000_cuciture_e_cornici`).
- `public.save_avatar`: rifiutare `coloreCapelli = 8` senza `neon`, `capelli = 13` senza `pazzo`, `maglione = 6` senza `godo`, `cucitura` 2, 3 o 4 senza `cornici` (GIÀ FATTO il 15/11, migrazione `20261115200000_cuciture_e_cornici`), `cowboy` negli accessori senza sbloccarlo (già coperto dal ciclo sugli accessori).
- Revoke/grant come le altre funzioni (solo `authenticated`).

## 4. Avatar e premi (`components/avatar.tsx`, `editor-personaggio.tsx`, `avviso-premi.tsx`)
- ⚠ AGGIORNAMENTO 15/11: le cornici sono GIÀ disegnate e scelte con il campo esistente `look.cucitura` (0 filza, 1 catenella = premio `cuciture` del post con reazioni, **2 Tulipano, 3 Felce, 4 Punto croce = premio `cornici` del gioco 4**). Niente campo `cornice` nuovo: basta aggiungere `cornici` a `private.unlocked_accessories` per il vincitore del gioco 4 (l'editor le mostra da solo quando `cornici` è sbloccato; `save_avatar` già le controlla).
- `COLORI_CAPELLI[8]` = **colore neon** (proposta: fucsia fluo `#ff2bd6` con leggero alone; deve staccarsi dal verde abete e dalla toppa crema). Costante `COLORE_NEON = 8`.
- `NOMI_CAPELLI[13]` = **"Esplosione"** (taglio pazzo): ciocche a saetta e molle che sparano in tutte le direzioni, con un leggero ondeggiare (fermo con "riduci movimento"). Costante `CAPELLI_PAZZO = 13`. Deve funzionare con tutti i colori, compresi olografico e neon.
- `MAGLIONI[6]` = **maglione "GODO"**: crema con scritta GODO a punto croce rossa + fila di rombi nordici. Costante `MAGLIONE_GODO = 6`.
  ⚠ `lookIniziale` oggi usa `% MAGLIONI.length`: cambiarlo in `% MAGLIONE_GODO` (altrimenti qualcuno nascerebbe col premio). Stessa attenzione per capelli e colori: restare sotto `CAPELLI_SUPER` e `COLORE_OLOGRAFICO`.
- **Cornici: già esistono, vanno solo SISTEMATE** (richiesta di Marzia, 16/11). Oggi: la filza (default) è il tratteggio CSS `.toppa::before` in `app/globals.css` (`inset: 4px`, `border: 1.5px dashed rgb(44 74 50 / 0.55)`, cioè verde abete al 55%); le altre 4 (catenella, tulipano, felce, punto croce) sono il componente `Cucitura` in `components/avatar.tsx`, in SVG con `viewBox 0 0 100 100`, raggio 43, filo dorato `#c9931c`, tratti 1.4–1.8 unità e `z-[1]`. Correzioni:
  1. **Colore**: tutte verdi come la filza (`rgb(44 74 50 / 0.55)`, stesso valore, meglio da una variabile CSS condivisa). Via l'oro.
  2. **Spessore**: tutti i tratti uguali alla filza, **1.5 px veri a ogni dimensione della toppa** (usare `vector-effect="non-scaling-stroke"` con `strokeWidth={1.5}`, oppure calcolare in px dalla dimensione). Oggi in SVG lo spessore cresce con la toppa (a 128 px è circa 2,2 px, a 56 px circa 1 px).
  3. **Stesso cerchio**: centro e raggio uguali alla filza (`inset 4px` → raggio = metà dimensione − 4 px − 0,75 px); oggi il raggio 43/100 si allontana dal bordo quando la toppa è grande. Passare la `dimensione` a `Cucitura` per calcolarlo. I motivi (tulipani, felce, crocette) restano proporzionati e non devono uscire dalla toppa.
  4. **Sotto il busto**: la cucitura deve stare SOTTO il personaggio, come la filza (che è `::before` e quindi resta dietro). Togliere `z-[1]` e mettere l'SVG prima dell'Avatar nel DOM con il personaggio sopra (`relative`, z maggiore). Controllare che il busto copra la cucitura in basso come succede con la filza.
  5. Verificare tutte e 5 le cuciture a 40, 56, 72 e 128 px (galleria `/stile` e `/prove/personaggio`) e nel profilo, confrontandole affiancate con la filza.
  Il premio non cambia: catenella = `cuciture` (post + 5 reazioni); tulipano, felce, punto croce = `cornici` (gioco 4).
- **Cappello da cowboy** (accessorio `cowboy`, si somma agli altri, non esclusivo): cuoio marrone, tesa curva, fascia a punto croce con stellina d'oro, leggermente inclinato. Con il cappello i capelli vanno tagliati sotto la tesa (clipPath) e restano visibili ai lati: provarlo con **tutti i 14 tagli**.
- Premi visibili nel profilo SOLO se sbloccati (regola esistente). `/prove/personaggio` e la galleria in `/stile` li mostrano tutti.
- `avviso-premi.tsx`: aggiungere i nomi (`neon` "Capelli neon", `pazzo` "Taglio Esplosione", `godo` "Maglione GODO", `cornici` "Cornici ricamate", `cowboy` "Cappello da cowboy").

## 5. Pagine
- **Pagina del gruppo**: nuovo riquadro "Calendario dei giochi" (solo se `giochi_attivi`): prima di T−4 "I giochi iniziano tra N giorni"; durante: gioco di oggi + countdown alla chiusura; tocca → calendario.
- **`/gruppo/[id]/giochi`** (calendario): 5 finestrelle di feltro numerate stile calendario dell'avvento. Stati: chiusa (cucita, con countdown all'apertura), aperta (in rilievo, cliccabile), finita (mostra il vincitore col suo personaggio e il premio). Tasto tondo indietro in alto.
- **`/gruppo/[id]/giochi/[n]`** (pagina del gioco):
  - Prima: titolo, regole in 3 righe con piccola illustrazione, pallini dei tentativi (●●○), "Ogni partita iniziata conta come tentativo", tasto primario **"Gioca"** (o "Riprova (2 rimasti)").
  - **Classifica in diretta** sotto: personaggio, nome, punteggio migliore, tentativi usati, "sta giocando…" se ha una partita in corso (iniziata da meno della durata massima), chi non ha ancora giocato in fondo e spento. Righe che si riordinano con animazione a molla (framer-motion `layout`); coriandoli quando sali al primo posto.
  - Gioco a tutto schermo (`100dvh`, safe area), conto alla rovescia 3-2-1, poi partita.
  - Fine: punteggio grande, "Nuovo record!" se migliora, posizione in classifica, tasto primario "Riprova (N rimasti)" oppure "Torna alla classifica" se finiti.
  - Dopo la chiusura: annuncio del vincitore (personaggio che indossa il premio, coriandoli, fanfara); per il vincitore il pop-up premi esistente porta al guardaroba. Annuncio già visto ricordato nel telefono (`vincitori-visti:<group>`).
- **Organizza**: sotto la data, nota piatta: "Dal <data T−5> la data si blocca: iniziano i giochi." oppure "Mancano meno di 6 giorni: niente giochi per questo gruppo." Campo data spento quando bloccato.
- **Sala prove** `/prove/giochi` + `/prove/giochi/[n]`: ogni gioco giocabile senza accesso, tentativi illimitati, classifica finta con 5 amici inventati, nessun salvataggio. Aggiungere al riquadro della sala prove.

### 5.1 Diretta (punti importanti)
- Supabase Realtime `postgres_changes` su `game_runs` con filtro `group_id=eq.<id>` (insert + update). Con ~12 persone il costo RLS è trascurabile.
- **Rete di sicurezza**: ricaricare la classifica ogni 8 s mentre la pagina è visibile e subito al ritorno (`visibilitychange`), perché l'iPhone chiude i collegamenti in background. La classifica si calcola sempre dai dati del database, mai sommando gli eventi.
- Countdown basati su `ora_server` (scarto calcolato una volta), non sull'orologio del telefono. A mezzanotte la pagina si aggiorna da sola (gioco che si chiude/apre).

## 6. I 5 giochi
Tutti: verticale, una mano, un solo tipo di controllo, partite brevi, risposta immediata a ogni tocco (suono + particelle + piccolo tremolio + numeri che volano), velocità che cresce. Disegni nostri in stile feltro/natalizio nordico (Path2D su canvas, pre-disegnati in canvas fuori schermo). Casualità SOLO dal `seme` del server (stesso seme = stessa partita). Costanti di difficoltà in cima a ogni file.

| # | Nome | Abilità | Durata | Controlli server (min s · max s · punteggio max · punti/s max) |
|---|---|---|---|---|
| 1 | Palline al volo | riflessi + scelta | 45 s o 3 vite | 1 · 50 · 8000 · 260 |
| 2 | Campanelli | memoria + velocità | finché non sbagli | 2 · 600 · 12000 · 60 |
| 3 | Impila i regali | tempismo preciso | finché non manchi | 2 · 600 · 6000 · 25 |
| 4 | Slitta slalom | controllo continuo | finché non urti | 3 · 300 · 20000 · 120 |
| 5 | Palle di neve alle finestre | mira con anticipo + scelta | 60 s | 5 · 65 · 6000 · 160 |

(I limiti sono larghi; vanno ricontrollati dopo la taratura con partite vere: devono stare almeno al doppio del record realistico.)

### 6.1 Palline al volo (gioco 1)
- ⚠ Tarato con Marzia il 16/11: i valori qui sotto sono quelli di partenza. **Quelli veri sono le costanti in cima a `lib/giochi/palline.ts`** (e il riassunto in STATO.md).
- Dall'alto cadono palline. **Tocca le palline dorate** (+10). **Non toccare il carbone** (perdi 1 dei 3 cuori, la combo si azzera). Pallina dorata che tocca terra = combo azzerata **e un cuore perso** (Marzia, 16/11). Da 12 s il carbone cade sempre più spesso attaccato a una dorata (trappola). Rara **stella cometa** (3%) che attraversa in diagonale veloce: +50. Dorate a **zigzag** (da 5 s) e dorate che **lampeggiano e diventano carbone** a metà caduta (da 10 s; "carbone travestito": toccarle costa un cuore anche quando sono ancora d'oro). Rara **meteora di carbone** (4%, da 8 s) che attraversa allo stesso modo: −1 cuore (Marzia, 16/11).
- Combo: ogni 5 dorate di fila il moltiplicatore sale (×1 → ×5).
- Difficoltà: velocità di caduta da 230 a 560 px/s in 45 s; una nuova ogni 650 ms → 280 ms; dai 15 s a volte ne cadono 2 insieme; il carbone passa dal 20% al 35%. Area di tocco = raggio pallina + 12 px.
- Effetti: pallina che scoppia in brillantini, "+10 ×3" che vola, carbone che fa polvere nera e scuote lo schermo, cuore che si scuce.

### 6.2 Campanelli (gioco 2)
- ⚠ Tarato con Marzia il 16/11: **i valori veri sono le costanti in cima a `lib/giochi/campanelli.ts`** (e il riassunto in STATO.md).
- 4 campanelli 2×2 (colori diversi + nota di una scala pentatonica, suono generato dal codice). Il gioco suona e illumina una sequenza; ripetila toccando. Si parte da **4 note** (Marzia, 16/11), +1 a ogni turno **e una nota già sentita cambia** (dal turno 2); mai 3 note uguali di fila.
- Velocità della sequenza: 600 ms a nota → 280 ms dal turno 10. Dal turno 6 le note sono più brevi. Dal turno 7 (Marzia, 16/11; prima era 9) un campanello "birichino" scambia posto con un altro (animazione di 0,5 s) **prima** della sequenza: la posizione conta, il colore resta.
- Un errore = fine. 5 s per ogni tocco, altrimenti fine.
- Punteggio: 10 × lunghezza della sequenza completata + bonus rapidità (fino a +5 per nota se rispondi entro 400 ms).
- Effetti: campanello che dondola, onda di luce, sequenza giusta = scintille e campanella; errore = "stonata" buffa.

### 6.3 Impila i regali (gioco 3)
- Un pacco scorre avanti e indietro sopra la torre; **tocca per farlo cadere**. La parte che sporge viene tagliata e cade; il pacco successivo è largo quanto la parte rimasta. Mancare del tutto = fine.
- **Perfetto** (entro 5 px) → niente taglio, +2 bonus; 3 perfetti di fila → il pacco si riallarga del 10%.
- Difficoltà: velocità 260 px/s, +4% a ogni piano (massimo 900); dal piano 10 il pacco parte da un lato a caso; dal piano 20 la velocità non è più costante (accelera al centro).
- Punteggio: 10 per piano + 20 per ogni perfetto.
- Effetti: telecamera che sale, pezzo tagliato che cade ruotando, nastro e fiocco sul pacco, "Perfetto!" ricamato.

### 6.4 Slitta slalom (gioco 4)
- La slitta scende (lo sfondo scorre); **trascina il dito a destra/sinistra** (movimento relativo, morbido) per evitare abeti, pupazzi di neve e lastre di ghiaccio e prendere i regali. Un urto = fine.
- Difficoltà: velocità da 320 a 950 px/s in 90 s; varchi sempre più stretti (da 3,2 a 1,6 volte la larghezza della slitta).
- **Sempre possibile**: il percorso si genera prima come corridoio libero (curva continua, mai più stretto del minimo e con curvatura raggiungibile alla velocità attuale), poi gli ostacoli si mettono attorno. Testarlo con un bot.
- Punteggio: 1 per metro + 25 per regalo.
- Effetti: scia nella neve, sbuffi in curva, regalo che salta nel sacco, urto con neve che esplode e slitta che si ribalta.

### 6.5 Palle di neve alle finestre (gioco 5)
- Facciata di una casa con 9 finestre (3×3) e un balcone. Dalle finestre spuntano personaggi; **tocca dove lanciare**: la palla parte dal basso e impiega **0,25 s** ad arrivare (bisogna anticipare: se il personaggio si ritira prima, mancato).
- Personaggi: elfo +10 (resta fuori 1,2 s → 0,5 s) · elfo dorato +30 (0,45 s) · **Babbo Natale −25 e combo azzerata (non colpirlo!)** · dai 20 s una renna che cammina sul balcone (bersaglio in movimento, +40).
- Antispam: una palla ogni 0,2 s; colpire una finestra vuota = −2 e combo azzerata.
- Combo ×1 → ×4. Durata 60 s, ritmo che accelera (più personaggi insieme, più Babbi).
- Effetti: palla che si schiaccia, elfo che barcolla con le stelline, imposte che sbattono, Babbo Natale offeso.
- Racconto (campo `storia`): breve, lascia qualcosa da scoprire (Marzia, 16/11). Proposta: "Invece di incartare i regali, gli elfi si affacciano alle finestre del laboratorio a fare scherzi. Rispondi a palle di neve! Ma chi si affaccia non è sempre un elfo..."

## 7. Motore comune (`lib/giochi/motore.ts`) e file
- Canvas 2D a tutto schermo; risoluzione = dimensione CSS × min(devicePixelRatio, 2); ridimensionamento con `ResizeObserver` (la barra di Safari cambia l'altezza).
- **Passo fisso** 60 Hz con accumulatore (massimo 5 passi per fotogramma), disegno separato dalla logica.
- **Pausa automatica** con `visibilitychange` (partita in pausa, al ritorno "Tocca per continuare"); reset del tempo trascorso al ritorno.
- Tocco: Pointer Events + `setPointerCapture`, `touch-action: none`, niente selezione/menu col tasto lungo, niente zoom.
- Generatore casuale col seme (mulberry32). Oggetti riutilizzati (niente nuovi oggetti a ogni fotogramma).
- Aiuti: particelle, tremolio dello schermo, testo che vola, curve di easing, molle.
- "Riduci movimento": meno tremolio e particelle, gioco identico.
- Suoni in `lib/suoni.ts` (generati dal codice): colpo, combo che sale di tono, errore, note dei campanelli, taglio del pacco, urto, splash di neve, fine partita, record. Musica di sottofondo più bassa durante la partita.
- Ogni gioco: `components/giochi/<nome>.tsx` con logica **pura e deterministica** (`crea(seme)`, `aggiorna(stato, dt, input)`) separata dal disegno → si può testare senza browser.
- Componente comune `components/giochi/partita.tsx`: 3-2-1, pausa, fine partita, invio del punteggio (`finish_game_run`), riprova; in modalità prova non salva.

## 8. Collaudo (obbligatorio prima di dire "fatto")
1. **Test SQL** in una transazione annullata con `giochi.ora_finta`: apertura/chiusura a cavallo della mezzanotte di Roma; blocco della data a T−5; `giochi_attivi` con meno di 6 giorni; 3 tentativi poi rifiuto; partita abbandonata = 0; fine partita dopo la chiusura entro il margine; controlli anti-trucco; pareggio; nessun giocatore; premi sbloccati solo al vincitore e solo dopo la chiusura; un estraneo non legge le partite del gruppo.
2. **Test della logica dei giochi** con Node (`node --experimental-strip-types`, Node 22 c'è) e bot: migliaia di partite con semi diversi → nessun NaN, la partita finisce sempre, slalom sempre percorribile, punteggi sotto i limiti del server.
3. **Playwright** (4 telefoni simulati, gruppo "Test E2E Natale" con data e `giochi_attivi` impostati via SQL): diretta della classifica tra due telefoni, tentativi, annuncio del vincitore, premio nel profilo. Pulire SOLO i dati di test (chiedere prima).
4. **Taratura sul telefono vero di Marzia** (sala prove): ogni gioco deve essere difficile ma onesto; le costanti in cima ai file si cambiano senza toccare la logica.

## 9. Stato dei lavori
1. ✅ Database, motore comune, calendario, pagina del gioco con classifica in diretta, sala prove, i primi 5 giochi (Palline al volo, Campanelli, Impila i regali, Slitta slalom, Palle di neve), annuncio del vincitore, premi grafici. Collaudo con "viaggio nel tempo" (`test-e2e/giochi-tempo.mjs`, `giochi.sql`, bot in `giochi-logica.ts`).
2. ➡ Blocco F (sezione 11): da 5 a 25 giochi.

---

## 10. I 5 giochi del blocco E (approvati il 22/11, invariati; già fatti e provati nel ramo `ccr-9a1a5214-wltzfq`, non ancora in `main`; diventano i giorni 16-20)
| gioco | gesto | idea |
|---|---|---|
| Affetta il panettone | strisciare | panettoni e pandori lanciati in aria da tagliare, mai il carbone; 45 s, 3 cuori |
| La renna saltatrice | tocco a tempo | la renna corre sui tetti e salta i comignoli, sempre più fitti; finché non cade |
| Calzini spaiati | memoria a coppie | griglia di calzini a maglia da girare e accoppiare, griglie sempre più grandi, 60 s |
| Trova l'intruso | occhio | tante palline uguali e una diversa, sempre più simili; 60 s, errore = −3 s |
| Il puntale | tieni premuto e lascia | carica il lancio della stella sulla cima dell'albero che ondeggia; 10 lanci |

Doni (solo per chi vince, nell'ordine): cerchietto con corna di renna (cappello) · paraorecchie di pelo · maglione con le lucine · capelli "brina" · cornice di lucine (cucitura 5).

## 11. Blocco F – 25 giochi (approvato da Marzia il 28-29/11)

### Regole
- **25 giochi**: giorni 1-15 i nuovi, 16-20 quelli della sezione 10, 21-25 i 5 già sul sito. **Pubblicazione tutta insieme**, niente ondate.
- **Numerazione = giorno del calendario** (gioco 1 = 1° giorno … 25 = 25°). La migrazione rinumera le partite già giocate (`game_runs.game` 1-5 → 21-25) nello stesso istante della pubblicazione, a nessuno che gioca. Doni, classifiche e vincitori restano.
- **Calendario scritto per gruppo** (tabella nuova: gruppo, gioco, giorno):
  - gruppo nuovo: alla data fissata si scrivono 25 giorni di fila che finiscono il giorno dello scambio;
  - gruppi esistenti: i giochi già aperti o giocati restano dove sono; i mai aperti ricevono un giorno da domani in poi, uno al giorno, saltando i giorni occupati (anche chi ha già fatto lo scambio gioca i nuovi);
  - un gioco aperto ha il suo giorno scritto per sempre: nessun cambio di data lo riapre.
- **Data dello scambio**: bloccata per sempre dal primo gioco, anche dopo lo scambio; prima si può cambiare e si ricalcolano solo i giochi mai aperti. **Almeno 26 giorni dopo oggi: obbligo** (anche per i giorni proposti nella disponibilità); i gruppi di quest'anno con la data più vicina la tengono.
- **Pop-up "Sono arrivati nuovi giochi!"** (una volta per telefono, `PopUp`) ai membri dei gruppi che perdono qualche gioco e hanno ancora la data modificabile. Spiega che il sito è in prova e cresce, che la data è solo un traguardo (il regalo ve lo scambiate quando volete). Organizzatore: consiglio di spostare la data + tasto verso Organizza. Partecipanti: "parlatene e chiedete all'organizzatore". Nessuna data si sposta da sola.
- **Fine del Secret Santa**: il gruppo si cancella 10 giorni dopo l'ultimo gioco (o dopo lo scambio, se più tardi), oppure il **31 gennaio** se non ha una data. Resta: mai prima di 7 giorni dal primo avviso, cancellazione vera solo con l'ok di Marzia.
- **Nessun gesto del dito ricarica la pagina** (fatto): `overscroll-behavior: none` su `html` e `body`; il motore dei giochi ferma i touch "non passivi" sul canvas. Limite: il gesto "indietro" dal bordo sinistro dell'iPhone, fuori dal canvas, non si blocca del tutto.
- **Doni**, in ordine di difficoltà del gioco (più è difficile, più è bello e utile): oltre al personaggio, 1 simbolo personale in più, 1 parola personale in più, 3 versioni nuove della card del Secret Santa; altri legati alla **nuova sezione** (Marzia la spiegherà in un'altra chat).

### Calendario (fatto, `components/giochi/calendario-avvento.tsx`, visibile in sala prove su `/prove/giochi`)
Tre viste a scelta di chi guarda, tre tasti tondi piccoli con l'icona al centro in alto (ricordata nel telefono): **Pagine** da 5 giorni (si apre sulla settimana di oggi, la pagina scivola di lato, si sfoglia trascinando o con le frecce), **Griglia** 5×5 con le date, **Fila** (parte da oggi, giorni lontani più piccoli che svaniscono piano verso i bordi, striscia sotto che segue il giorno al centro). Giorni passati: "ha vinto Giulia" / "Marco vi ha stracciato". Per ora il sito vero usa ancora il calendario a 5 giorni (`calendario.tsx`) fino al passo F7.

### I 15 giochi nuovi (giorni 1-15)
| giorno | nome | gesto | idea |
|---|---|---|---|
| 1 | Il barattolo delle palline | trascina e lascia cadere | ispirato ai giochi "merge": palline di Natale di 8 misure in un barattolo; due uguali che si toccano si fondono in una più grande (schiacciata, rimbalzo morbido, coriandoli, suono che sale di tono, catene col moltiplicatore); tempo fisso, fine anche se si supera l'orlo; fisica scritta da noi |
| 2 | La tombola | tocco veloce | segna in fretta sulla cartella i numeri estratti |
| 3 | Il vetro appannato | strofina col dito | gioco calmo: strofini il vetro appannato per scoprire e trovare gli oggetti richiesti; il "panno" è limitato, vince chi strofina poco e nel punto giusto; il vetro riappanna piano |
| 4 | Biscotti allo zenzero | segui una linea | ripassa il contorno del biscotto con la glassa |
| 5 | Dolcetti in fila | scambia due vicini | allinea 3 dolcetti uguali |
| 6 | Le tre tazze | attenzione | segui il marshmallow sotto le tazze |
| 7 | Il trenino | striscia per girare | il trenino raccoglie vagoni e si allunga |
| 8 | Il vassoio dell'elfo | trascina piano | tieni in equilibrio la pila di biscotti |
| 9 | Rompi il ghiaccio | trascina | il guanto di lana fa rimbalzare la palla di neve contro i cubetti |
| 10 | Luci sull'albero | disegna un percorso | collega le lucine dello stesso colore senza incroci |
| 11 | Pacchi sul nastro | striscia | smista i regali che arrivano sul nastro |
| 12 | Parole ricamate | tocca le lettere | anagrammi natalizi |
| 13 | Il gomitolo | inclina o trascina | labirinto con gli aghi |
| 14 | Il francobollo | tessere scorrevoli | rimetti in ordine il francobollo |
| 15 | Il conto dell'elfo | tocca la risposta | calcoli lampo al mercatino |

Nessun doppione di gesto con i giochi già sul sito.

### Ordine dei lavori
F1 **portare nel ramo di lavoro i 5 giochi della sezione 10, già fatti e provati** (ramo `ccr-9a1a5214-wltzfq`: E1-E3 + bozza della migrazione E4 non applicata; da unire e rinumerare 6-10 → 16-20, niente da rifare) → F2-F5 i 15 nuovi, 3-4 alla volta, ognuno col suo bot in `giochi-logica.ts` e la sua sala prove → F6 doni (personaggio, card, simbolo/parola in più, nuova sezione) → F7 calendario vero + pop-up + regola dei 26 giorni + fine al 31 gennaio → F8 migrazione unica (rinumerazione, calendario per gruppo, `regole_gioco` 1-25, premi, trigger della data, fine) con collaudo SQL e viaggio nel tempo; **migrazione e pubblicazione insieme**.

## 12. Doni dei 25 giochi – bozza v3 (1/12, confermata da Marzia nei punti elencati; i disegni vanno approvati prima di entrare nel sito)
Regole di Marzia: **non esagerare con la quantità**; doni **coerenti col gioco**; un dono per vincitore; stellina e fiocco **non esistono più** (da togliere dal codice in F6); **un solo copricapo alla volta**: cowboy, cappello di Natale, corna, **berretto da capotreno, cappello regalo e cappello da detective** sono tutti "cappelli" (chi indossa uno non può indossarne un altro). Il maglione con le palline è scartato (troppo simile alle lucine). Le 3 card sono i temi **Vintage, Nordica, Olografica** (card "Il tuo regalo è per…", scelta dal guardaroba, e carte collezionabili). Il colore **Zenzero** vale per capelli, barba, baffi (tutto ciò che si colora con il colore dei capelli).

| gioco | nome | dono | tipo |
|---|---|---|---|
| 1 | Il barattolo delle palline | maglione "Palline di Natale" (bordeaux, palline grosse; in prova) | maglione (nuovo) |
| 2 | La tombola | taglio "Bigodini" | capelli (nuovo) |
| 3 | Il vetro appannato | **parola personale in più** | utile |
| 4 | Biscotti allo zenzero | maglione "Omino di zenzero" | maglione (nuovo) |
| 5 | Dolcetti in fila | cucitura "Caramelle" | cucitura (nuova) |
| 6 | Le tre tazze | baffi di panna | barba (nuovo) |
| 7 | Il trenino | berretto da capotreno | cappello (nuovo) |
| 8 | Il vassoio dell'elfo | **card "nordica"** | utile |
| 9 | Rompi il ghiaccio | capelli brina (spostati dal gioco 19) | colore (esiste) |
| 10 | Luci sull'albero | **card olografica** | utile |
| 11 | Pacchi sul nastro | **simbolo personale in più** | utile |
| 12 | Parole ricamate | maglione "GODO" (spostato dal gioco 23) | maglione (esiste) |
| 13 | Il gomitolo | maglione "A trecce" | maglione (nuovo) |
| 14 | Il francobollo | **card vintage** | utile |
| 15 | Il conto dell'elfo | occhiali a mezzaluna (da contabile) | occhiali (nuovo) |
| 16 | Affetta il panettone | paraorecchie di pelo | esiste |
| 17 | La renna saltatrice | cerchietto con le corna di renna | esiste |
| 18 | Calzini spaiati | maglione con le lucine | esiste |
| 19 | Trova l'intruso | cappello da detective (deerstalker) | cappello (nuovo, al posto di brina) |
| 20 | Il puntale | cornice di lucine | esiste |
| 21 | Palline al volo | capelli neon | esiste |
| 22 | Campanelli | taglio "Esplosione" | esiste |
| 23 | Impila i regali | cappello regalo (scatola con fiocco) | cappello (nuovo, al posto del GODO) |
| 24 | Slitta slalom | 3 cornici ricamate | esiste |
| 25 | Palle di neve | cappello da cowboy | esiste |
Da disegnare (10): maglione palline, maglione omino di zenzero, bigodini, caramelle (cucitura: nel bordo della toppa, SOTTO il personaggio), baffi di panna, berretto da capotreno, maglione a trecce, occhiali a mezzaluna, cappello da detective, cappello regalo. Scartati dopo la bozza (niente spille): matita, ciuffo intruso, spilla a pacchetto, colore zenzero. In più: 3 card (nordica, vintage, olografica; la card si cambia dal guardaroba) e due limiti (simbolo, parola). La corona di lucine non ha più un gioco (Luci sull'albero dà la card olografica).
Bozze dei disegni: `/prove/doni-bozze` (componenti in `components/bozze/`, NON collegati al sito).

### Albero (regole di Marzia, 1/12, valide solo se i doni sopra convincono)
- **Palline**: circa 90 combinazioni (9 forme × 10 colori), 60 al massimo sull'albero.
- **Partecipazione**: una pallina a chiunque faccia **tutti e tre i tentativi** del gioco.
- **Podio**: due palline a testa (colori e forme diversi, regola del piano dell'albero).
- **Vincitore**: ogni tanto (non sempre) una pallina **speciale** (olografica, oro, argento…), in più del dono del gioco.
- **Carte collezionabili**: doni ulteriori, da spacchettare; si decide più avanti.
