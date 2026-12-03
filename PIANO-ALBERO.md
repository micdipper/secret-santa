# Piano – L'albero del gruppo (ramo `claude/inspiring-noether-oy4x3b`, NON in `main`)

Richiesta di Marzia del 30/11/2026, stato al 1/12. Documento di passaggio. Non aprire PR né toccare `main` finché Marzia non lo chiede. Valgono le regole di CLAUDE.md.

## Stato
- Fatta solo la **bozza interattiva in sala prove, senza database** (nessuna migrazione scritta). Pagine: `/prove/albero` e `/prove/albero/decora` (la schermata vera, dati finti). Ultimo commit `899da2e`.
- Da chiedere a Marzia: la forma delle ali dello scatolone (trapezi stretti verso l'esterno) è quella dello schizzo?
- Grafica: albero **2D su canvas che simula il 3D** (three.js scartato).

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

## Palline e doni dai minigiochi (decisioni di Marzia, 4/12) — tabella con le percentuali
**Catalogo**: 60 palline standard = 4 forme (tonda, goccia, ghiacciolo, pigna) × 3 finiture (rossa e crema, verde e oro, crema e oro) × 5 motivi (liscia, rete, stelline, squame, quadri). Pigna sempre tinta unita di base. 4 speciali: olografica (solo tonda, colori dei capelli), brina (solo goccia), neon (solo pigna), fiocco di neve (senza finitura né motivo). Nello scatolone ne stanno al massimo una cinquantina.
**Estrazione delle standard**: tutte a caso, ma le finiture pesano 3 : 1,5 : 1 (rossa e crema 55%, verde e oro 27%, crema e oro 18%), così la maggior parte è a prevalenza rossa. Un doppione esce da solo, per caso, tanto più spesso quante più ne hai già (chance = possedute ÷ 60).
**All'inizio**: 2 standard a caso a testa (mai speciali).

| Posizione nel minigioco | 2 palline | di cui 2 doppie tra loro | luce o tinsel verde/rosso | luce o tinsel oro/argento |
|---|---|---|---|---|
| 4° e oltre | 1 pallina standard (100%) | – | – | – |
| 3° | 80% | 15% | 17% | 3% |
| 2° | 65% | 5% | 28% | 7% |
| 1° | 40% (sempre diverse tra loro; doppioni solo rispetto a quelle che hai già) | 0% | – | – |
| 1°, luce (30%) o tinsel (30%) | – | – | 50% | 50% (oro e argento alti) |

Note: chi vince palline non vince luci/tinsel (sono doni diversi); l'esito del 1° (2 palline / una luce / un tinsel) è a sorte. Le speciali: solo al 1°, 25% che una delle due palline sia speciale. **Da confermare con Marzia**: le percentuali e quest'ultima regola sulle speciali sono una mia proposta. Per le luci «oro e argento» vale oro e bianco.

## Regole decise
- **Sblocco**: card sotto Santa Chat e Mini giochi; si apre quando tutti gli *entrati* hanno fatto sondaggio e messo qualcosa in bacheca; prima lucchetto e chi manca. Scriverlo nella sezione bacheca/sondaggio.
- **Albero uguale per tutti**: 60 palline, 4 luci, 4 tinsel. Cresce in 10 giorni, 2 annaffiate al giorno a persona (ora italiana); una annaffiata vale 1/(persone×20); bonus del podio (3/2/1) valgono metà e solo finché cresce.
- **Quote a testa**: palline `max(2, ceil(60/persone))`, luci e tinsel `max(1, ceil(4/persone))`; si toglie solo il proprio. Contatori piccoli a sinistra.
- **Scatolone «addobbi natale»**: uno a testa, a crescita finita, spazio sempre riservato; si tocca per alzarlo, scotch da tagliare col dito la prima volta; tre scomparti (Palline anche speciali, Luci, Tinsel), cose appoggiate, sovrapposte se tante, niente scorrimento; quattro ali piccole aperte fuori. Kit iniziale: 2 palline, 1 luce, 1 tinsel (rosso/verde alternati). Si trascina sui posti (si illumina quello dove cade); ogni cosa si appende una volta sola.
- **Luci/tinsel**: otto fili alternati con versi alternati. «Modifica» (pennarello) = contorno nero sottile sulle mie; notte = tasto tondo; avvisi = pillola crema della bacheca.
- **Lettere**: incastrate tra i rami con toppa del nome; si scrivono da una busta che sbuca a destra («Una lettera sull'albero», 150 caratteri, destinatari sotto il campo, firma = tasto, senza firma anonima); una per persona; il destinatario la tiene o la lascia. **Le lettere tenute vanno sul piano della cassettiera in bacheca**, accumulate, tocco = scelgo quale leggere (ridurre l'area del kit da ricamo).
- **Regali** sotto l'albero con toppa col nome; apribili solo dal destinatario. Si regalano solo i **doppioni** (palline/luci/tinsel; non i doni del personaggio né il cappello easter egg), anche solo a chi non è mai salito sul podio. «Fai un regalo»: schizzo di Marzia (scheda fissa con cosa regali, avatar, pacco con toppa, firma; schede Carta/Texture/Fiocco/Toppa in stile guardaroba; Ricama con gomma/indietro/conferma; «Impacchetta» fisso).
- **Doni**: il 1° di un gioco 2 palline (stesso colore/forma diversa o viceversa), 2° e 3° una; speciali (olografica, illuminata) solo al 1°; luci/tinsel verdi/rossi anche a 2°/3°, oro/argento/bianca solo ai primi. **Si ricevono sempre**, anche con albero bloccato (il pop-up invita ad appenderli). Le 90 palline standard si danno anche esplorando il sito (proposta da confermare: una a sorpresa per ogni dono del sito e qualche gesto semplice).
- **Stella luminosa**: al peggiore dei giochi tra chi li ha giocati tutti (somma posizioni più alta); scena con gli altri che guardano, rotazione bloccata, giro finale, «Rivedi il finale», foto condivisibile. Lasciare spazio in cima.
- **Diretta**: Presence solo per «chi sta guardando l'albero» (toppa in alto, tasto «Saluta»); la rotazione non si trasmette.
- 25 giochi previsti (altro ramo). **Carte collezionabili** (48, pacchetti da strappare stile Pokémon, doppioni regalabili): da progettare dopo l'albero.

## Da fare
1. **Database** (tabelle nuove, RLS, funzioni `security definer`: annaffiare, appendere/togliere con quote, lettere con mittente in tabella privata come la Santa Chat e censura nomi, regali, sblocco, crescita; collaudo SQL; migrazione applicata solo con Marzia al computer; skill `supabase-postgres-best-practices`).
2. Pagina `/gruppo/[id]/albero`, card nel gruppo, pop-up doni, lettere in bacheca, voce in sala prove.
3. Doni dai giochi e doppioni; stella e scena finale; carte.
4. Collaudo, `STATO.md`, `CLAUDE.md`, voce in `lib/novita-sito.ts` (testo da far confermare a Marzia).

## Note tecniche
- Dev: `NODE_USE_ENV_PROXY=1 npx next dev -p 3100`; Playwright da `.cjs` (iPhone 13). `npx tsc --noEmit` mostra 3 errori vecchi (`LayoutProps`/`PageProps`).
