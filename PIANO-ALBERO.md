# Piano – L'albero del gruppo (ramo `claude/inspiring-noether-oy4x3b`, NON in `main`)

Richiesta di Marzia del 30/11/2026, stato al 4/12. Documento di passaggio. Non aprire PR né toccare `main` finché Marzia non lo chiede. Valgono le regole di CLAUDE.md.

## Stato (4/12)
- **Fatta e rifinita tutta la parte grafica e interattiva in sala prove, senza database** (nessuna migrazione scritta): albero 2D su canvas che simula il 3D (three.js scartato) con 6 luci + 4 tinsel + 60 palline, scatolone con scotch, alette in due tempi, scomparti e doppioni, regali («Fai un regalo», impacchetta, scarta), lettere, presenti in diretta (finti) con saluto, sfondo baita giorno/notte, catalogo da 70 palline. Pagine: `/prove/albero` (bozza e catalogo) e `/prove/albero/decora` (la schermata vera, dati finti).
- Il ramo è `claude/inspiring-noether-oy4x3b`, non in `main`. Nessuna PR aperta.

## File
- `lib/albero.ts`: costanti, quote, colori/forme, tipi lettera/regalo, texture carta, griglia ricamo.
- `components/albero/`: `albero-gira.tsx` (albero, hit test), `pallina.tsx`, `tinsel.tsx`, `annaffia.tsx`, `scatolone.tsx`, `regalo.tsx` (impacchetta/apri).

## Revisione del 1/12 (sala prove `/prove/albero/decora`)
- Pillola presenti: numero reale + «ora», max 5 avatar e cerchio «+N». Saluto: avviso vermiglio grande (portale nel body), un saluto al minuto a testa (conto alla rovescia nei tasti); lato server basterà anche un limite in ricezione.
- Albero 1,3× (fino a dove la stella resta sotto la testata), scatolone chiuso più basso con la scritta sul cartone; regali sotto l'albero 1,5×.
- Scatolone: scotch su tutta la linea, scritta piccola; alette in due tempi (destra/sinistra poi sopra/sotto) con rotazione oltre 180° (`ANGOLO_FINALE`); cose dentro scalate col numero (`dimensioneCose`), sovrapposte oltre il minimo.
- «Fai un regalo» rifatto: riquadri come il guardaroba, regalo grande fisso che si rimpicciolisce scorrendo, timbro con l'avatar, anonimo/firma illustrati, ricamo a tasto; cosa dentro il pacco ~3× (`DIM_DENTRO`).
- Pulsante «Prove» in sala prove: quantità nello scatolone, tipo di regalo scartato, persone, saluto simulato. Pulsante «Fai un regalo» come nella foto e avviso alla prima apertura dello scatolone: fatti. Sfondo baita: solo due prove in immagine, non nel sito.

## Seconda revisione del 2/12 (grafica, da tenere come regole)
- **Palette**: solo i colori delle stoffe (`lib/parole.ts`): un solo rosso (vermiglio), un solo celeste (ghiaccio). Varianti = «sbiadito» (`sbiadito()` in `lib/albero.ts`, 50% verso il bianco). Carta: 6 colori; fiocco = stesso colore sbiadito; palline: vermiglio, senape, rosa, crema, ghiaccio, kraft, bordeaux, notte + corallo e burro (sbiaditi).
- Testi e misure come il resto del sito (titoli 24, tasti 18 Basteleur, testo 16, note 14; campioni 44; riquadri p-6). Liste a scorrimento con bordi sfumati (`.sfuma-v`, `.sfuma-o` in globals.css).
- «A chi?» e «Chi lo manda?» sono condivisi (`components/albero/scelte-regalo.tsx`): usati in «Fai un regalo» e nella lettera (firma compatta).
- Albero a metà tra la prima versione e quella enorme; regali 37 px a terra (davanti più in basso del vaso); sfondo baita (`sfondo-baita.tsx`); scritta «Il tuo scatolone» su una riga sua.
- Saluti: timer di 1 minuto per ogni persona. Costo: trascurabile (al massimo 49 messaggi al minuto a testa in un gruppo da 50).

## Terza revisione del 3/12
- **Palline nuove** (`lib/albero.ts`, `components/albero/pallina.tsx`): forme tonda/goccia/ghiacciolo/pigna; 10 finiture (vermiglio, verde, crema, oro, argento, con prevalenza dell'uno o dell'altro) × 8 motivi (liscia, pois, righe, spirale, rete, stelline, squame, quadri); speciali olografica (come i capelli), brina e neon; il fiocco di neve è solo brina. Ogni minigioco dà a ogni giocatore una pallina diversa a caso (doppioni rari): i premi veri andranno scelti dal server fra queste combinazioni, non da un elenco fisso.
- Fiocchi: tinte del commit ed1836e (oro, argento, vermiglio, crema, abete, rosa). Carte: vermiglio, blu notte, abete, senape, rosa, crema. Disegni di pois/bastoncino/maglia: vermiglio sulla carta crema.
- Sfondo baita giorno (camino spento, sole) e notte (camino acceso, luna); il tappeto mattone è il suolo sotto l'albero (disegnato dall'albero).
- Pacco: il dono è già dentro, fermo, e si chiude solo la scatola; scartando resta fermo finché la scatola non va via, poi si ingrandisce.

## Palline e doni dai minigiochi (decisioni di Marzia, 4/12) — inventario e percentuali
**Inventario: 50 palline** (senza blu e viola dal 5/12). Forme: rotonda, goccia, ghiacciolo, pigna (la pigna è sempre tinta unita di base).
- **16 lisce** (tinta unita): vermiglio, verde, oro, crema × 4 forme.
- **30 decorate**, ordine rigoroso [colore base + colore del motivo], 3 coppie: vermiglio+crema, verde+oro, crema+oro. Rotonda e goccia: rete, stelline, squame (3 × 3 = 9 l'una); ghiacciolo e pigna: solo rete e squame (2 × 3 = 6 l'una).
- **4 speciali**: olografica (solo rotonda, colori dei capelli), brina (solo goccia), neon (solo pigna), fiocco di neve (forma unica). Si trovano solo come premio del 1° posto.
Nello scatolone ne stanno al massimo una cinquantina. Si parte con 2 standard a caso (mai speciali).

**Estrazione di una pallina standard**: ogni pallina «semplice» (liscia) ha la stessa probabilità per tutti i giocatori, e ogni decorata ha la stessa probabilità delle altre decorate (nessun peso per colore o forma). Cambia solo la probabilità che la pallina sia decorata invece che liscia:

| Posizione | P(decorata) | P(liscia) |
|---|---|---|
| 4° e oltre (1 pallina) | 70% | 30% |
| 3° (per ognuna delle 2) | 80% | 20% |
| 2° | 88% | 12% |
| 1° | 95% | 5% |

(Con un'estrazione uniforme sarebbe 76% / 24%.) I doppioni escono da soli, tanto più spesso quante più ne hai già. Nello scatolone i doppioni stanno sempre uniti e segnati (×2, ×3…); solo i doppioni si possono regalare.

**Premio del minigioco** (dopo le 3 partite):

| Posizione | 2 palline | doppie tra loro | luce/tinsel verde o rosso (comuni) | luce/tinsel oro o argento (medi) | (rari: non esistono più, valgono come i medi) |
|---|---|---|---|---|---|
| 4° e oltre | 1 pallina (100%) | – | – | – | – |
| 3° | 80% | 15% | 14% | 4% | 2% |
| 2° | 65% | 5% | 22% | 8% | 5% |
| 1° | 40% (sempre diverse tra loro; doppioni solo rispetto a ciò che hai già) | 0% | – | – | – |
| 1°, se esce una luce o un tinsel (30% luce, 30% tinsel) | – | – | 30% | 45% | 25% |

Chi vince palline non vince luci o tinsel (sono doni diversi). Al 1° posto il 15% delle volte una delle due palline è speciale. Luci: verde, rosso, oro, bianco (+ arcobaleno, speciale). Tinsel: **solo 4 colori**, rosso, verde, argento, oro (blu e viola tolti l'8/12: chi li aveva ha argento e oro; migrazione `20261208110000`) (per le luci «argento» = bianco). Sull'albero stanno **6 luci e 4 tinsel** (tinsel da 6 a 4 posti l'8/12; migrazione `20261208120000`: i tinsel nei posti 4 e 5 tornano nello scatolone). Quote a testa (`luciPerPersona`, `tinselPerPersona`): fino a 5 persone 2 luci + 2 tinsel; da 6 a 20 persone 2 luci + 1 tinsel; oltre (fino a 50) 1 luce + 1 tinsel (gruppi da 1-2 persone: luci 6 o 3 a testa, tinsel 4 o 2).

**Doppioni**: nello scatolone sono un solo gruppo unito con il segno ×N (N qualsiasi: ×2, ×3, ×4…); nel sito vero e nella sala prove ci possono essere tutte e 50 le palline (nessun tetto oltre il catalogo).

## Regole decise
- **Luci arcobaleno (7/12)**: al posto delle luci blu e viola (chi le aveva: blu → bianche, viola → oro). Speciali: solo con la **settima vittoria** (1° posto, anche a pari merito; 18/12, prima la decima) nei minigiochi, oltre ai soliti doni, come ultima scheda del pop-up unico dei doni (telefono: `doni-visti` gioco + 1000). Lampadine nei colori della palette (vermiglio, senape, verde, ghiaccio, rosa). Le luci rare dei premi valgono come le medie; blu/viola restano solo per i tinsel (quindi la quota «rari» scende a circa metà). **Tutte le luci lampeggiano** vivaci e alternate (un ciclo ogni 1,5 s, `PERIODO_LUCI`; dall'8/12, prima 3,6 s) (`luminosita` in `lib/albero.ts`; ferme con «riduci movimento»). Pop-up di fine crescita: tasto «Vediamo».
- **Sblocco**: card sotto Santa Chat e Mini giochi; si apre quando tutti gli *entrati* hanno fatto sondaggio e messo qualcosa in bacheca; prima lucchetto e chi manca. Scriverlo nella sezione bacheca/sondaggio.
- **Albero uguale per tutti**: 60 palline, **6 luci, 4 tinsel**. Cresce in 10 giorni, 2 annaffiate al giorno a persona (ora italiana); una annaffiata vale 1/(persone×20); bonus del podio (3/2/1) = **scorta** di annaffiate dorate che valgono metà: si danno anche prima dello sblocco e si accumulano (finché l'albero non è cresciuto; poi non se ne danno più), si usano dopo le 2 del giorno; le 2 giornaliere non si accumulano.
- **Doni dei giochi**: si possono ricevere anche prima che l'albero sia cresciuto o sbloccato; le cose si usano solo a albero cresciuto (scatolone). Il pop-up è lo stesso dell'annuncio del vincitore (`components/giochi/doni-albero.tsx`, mostrato da `AnnunciVincitori` dopo gli annunci): una scheda per dono (si scorre col dito), ognuna col suo tasto «Vai all'albero» / «Vai ad annaffiare», **grigio e spento se l'albero non è ancora sbloccato**; il telefono ricorda i giochi già mostrati (`doni-visti:<gruppo>`).
- **Pagina in crescita**: stessa baita e stesso albero, nella stessa posizione, della pagina addobbabile; cambia solo l'interfaccia intorno. In alto la barra di avanzamento con il **numero di annaffiate fatte da tutti** (con la goccia in contorno; una bonus conta mezza; totale = persone × 20), a sinistra le gocce (azzurre = annaffiate di oggi, dorate = bonus), in basso solo «Annaffia». «Chi guarda l'albero» e i saluti **non ci sono finché l'albero non è addobbabile**. Arrivati al 100%: pop-up «Congratulazioni!» con «Aggiorna la pagina», che ricarica e mostra la versione con gli addobbi.
- **Sala prove**: `/prove/albero/innaffia` è la pagina vera con un database finto (`lib/albero-prova.ts`); i pop-up dei doni (3 stati dell'albero) sono in `/prove/giochi`.
- **Pop-up dei doni**: il dono è il protagonista; misure fisse per scheda (figura 176, nome 56, nota 40) e tasti in basso fermi, così scorrendo non si sposta niente.
- **Canale Realtime privato** (`albero:<gruppo>`): politiche su `realtime.messages` con `private.canale_albero_ok`; solo i membri del gruppo ascoltano e scrivono.
- **Quote a testa** (si toglie solo il proprio; contatori piccoli a sinistra): palline `max(2, ceil(60/persone))`; luci e tinsel con `luciPerPersona`/`tinselPerPersona` (fino a 5 persone 2+2, da 6 a 20 2+1, oltre 1+1).
- **Scatolone «addobbi natale»**: uno a testa, a crescita finita, spazio sempre riservato, con la scritta «Il tuo scatolone» su una riga sua; si tocca per alzarlo; scotch da tagliare col dito dall'alto la prima volta; poi le alette si aprono in due tempi (destra/sinistra, poi sopra/sotto, oltre 180°); avviso «povero / senza pietà» 2 secondi dopo l'inizio. Tre scomparti (Palline, Luci, Tinsel). Le cose crescono se sono poche e si sovrappongono se sono tante (fino a tutte e 50). I **doppioni** sono UNA figura con il segno ×N (N qualsiasi), davanti ai bordi della scatola ma sotto le alette; sono gli unici regalabili. Con 0 luci e 0 tinsel compaiono ragnatele che si tolgono toccandole. Si trascina sui posti (si illumina quello dove cade); ogni cosa si appende una volta sola. **Kit iniziale**: 2 palline standard a caso (mai speciali); luci e tinsel iniziali: da decidere.
- **Luci/tinsel**: dieci fili (6 luci e 4 tinsel) alternati con versi alternati; colori: luci verde, rosso, oro, bianco (+ arcobaleno); tinsel rosso, verde, argento, oro (4 colori). Rarità: verde/rosso comuni, oro/argento/bianco medi (il gruppo raro non esiste più). «Modifica» (pennarello) = contorno nero sottile sulle mie; notte = tasto tondo (cambia anche lo sfondo); avvisi = pillola crema della bacheca.
- **Palline**: inventario da 70 (vedi sezione sopra). Brina ferma (non fa ridisegnare l'albero), olografica cangiante con scintille, neon con alone.
- **Lettere**: incastrate tra i rami con toppa del nome; si scrivono da una busta che sbuca a destra («Una lettera sull'albero», 150 caratteri, «A chi?» e «Chi la scrive?» come in «Fai un regalo»); una per persona; il destinatario la tiene o la lascia. **Le lettere tenute vanno sul piano della cassettiera in bacheca**, accumulate, tocco = scelgo quale leggere (ridurre l'area del kit da ricamo).
- **Regali** sotto l'albero con toppa col nome, a terra sul tappeto (davanti più in basso del vaso); apribili solo dal destinatario (si vede chi l'ha mandato o l'anonimo). Si regalano solo i **doppioni** (palline/luci/tinsel; non i doni del personaggio né il cappello easter egg). «Fai un regalo»: riga fissa in alto (indietro + cosa regali), regalo grande attaccato sotto, «A chi?», quattro riquadri quadrati (Carta, Texture, Fiocco, Toppa), «Chi lo manda?» (anonimo o firma), «Ricamo», «Impacchetta» fisso.
- **Doni dei giochi**: tabella nella sezione sopra (podio, doppie, luci e tinsel per rarità, speciali solo al 1° con il 15%). **Si ricevono sempre**, anche con albero bloccato (il pop-up invita ad appenderli).
- **Stella luminosa** (regole di Marzia, 7-8/12): la riceve chi, finiti i 25 giochi, ha il **punteggio sommato più alto** (non per forza chi ha vinto più giochi); a parità conta chi ha giocato più giochi. Finiti i giochi, nei Mini giochi compare un pop-up ("Vediamo") che manda all'albero. **Nessuno aspetta gli altri**: l'introduzione la vede **ognuno, una volta sola, la prima volta che apre l'albero** a giochi finiti (ricordato nel telefono, `stella-intro:<gruppo>`); poi la stella aspetta in basso finché la persona giusta non arriva (anche se non c'è nessuno). **Introduzione** su sfondo verde a tutto schermo (lo sfondo vero sta già sotto): la stella nasce al centro e cresce girando veloce su un asse verticale (rotazione frontale), rallenta e si ferma; sotto la frase («La stella va a chi ha giocato ogni giorno…»), dopo 5 secondi «E questa persona è…», dopo altri 3 il **nome** in grande (più in basso del margine alto) con coriandoli e tutto che vibra; poi scintille gialle, il verde svanisce coi suoi testi e la stella scende in basso brillando. Sotto/sopra la stella una scritta piccola «<nome> deve portare la stella fino in cima». ****Si può mettere in cima solo dal giorno dopo l'ultimo gioco, dalle 18 (ora italiana)** (`sblocca_tra` in `stella_luminosa`, controllato anche da `appendi_stella`): prima la stella aspetta in basso, sopra la stella la scritta «<nome> potrà mettere la stella domani alle 18», in alto un conto alla rovescia con i secondi (`00:12:03`), e nella scheda «L'albero» della pagina del gruppo la stessa frase con il conto SENZA secondi (`tra 5 h 12 min`, si aggiorna ogni 20 s: i secondi stanno solo nella scena); in questa attesa l'albero si può usare normalmente. Scaduto il conto la scritta diventa «<nome> deve portare la stella fino in cima» e per chi la riceve l'interfaccia sparisce (gli altri continuano a usare l'albero). **Solo chi la riceve la può spostare** (anche nel database: `appendi_stella`); tenendo premuto le scintille aumentano, trascinando si rimpicciolisce fino alla misura esatta della cima. È **la stessa stella** che resta sull'albero, che poi fa **due giri tranquilli con rimbalzo finale**. Durante l'introduzione sparisce tutta l'interfaccia **tranne il tasto del volume**; la musica passa a quella dell'apertura della busta per tutta la scena (suoni nuovi per presa, scintille, appesa); stella e scintille stanno SOTTO comandi, schede e pop-up (z-index 10, nello stesso strato della pagina: niente portale sul body, che li metteva sopra a tutto). La stella è a **cinque punte a faccette con l'attacco da infilare sulla cima**, con spessore (strati in 3D) così quando gira si vede il volume; appesa in cima, le scintille si spengono piano in 4 secondi (raggio che si stringe fino a zero, poi la tela si pulisce e il ciclo si ferma). Tolti: sala d'attesa e regola «parte solo se ci sono tutti», foto da condividere, «Rivedi il finale», messaggio del vincitore.
- **Diretta**: Presence solo per «chi sta guardando l'albero» (pillola in alto con numero reale + «ora», al massimo 5 avatar più «+N»); un saluto al minuto **per ogni persona**, avviso grande a chi lo riceve; la rotazione non si trasmette. Costo trascurabile (al massimo 49 messaggi al minuto a testa in un gruppo da 50).
- **Schermo**: la pagina dell'albero blocca lo scorrimento (`lib/blocca-scorrimento.ts`) così le barre del browser non si nascondono e l'albero non cambia misura.
- 25 giochi previsti (altro ramo). **Carte collezionabili** (48, pacchetti da strappare stile Pokémon, doppioni regalabili): da progettare dopo l'albero.

## Cosa manca (in ordine)
**A. Decisioni (Marzia, 4/12)**
- Luci e tinsel NON ci sono nello scatolone di base: ci sono solo se si sono vinti. Il kit iniziale è solo 2 palline standard.
- Percentuali della tabella dei doni: **confermate**.
- Doni dei minigiochi: palline, luci e tinsel NON sono gli unici doni; si ricevono anche le personalizzazioni già decise (capelli, maglioni, cuciture…).
- Premi e palline «esplorando il sito»: no, per ora (poi si vede).
- Se una persona sparisce dal gruppo: i pezzi appesi **restano sull'albero** (fatto: `member_id` diventa null, i pezzi nello scatolone si cancellano).
- Ancora aperto: testo della voce in `lib/novita-sito.ts` (tono misterioso, «una piantina, chissà cosa diventerà»; Marzia lo conferma, insieme alle novità dell'altro ramo).

**B. Database — APPLICATO e COLLAUDATO sul Supabase vero il 4/12** (`supabase/migrations/20261204100000_albero.sql`; `test-e2e/albero.sql` tutto OK anche lì; avvisi di sicurezza: nessuno nuovo). La migrazione dei 25 giochi (`20261203100000`) è applicata sul progetto vero dal 4/12 (12 gruppi con data hanno ora il calendario, 300 giorni scritti; manutenzione dei giochi ancora accesa), più `20261204150000_push_promemoria_calendario` (le notifiche leggono il calendario nuovo). ⚠ `test-e2e/albero.sql` (parte riscossione doni) va aggiornato al calendario per gruppo (`group_games`) e rilanciato.
- Provato in un Postgres 16 locale con un ambiente finto: migrazione + collaudo `test-e2e/albero.sql` (55 controlli, tutti OK, percentuali comprese). **Non ancora provato su Supabase**: `execute_sql` e RLS vere vanno verificate.
- Tabelle: `albero_catalogo` (62 voci: 50 palline, 6 colori di luci, 4 di tinsel), `albero`, `albero_annaffiate`, `albero_oggetti` (scatolone + appesi, doppioni = righe uguali), `albero_doni`, `albero_regali` + `private.albero_regali_segreti`, `albero_lettere` + `private.albero_lettere_segreti`. Cancellazione a cascata col gruppo.
- Funzioni del sito: `get_albero`, `annaffia`, `appendi_oggetto`, `togli_oggetto`, `riscuoti_doni`, `fai_regalo`, `apri_regalo`, `scrivi_lettera`, `leggi_lettera`, `tieni_lettera`. Private: sblocco, kit, estrazione (`estrai_premio`), quote.
- Limiti fissati: 10 regali e 14 lettere contemporanei sotto l'albero (sono i posti disegnati).
- I doni si riscuotono con `riscuoti_tutti_doni(gruppo)` (riscuote i nuovi e ridà l'elenco completo, il telefono filtra i già visti); la scorta bonus è `private.bonus_rimasti`. Migrazioni: `…170000_albero_bonus_scorta`, `…180000_doni_elenco_canale_privato`, `…200000_albero_persone_nello_stato`.

**C. Pagine e collegamenti** — FATTI nel codice, da provare sul telefono: pagina `/gruppo/[id]/albero` (`components/albero/albero-pagina.tsx`), scheda nel gruppo, annaffia (animazione dell'annaffiatoio inclusa), doni (pop-up nelle pagine dei giochi), lettere (scrivi/leggi/tieni, elenco «Le mie lettere»), regali, presenza e saluti Realtime (`lib/albero-presenza.ts`). Fatte il 5/12: lettere tenute sul piano della cassettiera (pila di lettere al posto della matassina, tocco = elenco, `public.mie_lettere_tenute`), notte che segue l'ora del telefono (dalle 18 alle 7; col tasto si sceglie e resta).
Ancora da decidere:
4. Notte: fatta (segue l'ora del telefono finché non si usa il tasto).

**D. Dopo**
1. ~~Stella luminosa~~ FATTA (7/12, nuova versione): `public.stella_luminosa` / `avvia_stella_scena` / `appendi_stella` (migrazione `20261207200000`, applicata; `tests/db/stella-luminosa.test.ts`), scena `components/albero/stella.tsx` (`lib/stella.ts` per fasi e misure), pop-up `components/avviso-stella.tsx` nei Mini giochi (`stella-avviso:<gruppo>`); sala prove `/prove/albero/innaffia?v=stella` e «Stella luminosa: scena finale» in `/prove/albero/decora`. Test e2e in `tests/e2e/stella.spec.ts`.
2. Carte collezionabili (48).
3. Suoni (tasti, sottofondo) come da CLAUDE.md.
4. Aggiornare `STATO.md` e `CLAUDE.md`.

**E. Piccoli debiti tecnici emersi dalla revisione**
- Aree toccabili dei campioni nei riquadri quadrati: ~41 px, sotto i 44 richiesti.
- Nello scarto le misure dell'oggetto sono per un contenitore da 300 px (su telefoni molto stretti può esserci un piccolo salto): misurare il contenitore.
- Le ragnatele si decidono solo all'apertura dello scatolone.
- L'olografica ridisegna di continuo l'albero (batteria): limitare i fotogrammi e fermarla a pagina nascosta.
- `lib/blocca-scorrimento.ts`: se due schermate lo usano insieme, contare quante lo hanno attivo prima di ripristinare.

## Note tecniche
- Dev: `NODE_USE_ENV_PROXY=1 npx next dev -p 3100`; Playwright da `.cjs` (iPhone 13). `npx tsc --noEmit` mostra 3 errori vecchi (`LayoutProps`/`PageProps`).
