# Piano – L'albero del gruppo (BOZZA, ramo `claude/inspiring-noether-oy4x3b`, non in `main`)

Richiesta di Marzia del 30/11/2026. **Stato: bozza in sala prove (`/prove/albero`, canvas 2D che simula il 3D), in attesa dell'ok di Marzia prima del 3D e del database.**
Regole di CLAUDE.md valide (mobile first, feltro, tre tasti, contrasto, suoni, ecc.). `three` si carica solo nella pagina dell'albero (e della busta), con versione 2D per "riduci movimento"/senza WebGL.

## Decisioni di Marzia (30/11, aggiornate)
- **Grafica**: NIENTE 3D vero (provato `three`, scartato). Albero in **2D di feltro che simula il 3D** (`components/albero/albero-gira.tsx`, canvas): si gira col dito, palline/luci/tinsel girano attorno all'albero (davanti più grandi, dietro nascosti), i festoni degli orli e le cuciture scorrono. Girando o scuotendo il telefono le palline dondolano.
- **Sblocco**: card sotto Santa Chat e Mini giochi. Si apre quando tutti **gli entrati** hanno fatto sondaggio e messo qualcosa in bacheca (un nome mai entrato non conta). Finché non succede: spenta col lucchetto + chi manca. **I doni dell'albero (palline, luci, tinsel) si ricevono SEMPRE** (anche se l'albero non è sbloccato o cresciuto): il pop-up dice «puoi appenderlo all'albero del gruppo» e invita a farlo (se è bloccato spiega quando si apre). Le annaffiate bonus del podio contano solo finché l'albero cresce.
- **Albero UGUALE per tutti** (`lib/albero.ts`): **60 palline, 4 luci, 4 tinsel, 7 piani**. Cresce in 10 giorni con 2 annaffiate al giorno a persona; **una annaffiata vale 1/(persone × 20)** dell'albero (persone entrate allo sblocco), quindi con tutte le annaffiate di tutti in 10 giorni è finito. Le bonus del podio valgono la metà e contano solo finché l'albero non è finito. Chi non annaffia rallenta tutti.
- **Quote per persona**: palline = `max(2, ceil(60/persone))` (5 con 12 persone, 3 con 20, 2 da 30 in su: sopra le 30 si prendono finché ce n'è); luci e tinsel = `max(1, ceil(4/persone))`. Ognuno toglie solo le sue. Contatori tipo «27/60 palline · 1/4 luci · 1/4 tinsel». Interruttore luce spenta.
- **Scatolone «per natale»**: uno a testa, a crescita finita, sulla schermata dell'albero, SEMPRE visto dall'alto; lo scotch si taglia col dito, poi si apre con gli **scomparti come i cassetti della bacheca** (targhette di stoffa col conto, cose che galleggiano sparse, tocco = cassetto con tutto quello che hai, nome in una pillola, si trascina sull'albero; ogni cosa si appende una volta sola). Kit di partenza: 2 palline, 1 luce, 1 tinsel (rosso/verde alternati); il resto dai giochi.
- **Annaffiare**: annaffiatoio piccolo e semplice; animazione solo per chi annaffia (non in diretta): entra, si inclina, gocce, balzo dell'albero, stelline, «+1».
- **Palline**: 9 forme (tonda, goccia, stella, cuore, campana, rombo, fiocco di neve, ghiacciolo, pigna) × 10 colori + 2 speciali (olografica, illuminata). Il 1° di un gioco ne prende **due insieme** (stesso colore e forma diversa, o stessa forma e colore diverso), 2° e 3° una; le speciali solo al 1°. Luci e tinsel verdi/rossi anche a 2° e 3°; oro/argento (e luce bianca) solo ai primi. I doppioni si regalano solo a chi non è mai salito sul podio. Giochi previsti: 25 (preparati in un altro ramo).
- **Luci e tinsel** (1/12): otto fili che si ALTERNANO (luce, tinsel, luce, tinsel…) e ALTERNANO IL VERSO (sia luci sia tinsel ne hanno di entrambi: +, −, −, +, +, −, −, +); ognuno con quota, fase e passo suoi, mai due uguali, con qualche incrocio. Lampadine fisse sul filo (girano con l'albero). Tinsel con anima e setole.
- **Tratteggi dei posti solo mentre trascini** quella cosa (palline, luci, tinsel, stella); il posto dove cade si illumina (per luci/tinsel un alone dorato largo + linea piena).
- **Le mie cose si riconoscono con discrezione**: pallina con chiarore caldo e filo dorato, lampadine con un anellino dorato, tinsel con un filo dorato sottile; tasto stella a destra = «evidenzia le mie» (le altre si spengono un po').
- **Schermata dell'albero** (`/prove/albero/decora`): albero a tutta schermata; in alto indietro + toppe dei presenti sull'albero + pillola «N qui» (apre l'elenco con «Trill»: la toppa trema e suona) e sotto i tre conti piccoli; a destra lettera, «evidenzia le mie», notte; frecce per girare ai lati; in basso lo scatolone, che si tira su/giù e si abbassa da solo mentre trascini.
- **Scatolone** (1/12): scotch da tagliare + animazione, poi scomparti di cartone (Palline grande a sinistra; Luci, Tinsel, Speciali a destra), cose appoggiate e storte, cartellini di stoffa attaccati sul fondo come appunti (le cose li coprono), ogni scomparto scorre da solo. Tocco su una cosa = nome + «⋯» → «Fai un regalo» (solo doppioni, segnati ×2).
- **Lettere** sull'albero, appese ai rami con l'etichetta del destinatario (max 14 visibili); per me: sigillo + chiarore, tocco = leggo (la tengo nel profilo / la lascio). **Regali** sotto l'albero, intorno al vaso, con carta/fiocco/etichetta scelti; per me chiarore dorato, tocco = «Apri il regalo»; per altri: «solo X può aprirlo».
- **Fai un regalo**: da «⋯» su un doppione → pagina: a chi, carta (8 colori + tinta/pois/righe/stelline), fiocco (6), etichetta di stoffa (5) con «per Nome», firma facoltativa (senza = anonimo), pasticcia col dito sulla carta; «Impacchetta» (la cosa cade nella scatola, la carta avvolge, nastro, fiocco, etichetta) → «Metti sotto l'albero».
- **Doppioni delle palline**: non sono un problema, anzi attivano i regali.
- **Palline** appoggiate al fianco del piano con un filo (non sospese); girando l'albero si inclinano all'indietro e oscillano. Trascinando verso sinistra l'albero gira verso sinistra.
- **Riduci movimento**: niente rotazione da sola, inerzia, dondolii né scintillii, ma l'albero si gira lo stesso col dito (muove l'utente) e con due tasti ← → a scatti di 45° (anche tastiera). Così si vede tutto.
- **Doni sparsi nel sito**: le 90 palline standard si danno anche a caso esplorando il sito (proposta da confermare con Marzia: una pallina a sorpresa per ogni dono del sito già esistente, per primo post, prima reazione, primo ricamo, personaggio salvato, ecc.; scelta casuale fissata dall'utente e dall'evento, senza doppioni finché possibile).
- **Stella luminosa**: al peggiore di tutti i giochi (tra chi li ha giocati tutti), «non è un dono di consolazione…». Scena con gli altri che guardano, rotazione bloccata, particelle, poi giro finale; foto condivisibile come la bacheca.
- **Lettere**: una per persona, a una persona scelta; busta con etichetta del destinatario, solo lui la apre; anonima salvo firma; il destinatario la tiene nel profilo o la lascia; se la tiene chi l'ha scritta può scriverne un'altra.
- **Regali sotto l'albero**: carte di Natale collezionabili (48, rarità e olografiche), pacchetti da strappare in alto, una carta alla volta, si inclina trascinando. Da progettare dopo l'albero.
- **Diretta**: personaggi in cerchio attorno al vaso (da ridisegnare, il primo tentativo non piaceva), Presence solo "chi c'è", messaggi piccoli per addobbi; la rotazione non si trasmette mai.

## Da decidere
- Con 25 giochi il calendario "un gioco al giorno" va ripensato (oggi 5, blocco E = 10).
- Quando e come arrivano le carte.
- Finestra di crescita se lo sblocco avviene tardi (es. a meno di 10 giorni dallo scambio).

## Ordine dei lavori
1. ✅ Bozza grafica (`/prove/albero`, `components/albero/disegni.tsx`).
2. Albero 3D in sala prove (rotazione, scuotimento, luci, tinsel, 2D di riserva).
3. Pagina vera + database (migrazione solo con tabelle nuove, applicata con Marzia al computer): sblocco, annaffiate, crescita, presenze.
4. Scatolone e trascinamento. 5. Lettere. 6. Doni dei giochi, doppioni, carte. 7. Stella e finale. 8. Collaudo, STATO.md, Novità del sito (testo da far confermare a Marzia).
