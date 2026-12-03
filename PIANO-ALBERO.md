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

## Palline e doni dai minigiochi (decisioni di Marzia, 4/12) — inventario e percentuali
**Inventario: 70 palline.** Forme: rotonda, goccia, ghiacciolo, pigna (la pigna è sempre tinta unita di base).
- **16 lisce** (tinta unita): vermiglio, verde, oro, crema × 4 forme.
- **50 decorate**, ordine rigoroso [colore base + colore del motivo], 5 coppie: vermiglio+crema, verde+oro, crema+oro, blu+crema, viola+crema. Rotonda e goccia: rete, stelline, squame (3 × 5 = 15 l'una); ghiacciolo e pigna: solo rete e squame (2 × 5 = 10 l'una).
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

| Posizione | 2 palline | doppie tra loro | luce/tinsel verde o rosso (comuni) | luce/tinsel oro o argento (medi) | luce/tinsel blu o viola (rari) |
|---|---|---|---|---|---|
| 4° e oltre | 1 pallina (100%) | – | – | – | – |
| 3° | 80% | 15% | 14% | 4% | 2% |
| 2° | 65% | 5% | 22% | 8% | 5% |
| 1° | 40% (sempre diverse tra loro; doppioni solo rispetto a ciò che hai già) | 0% | – | – | – |
| 1°, se esce una luce o un tinsel (30% luce, 30% tinsel) | – | – | 30% | 45% | 25% |

Chi vince palline non vince luci o tinsel (sono doni diversi). Al 1° posto il 15% delle volte una delle due palline è speciale. Luci: verde, rosso, oro, bianco, blu, viola. Tinsel: rosso, verde, argento, oro, blu, viola (per le luci «argento» = bianco). Sull'albero stanno **6 luci e 6 tinsel**. Quote a testa (`luciPerPersona`, `tinselPerPersona`): fino a 5 persone 2 luci + 2 tinsel; da 6 a 20 persone 2 luci + 1 tinsel; oltre (fino a 50) 1 luce + 1 tinsel (gruppi da 1-2 persone: 6 o 3 a testa).

**Doppioni**: nello scatolone sono un solo gruppo unito con il segno ×N (N qualsiasi: ×2, ×3, ×4…); nel sito vero e nella sala prove ci possono essere tutte e 70 le palline (nessun tetto oltre il catalogo).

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
