# Stato dei lavori – Secret Santa

Aggiornato al 13 novembre 2026. Da leggere insieme a `CLAUDE.md` (brief e regole) prima di riprendere.


## ➡ PROSSIMO BLOCCO: SANTA CHAT (chat anonima col proprio Babbo Natale) — CLAUDE.md, Fase 2, punto 9
Stato al 13/11: **tutta la Fase 1 è fatta e collaudata** (gruppi, inviti, esclusioni, estrazione, busta 3D con slot machine, bacheca, personaggio e premi, sondaggio totem, suoni, sala prove `/prove`). Mancano: **Santa Chat**, toppe dei 5 totem (Marzia deve mandare i simboli/immagini del gruppo), feed del gruppo, rivelazione finale, **pubblicazione** (unire il ramo in `main` → Production su Vercel).
Decisioni già prese da Marzia sulla Santa Chat:
- Si chiama **Santa Chat**. Chi regala scrive alla persona pescata **senza rivelarsi**; il destinatario può rispondere (a chi scrive, senza sapere chi è).
- RLS: ogni conversazione leggibile solo dai due partecipanti; **al destinatario non si espone MAI l'identità/id di chi scrive**. Realtime di Supabase.
- Il **Taglio Super** (premio, id `super`) si sblocca **chattando col proprio Babbo Natale**: serve un segno "ha scritto almeno un messaggio" in `private.unlocked_accessories` (oggi la riga `null::text -- 'super'` è il segnaposto). I capelli olografici e gli occhiali veloci olografici richiedono tutti e 5 i premi, quindi anche questo.
- Aggiungere la chat anche alla **sala prove** (`/prove`, riquadro "In arrivo": Santa Chat) in modo che si possa provare senza creare gruppi.
- Regole di interfaccia sempre valide (vedi CLAUDE.md): mobile first, tasto finale chiaro, contrasto, animazioni fluide con curve di Bézier, un solo tasto audio fisso, suoni da `lib/suoni.ts`. Prima di scrivere codice: **breve piano e aspettare l'ok di Marzia**.
Note tecniche utili: test automatici in `scratchpad/e2e/` (sondaggio.js, slot.js…) usano gruppi "Test E2E Natale" e vanno ripuliti dopo (cancellare SOLO quei gruppi/utenti; chiedere prima di toccare altro). Per le prove locali: `NODE_USE_ENV_PROXY=1 npx next start -p <porta>` dopo `npx next build`. Le modifiche al database passano da `apply_migration` (Supabase chiede conferma: va approvata). Marzia vuole risparmiare token: sessioni nuove per blocco, richieste raggruppate, poche prove visive.

## Test automatici (aggiunti il 29/11, regola in CLAUDE.md)
Prima di questa data **non c'erano test nel progetto** (solo script usa-e-getta fuori dal repo). Ora:
- **Unitari** (`tests/unit/`, 32 test): `lib/accesso.ts`, `lib/date.ts`, `lib/totem.ts`. Non coperti: `lib/suoni.ts`, `lib/olografie.ts`, `lib/supabase/*`.
- **Database** (`tests/db/`, 118 test, Postgres locale usa-e-getta, nessun Docker: `tests/db/avvia-db.sh` crea Supabase finto + applica tutte le migrazioni). Coperti: gruppi/invito/libera nome, estrazione (catena, coppia, anno scorso, errori), segretezza abbinamenti ed esclusioni (RLS), sondaggio totem (`save_quiz`, `get_quiz`, `submit_quiz`, `rifiuta_quiz`, punti mai visibili), reimposta password (usa-e-getta, 24 ore, solo organizzatore), bacheca (RLS), avatar e premi (`save_avatar`, `unlocked_accessories`), archivio foto (storage), `prova_estrazione`.
  - Nota: il taglio Super e i capelli olografici sono "irraggiungibili" finché non esiste la Santa Chat; un test lo documenta e va aggiornato insieme alla chat.
  - Non coperti: `get_lobby`, policy di aggiornamento di `groups`/`group_members` oltre i casi base.
- **E2E** (`tests/e2e/`, 2 telefoni): home, manifest, 404, sala prove, sondaggio totem (risposte scelte per testo → totem atteso), estrazione di prova con risposta finta, caricamento senza errori di tutte le pagine senza accesso. **Non ancora coperti**: flussi con accesso (crea gruppo, invito, busta, bacheca, profilo, organizza): servono risposte simulate di Supabase Auth o un backend di prova.
- Comandi: `npm test`, `npm run test:tutto`. Hook in `.githooks/` (attivati da `npm install`, servono solo dove si fa `git commit` in locale), CI in `.github/workflows/test.yml`.
- CI (`.github/workflows/test.yml`): su ogni PR e push su `main`, su **Linux (ubuntu) e Mac (macos)**, lancia gli hook pre-commit e pre-push (= lint, tipi, unitari, database, e2e). Controllo finale `test` da richiedere nella protezione di `main`. Lo script del database (`tests/db/avvia-db.sh`) trova Postgres su Linux e su Mac (Homebrew). **Il ramo Mac non è stato provato in locale**: si vedrà alla prima esecuzione su GitHub.
- 30/11: i partecipanti non possono più leggere `quiz_questions.parametro` (migrazione `20261130090000_nascondi_parametro.sql` + funzione `get_quiz_editor` per l'organizzatore). **Migrazione da applicare al database vero insieme al deploy del codice** (la pagina del sondaggio dell'organizzatore ora usa `get_quiz_editor`).
- Da fare: su GitHub proteggere `main` con "Require status checks: test".

## Dove siamo
| Blocco | Stato |
|---|---|
| 0 · Preparazione (brief, reference, skill, Supabase, Vercel, scheletro) | ✅ fatto |
| 1 · Base grafica (sistema fisso: feltro, tre tasti, testi, raggi) – pagina di prova `/stile` | ✅ fatto |
| Database Fase 1 (tabelle, RLS, funzioni, archivio foto) | ✅ fatto e collaudato |
| 2 · Crea gruppo, invito, pagina gruppo, area organizzatore | ✅ fatto e collaudato |
| Promemoria "Il tuo regalo è per…" nella pagina del gruppo dopo aver aperto la busta (`group_members.envelope_opened_at`) | ✅ fatto e collaudato |
| Reimposta password: link usa-e-getta 24 ore creato dall'organizzatore (⋯ accanto al nome), l'amico sceglie la nuova password (`/reimposta/[codice]`). Fatto con funzioni del database (`create_password_reset`, `use_password_reset`), senza chiave segreta | ✅ fatto e collaudato |
| Bacheca: tela aida, cassetto con 21 toppe SVG (simboli, parole, palette/texture), gesti (1 dito sposta, 2 dita ingrandiscono/ruotano), porta sopra/togli, foto (ridotte a 1200px, archivio privato) e immagini da link, ricamo a punto croce 60×80 con 5 fili, gomma e annulla, salvataggio automatico — `components/bacheca.tsx`, `components/toppe.tsx` | ✅ fatto e collaudato |
| Sondaggio totem (sostituisce il quiz "Questo o quello") | ✅ fatto (vedi note 11/11) |
| Lista dei desideri | ❌ tolta (decisione di Marzia) |
| Rivelazione: busta 3D con three.js, biglietto olografico, neve | ✅ fatta (vedi note sotto) |
| Suoni (tocchi, sottofondo, oggetti) + tasto per togliere l'audio | ✅ generati dal codice (lib/suoni.ts, Web Audio, nessun file): tump di feltro su ogni .cliccabile, pallina, toppa, punto croce, leva, tic del rullo, campanello, scricchiolii e vetro rotto, tonfo nella neve, puff, grattata, carta, fanfara; carillon originale in sottofondo dopo il primo tocco; TastoAudio nella pagina del gruppo e nella scena della busta (muto ricordato nel telefono) |
| Pubblicazione: unire il ramo in `main` → sito ufficiale su Vercel (Production) | ⏳ a fine Fase 1 |
| Avatar a mezzobusto (sostituisce le emoji ovunque) + pagina `/profilo` + personaggio anche in "Crea un gruppo" (riquadro "Tu") | ✅ fatto: 12 tagli, barba/baffi, occhiali, pelle, colore capelli, maglione. Premi: accessori (sciarpa, gomitolo, fiocco, stellina), taglio **Super** (10 cose sulla bacheca), capelli **olografici** (tutti e 4 gli accessori), cappello col quiz. Il database rifiuta i premi non sbloccati. Niente login separato (deciso da Marzia: resta tutto com'era). |
| Apertura busta "a slot machine" + busta 3D | ✅ fatta (da provare sul telefono): slot "Babbo-matic" con leva vera da trascinare, lampadine, giro di 7,5 s, si ferma su un PACCHETTO "?" (scelta A di Marzia: nome e faccia solo nella busta); scena a tutto schermo con busta 3D (three.js, caricato solo qui) che arriva girando, neve, scintille; "Apri la busta" chiede il permesso movimento su iPhone, lembo che si apre con fodera a righe; biglietto che si gira e si inclina con riflesso olografico; versione 2D con "riduci movimento" o senza WebGL. |
| Fase 2: chat anonima, feed del gruppo, rivelazione finale | ⏳ dopo |

## Decisioni prese (oltre a quelle in CLAUDE.md)
- **Accesso con password di almeno 8 caratteri** (non più PIN). Email finta generata dal sito, nessuna email inviata.
- **Estrazione a catena**: un unico giro, nessuno pesca se stesso né chi gli fa il regalo.
- **Esclusioni con motivo**: 💞 coppia (vale nei due versi) · 🎁 anno scorso (vale solo nel verso A → B).
- **Partecipanti**: l'organizzatore scrive i nomi veri; ognuno tocca il proprio nome dall'invito.
- **Logo**: S color crema in Basteleur su verde abete con cucitura vermiglio (favicon, icona app, manifest PWA).
- Indirizzo e chiave **pubblica** di Supabase sono nel codice (`lib/supabase/config.ts`), perché Vercel rifiutava di salvarle come pubbliche. La chiave **segreta** sta solo su Vercel (`SUPABASE_SECRET_KEY`, tipo segreto, senza `NEXT_PUBLIC_`).

## Bozze del quiz (proposte di Claude, Marzia manderà le sue)
Meccanica "voto anonimo": dopo il tocco compare "✓ Voto registrato in forma anonima" e un secondo dopo una toppa "(scherzo, lo vedono tutti)".
- Sondaggio anonimo: quanto sei tu il problema nel gruppo? — Per niente · Un pochino · Io sono il gruppo · Il problema sono gli altri
- Il tuo animale guida per dicembre — Piccione con un sogno · Capra che urla · Gatto che butta giù i bicchieri · Procione in crisi esistenziale
- Il tuo umore, ma è un colore (più scelte → palette) — Verde ansia · Rosso "ho detto una cosa a caso a cena" · Beige ce la faccio · Blu domenica sera · Rosa dramma · Oro "mi merito tutto"
- Ultimamente sei in fissa con… (più scelte) — Una serie già vista 4 volte · Una ricetta vista alle 2 di notte · Le piante (ne ho uccise 3) · Allenarmi (ho comprato le scarpe) · Niente, sono un sasso
- Il regalo che ti farebbe fingere un malore — Tazza "non parlarmi prima del caffè" · Calzini con la mia faccia · Candela "inverno generico" · Libro su come svegliarsi alle 5
- Sondaggio anonimo: ricevi un regalo brutto, cosa fai? — Piango di gioia (finto) · Lo riciclo entro 24 ore · Lo metto in vendita in diretta · Lo apprezzo, sono una brava persona
- Descriviti con un suono — Bollitore che fischia · Notifica alle 3 di notte · Porta che cigola in un horror · Applauso lento

Verdetti ("totem", titolo surreale + consiglio vero): Piccione con un mutuo · Panettone in fase di scoperta di sé · Renna in smart working · Lucina dell'albero che lampeggia a caso · Calzino spaiato con un piano · Elfo sindacalista · Pigna con troppa autostima.

## Note tecniche per chi riprende
- **Progetto Supabase**: `gesihnbtflnpjxwmpxkd` (Irlanda, piano gratuito). Migrazioni in `supabase/migrations/`.
- **Vercel**: team "Secret Santa", progetto `secret-santa`. Le anteprime si costruiscono dal ramo `claude/confident-sagan-im9axa`; `main` è ancora vuoto (per questo i deploy di `main` danno "No Next.js version detected"). Il collegamento MCP a Vercel a volte non vede il progetto: in quel caso Marzia guarda la scheda Deployments.
- **Collaudo locale nel computer in cloud**: il server Next.js deve passare dal proxy di rete → avviarlo con `NODE_USE_ENV_PROXY=1 npx next start`. Il test automatico (Playwright, 4 telefoni simulati) crea il gruppo "Test E2E Natale".
- **Pulizia dei dati di prova**: cancellare **solo** i dati creati dai test (es. il gruppo "Test E2E Natale" e gli accessi che fanno parte solo di quel gruppo). Mai cancellare per tipo di email: anche gli accessi veri usano `@users.secretsanta.local`. Chiedere sempre prima.
- **Gruppo di prova di Marzia "Cja"**: creato quando l'accesso era ancora con il PIN → quell'accesso non funziona più da un altro telefono con il nuovo sistema a password; conviene ricrearlo.
- Figma: file "Secret Santa – look and feel" (team personale) con le immagini generate per le prove di atmosfera.

- 10/11: su richiesta di Marzia cancellati tutti i suoi gruppi di prova (Cja, Ciao, df) e i loro accessi. Resta solo una vecchia foto di prova nello Storage `moodboard` (si toglie dalla dashboard).
- Galleria di tutti i personaggi in `/stile` (in cima) per controllare i disegni.

- Premi del personaggio (nomi decisi da Marzia; gli id nel database restano sciarpa/gomitolo/fiocco/stellina): "Lupetto grigio da portare indietro" (id sciarpa, cartellino del reso che dondola), "Spilla gomitolo", "È un bracciale o una collana?" (id fiocco, perline al collo), "Così ti ricordi i compleanni" (id stellina, calendario dietro il personaggio). Un solo premio alla volta (solo lato pagina: Marzia ha rifiutato il controllo nel database). Taglio Super = punte a ventaglio con ciocche sulla fronte, disegnato da noi ispirandosi alla reference di Marzia (non ricalcato). Capelli olografici animati (hue-rotate, fermi con riduci movimento).
- 10/11 (giro di feedback di Marzia):
  - Spilla gomitolo TOLTA. Il database calcola ancora "gomitolo" (primo ricamo): serve solo come condizione per i capelli olografici (lupetto + ricamo + collana + calendario).
  - Collana tutta bianca. Lupetto, collana e calendario si escludono a vicenda; il resto (capelli premio, futuro cappello) si somma.
  - Premi (taglio Super, colore olografico, accessori) compaiono nel profilo SOLO quando sbloccati: niente anteprime grigie né "come sbloccarlo".
  - Profilo: niente salvataggio automatico, tasto "Salva" (o "Salva e vai al gruppo") fisso in basso; la freccia indietro esce senza salvare.
  - Organizza: tasto secondario "Vai alla pagina del gruppo" in fondo.
  - Bacheca: 8 fili (via il crema, aggiunti rosa, bordeaux, marrone, nero); le palette a pallini sono state sostituite da texture (pois, bastoncino di zucchero, vichy); la scheda si chiama "Texture".
  - DA FARE: Marzia manderà immagini/descrizioni per sostituire i SIMBOLI delle toppe con soggetti del suo gruppo di amici (stesso stile).
  - "Scegli una foto" non chiede il permesso della galleria: è normale, iPhone e Android aprono il selettore e danno al sito solo la foto scelta.
- Regola nuova (CLAUDE.md): ogni schermata che crea/modifica ha un tasto finale chiaro + indicazione "Salvo…/Tutto salvato". Bacheca: "Ho finito" (aspetta i salvataggi e torna al gruppo). Organizza: "Salvato ✓" sotto data/budget.
- Home: niente personaggio cliccabile (il personaggio si crea in "Crea un gruppo" o entrando dall'invito; poi si cambia dalla pagina del gruppo).
- Leva della slot in 3D vero (components/leva-3d.tsx: pomello laccato, asta cromata con riflessi, attacco dorato; si tira ruotando verso chi guarda, torna su a molla; senza WebGL resta la leva semplice). Luce della busta: si spegne prima che la scena sparisca (prima veniva tagliata).
- Busta: il biglietto ESCE dalla busta in 3D (retro a righe con "?"), la busta scende via, il biglietto viene avanti e si gira mostrando nome e personaggio, poi diventa il biglietto olografico a tutto schermo con "Guarda la bacheca" e il tasto tondo per tornare al gruppo. Leva: oro come le lampadine, attacco di feltro verde sul fianco, disegnata sopra la macchinetta (il pomello non viene più coperto). NOTA: un gruppo "Test E2E Natale" di prova è rimasto nel database (Marzia ha bloccato la pulizia: chiedere prima di cancellarlo).
- Busta come storia (scena-busta.tsx): la slot si ferma sul SIGILLO di ceralacca; la busta cade dal cielo e si pianta nella neve (inquadratura che scende); 3 tocchi = sobbalzo, sobbalzo più forte, volo davanti; il sigillo si GRATTA via sfregando (briciole); il lembo si apre trascinando in su e si curva come carta (se lasciato a metà torna giù); poi il biglietto esce, si gira e mostra il nome. Paesaggio illustrato (stile cartone a 3 toni): neve bianca-fredda, cumuli tondi, abeti verdi con punta innevata, busta crema. Senza 3D o con "riduci movimento": busta 2D con tasto "Apri la busta". NOTA: ci sono gruppi "Test E2E Natale" rimasti nel database (pulizia bloccata da Marzia).
- Neve della scena: azzurro ghiaccio (#a8cbe2, cumuli #c9e0ef) per staccarsi dalla busta crema; nebbia più lontana.
- Luci della scena (interruttori EFFETTI in cima a scena-busta.tsx): ombre morbide + alone sotto la busta, bagliore (si spegne da solo se il telefono va sotto 35 fps), controluce fredda, notte (luce calda + angoli scuri), brillii sulla neve, vivido (contrasto 1.18, saturazione 1.25). Cielo disegnato dentro la scena.
- Busta: niente più fodera a righe; l'apertura a V del corpo è trasparente e da lì si vede l'interno (crema scuro) e il biglietto infilato dentro già mentre si apre il lembo. Bagliore SPENTO (sul telefono vero sbiancava la neve).
- Apertura busta come scena unica (10/11):
  - la scena 3D sta DIETRO la pagina (fixed -z-10, cielo disegnato uguale allo sfondo del sito) e parte già mentre la slot gira (neve che cade dietro);
  - la slot si ferma sul sigillo, il VETRO della finestrella si crepa e va in frantumi (schegge), il sigillo si rimpicciolisce a 70px, il telaio di feltro si apre in due metà vuote che cadono, la leva cade, il riquadro "Chi ti è uscito?" cade giù; resta il verde con la busta 3D intatta (parte esattamente dal posto del sigillo) che cade nella neve con la telecamera che la segue;
  - il lembo si ripiega dietro mentre esce il biglietto (niente riga beige);
  - il biglietto 3D vola esattamente al posto della card finale (stesso disegno 4:5, misure in frazioni della larghezza: disegnaFronte in scena-busta.tsx = BigliettoOlografico); cambio invisibile, la neve resta dietro;
  - card olografica stile Pokémon: bande arcobaleno + brillantini + riflesso SOTTO scritte e personaggio; si accende 0,3 s dopo il cambio.
- Pulizia: cancellati i gruppi "Test E2E Natale". I gruppi A, D, F, H, J sono di Marzia (non toccati).
- Tremore prima della rottura: 2 s di vibrazione che cresce, a metà si crepa il vetro, poi si rompe. Cancellati anche i gruppi di Marzia (A, D, F, H, J); rimasto solo un gruppo "A" creato alle 17:00 (forse nuovo, chiedere).
- Busta, giro del 10/11 sera:
  - la scena 3D si prepara all'apertura della pagina ("Preparo la tua busta…"), poi la pagina compare con la neve già in corso; la scena è TRASPARENTE (lo sfondo è sempre quello della pagina, niente stacco di colore); risoluzione 3D max 1.5x;
  - la busta 3D vera sta dietro la finestrella fin dall'inizio (larga quanto la finestrella; il riquadro e il telaio hanno un buco); quando la slot si rompe la busta si avvicina (si ingrandisce) e poi cade;
  - rottura: tremore 2 s, ragnatela di crepe sul vetro, schegge = celle della ragnatela che cadono; il telaio di feltro cade tutto insieme come stoffa; l'insegna "Babbo-matic" si stacca da un chiodo, dondola e cade; il riquadro "Chi ti è uscito?" cade DIETRO la busta (zIndex -20 sulla pagina; il 3D NON cambia livello, altrimenti la tela sparisce);
  - BUG risolto: i pezzi che uscivano dallo schermo allargavano la pagina e il telefono rimpiccioliva tutto (la busta spariva): ora tagliati (overflow hidden + body/html overflow clip durante la scena);
  - lembo attaccato alla busta (niente fessura), passa dietro al biglietto quando esce;
  - olografia più tenue, senza puntini.
- Audio (10/11 sera): tasto più presente sulle medie; carillon con sonagli e campane dal 3° giro; brano "attesa" (accordi lenti + arpeggio che sale, originale) dalla rottura della slot fino al nome, poi torna il carillon; la musica si ferma uscendo dal sito (visibilitychange/pagehide) e riprende al ritorno; UN SOLO tasto audio (musica+suoni) fisso in alto a destra in ogni schermata (components/audio.tsx nel layout, !fixed perché body > * è relative).
- Biglietto: arriva col dorso ("?") e ondeggia; "Tocca il biglietto per girarlo" → si gira e diventa la card (bug risolto: il posto della card aveva altezza 0 e il biglietto 3D si rimpiccioliva). Olografie natalizie di prova in lib/olografie.ts (rosso e oro / bosco e oro / festa / ghiaccio e argento), visibili in cima a /stile; scelta provvisoria: "festa". Titolo della scena allineato ai tasti tondi.
- Olografia scelta da Marzia: "ghiaccio e argento" con più contrasto (azzurro deciso + argento + filo di lilla), brina di cristalli ramificati che brillano con l'inclinazione, bordi gelati, lama di luce argentata (lib/olografie.ts).
- Pagina di prova /prova-busta: tutta l'apertura con 5 amici inventati, senza accesso e senza database, tasto "Ricomincia la prova" (prop `prova` di AperturaBusta). Test estrazione fatto nel database dentro una transazione annullata (nessun dato lasciato): 300 estrazioni con coppia P1-P2 e anno scorso P3→P4 → 0 errori (nessuno pesca se stesso, nessuno scambio a due, catena unica, esclusioni rispettate, P4→P3 permesso 67 volte), caso impossibile segnalato col messaggio giusto.
- SALA PROVE /prove (non collegata dal sito, senza accesso, non salva niente): busta (/prova-busta), estrazione (/prove/estrazione, usa public.prova_estrazione = stessa regola di run_draw su persone numerate, non salva), bacheca (/prove/bacheca, prop `prova` di Bacheca: niente database, foto solo nel telefono), personaggio (/prove/personaggio, tutti i premi sbloccati), galleria /stile. Ogni nuova funzione (quiz, chat, rivelazione) va aggiunta anche qui.
- SONDAGGIO TOTEM (11/11), CLAUDE.md 9ter:
  - DB (migrazione sondaggio_totem): quiz_questions, quiz_answers (punti visibili SOLO all'organizzatore via RLS), quiz_totems, quiz_results (il gruppo vede solo profilo, non i punteggi); funzioni save_quiz (organizzatore; dopo la prima risposta aggiorna solo i totem), get_quiz (domande + risposte mescolate SENZA punti), submit_quiz (calcolo lato server, una volta sola), rifiuta_quiz ("Adesso no", group_members.quiz_rifiutato_at); groups.quiz_salvato_at; get_lobby restituisce niente finché il sondaggio non è salvato (link d'invito non valido).
  - Flusso: /nuovo → /gruppo/[id]/sondaggio?nuovo=1 (editor già compilato coi predefiniti, consigli con esempio lavastoviglie, IMPEGNO/ESIGENZA, slot molto+/poco+/poco−/molto−, 2-5 per parametro, 5 totem con nome/descrizione e "Usa la predefinita") → "Salva il sondaggio" → Organizza col link (+ "Rivedi il sondaggio").
  - Chi risponde: la prima volta che apre la SUA bacheca parte il sondaggio (Iniziamo / Adesso no); senza sondaggio la bacheca è chiusa (si può fare quando vuole); gli altri vedono "X si è rifiutat* di fare il sondaggio. Legittimo, non vuole essere profilat*" oppure "non ha ancora iniziato la sua bacheca". Una domanda per schermata, barra, risposte mescolate; rivelazione: francobollo che cade + nome + descrizione + fanfara.
  - Totem: 5 francobolli SVG (components/totem.tsx: elfo col pacco, giudice con toga e parrucca, caffè+panino+orologio 19:40, lista lunghissima+cuoricino verde, pentola di spaghetti scotti); badge accanto al personaggio (ToppaAvatar prop totem) nella pagina del gruppo; totem appuntato in cima alla bacheca.
  - PREMI (gerarchia di Marzia): Così ti ricordi i compleanni (stellina) = sondaggio completato · Lupetto grigio (sciarpa) = ≥10 cose sulla bacheca tra cui foto/immagine, ricamo, simbolo, parola, texture · È un bracciale o una collana? (fiocco) = busta aperta · Taglio Super = chattare col Babbo Natale (chat Fase 2: per ora impossibile) · Capelli olografici = tutti e 4.
  - DA FARE dopo: toppe personalizzate per i 5 totem (simboli e parole; ognuno vede SOLO quelle del suo totem, quelle degli altri si scoprono nelle loro bacheche).
  - Sala prove: /prove/sondaggio (domande predefinite, calcolo nel browser, non salva).
  - Test e2e: scratchpad/e2e/sondaggio.js (tutto il flusso); slot.js/tasto.js/avatar3.js aggiornati col passaggio del sondaggio.
- 11/11 pomeriggio:
  - tasti: il "tump" suona al click vero (evento click), non al passaggio del dito;
  - totem IMPEGNO_ALTO_ESIGENTE rinominato "L'avvocato" (predefinito + gruppi esistenti); l'organizzatore può mettere una FOTO al posto del disegno (quiz_totems.immagine: JPEG data-URL ritagliato 336×416 = proporzioni del francobollo, ≤200 KB; "Usa una tua foto" / "Torna al disegno");
  - biglietto: si gira solo con un tocco vero (giù e su sul biglietto, senza trascinare), poi trema per 0,9 s sempre di più e BAM si gira (0,38 s, pop di grandezza, scintille);
  - suono della toppa: fruscio di stoffa + colpetto sordo + "crrk" di adesivo;
  - bacheca: il tasto coi due quadrati ora è "Duplica" (copia accanto all'originale); ciò che tocchi passa davanti da solo; la foto si cancella dall'archivio solo se nessun duplicato la usa;
  - POP-UP PREMI (components/avviso-premi.tsx nel layout): quando si sblocca un premio compare "Hai vinto un premio!" con il personaggio che lo indossa, "Vai al guardaroba" (→ /profilo) e "Chiudi"; controlla a ogni cambio pagina, ogni 20 s e subito dopo bacheca/ricamo/sondaggio; mai durante la busta (si vede tornando al gruppo) né nella sala prove; premi già visti ricordati nel telefono (localStorage premi-visti:<uid>);
  - avatar: con barba corta o folta il sorriso non si vede.
- 11/11 sera:
  - BUG toppe che si "fondevano": il gesto (ricordo del punto di partenza) era condiviso fra tutte le toppe; un secondo dito o un tocco rimasto appeso su un'altra toppa la faceva saltare sopra la prima. Ora un gesto alla volta, legato a UNA toppa (+ onLostPointerCapture). Limite: max 5 copie per toppa (contatore n/5 nel cassetto, anche per Duplica).
  - "La tela è vuota" non compare più se c'è un ricamo con almeno un punto (lo stato del ricamo si aggiorna a ogni punto, anche nella sala prove).
  - PREMI (migrazione premi_occhiali): calendario (stellina) = sondaggio · collana (fiocco) = ≥10 cose con foto, ricamo, simbolo, parola, texture · lupetto (sciarpa) = almeno una copia di OGNI toppa del cassetto (22, elenco scritto nella funzione SQL: aggiornarlo se si aggiungono toppe!) + foto + ricamo · OCCHIALI VELOCI (occhiali) = busta aperta · Taglio Super = chat · capelli olografici + OCCHIALI VELOCI OLOGRAFICI (occhiali_olo) = tutti e 5 i premi sopra. Occhiali veloci: montatura argentata avvolgente, lenti nere / a specchio azzurre; si escludono a vicenda e sostituiscono gli occhiali normali quando indossati.
  - Consiglio a Marzia sui token: sessioni nuove per ogni blocco (STATO.md permette di ripartire), più richieste in un messaggio, meno prove visive.
