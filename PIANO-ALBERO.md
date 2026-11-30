# Piano – L'albero del gruppo (BOZZA, ramo `claude/inspiring-noether-oy4x3b`, non in `main`)

Richiesta di Marzia del 30/11/2026. **Stato: bozza grafica fatta (`/prove/albero`, solo disegni SVG), in attesa dell'ok di Marzia prima del 3D e del database.**
Regole di CLAUDE.md valide (mobile first, feltro, tre tasti, contrasto, suoni, ecc.). `three` si carica solo nella pagina dell'albero (e della busta), con versione 2D per "riduci movimento"/senza WebGL.

## Decisioni di Marzia (30/11)
- **Sblocco**: card sotto Santa Chat e Mini giochi. Si apre quando tutti **gli entrati** hanno fatto sondaggio e messo qualcosa in bacheca (un nome scritto ma mai entrato non conta, altrimenti l'albero resterebbe bloccato per sempre). Finché non succede: spenta col lucchetto + chi manca. Senza sondaggio e bacheca di tutti non ci sono i doni dell'albero (annaffiate bonus, palline, luci, tinsel); i doni del personaggio restano. Va scritto nella sezione bacheca/sondaggio.
- **Crescita**: 2 annaffiate a testa al giorno (ora italiana), **stessi 10 giorni per tutti**; la dimensione finale dipende dalle annaffiate ricevute (**10 annaffiate = 1 posto pallina**, le bonus valgono la metà), quindi dai partecipanti davvero attivi (es. 3 attivi su 20 = albero minuscolo con 6 posti). Le bonus (1°/2°/3° di un gioco = 3/2/1) contano solo finché l'albero non ha finito di crescere.
- **Taglie** (bozza): minuscolo 6 palline/2 luci/2 tinsel · piccolo 10 · medio 20 · grande 40 palline con 4 luci e 4 tinsel.
- **Per persona**: max 2 palline (forme e colori diversi), 1 luce, 1 tinsel; si tolgono solo le proprie. Se i posti sono finiti si chiede con una lettera o a voce. Contatori tipo «27/40 palline · 1/4 luci · 1/4 tinsel». Interruttore luce spenta (solo le luci accese).
- **Scatolone «per natale»**: uno a testa, a crescita finita; la prima volta si taglia lo scotch col dito, animazione di apertura, scomparti. Dentro all'inizio 2 palline, 1 luce, 1 tinsel (rosso/verde alternati per persona); il resto arriva dai giochi. Si trascina sui posti prestabiliti dell'albero. Scuotendo il telefono le palline oscillano.
- **Doni dei giochi (podio)**: oltre al dono del personaggio solo al 1°. Palline a 1°, 2°, 3° (varie, non per forza uguali); **palline speciali (olografica, illuminata) solo al 1°**; luci e tinsel verdi/rossi anche a 2° e 3°, **oro/argento (e bianco) solo ai primi**. Le annaffiate (3/2/1) sono l'unico "extra" oltre al dono. I doppioni di palline/luci/tinsel si possono regalare solo a chi non è mai salito sul podio. Giochi previsti alla fine: 25.
- **Stella luminosa**: al peggiore di tutti i giochi (tra chi li ha giocati tutti), «non è un dono di consolazione…». Scena con gli altri che guardano, rotazione bloccata, particelle, poi giro finale dell'albero; foto condivisibile come la bacheca.
- **Lettere**: una per persona, a una persona scelta; busta con etichetta del destinatario, solo lui la apre; anonima salvo firma; il destinatario la tiene nel profilo o la lascia; se la tiene chi l'ha scritta può scriverne un'altra.
- **Regali sotto l'albero**: carte di Natale collezionabili (48, rarità e olografiche), in pacchetti da strappare in alto (come Pokémon), una carta alla volta con tocco per la successiva, trascinando si inclina/ruota e si sbircia in fondo per la rara/olo. Si regalano i doppioni (anche palline/luci/tinsel doppie). Da progettare dopo l'albero.
- **Diretta**: personaggi connessi in cerchio attorno al vaso (Presence solo "chi c'è", messaggi piccoli per annaffiate e addobbi, la rotazione non si trasmette mai).

## Da decidere
- Con 25 giochi il calendario "un gioco al giorno" va ripensato (oggi 5, blocco E = 10).
- Quando e come arrivano le carte.
- Finestra di crescita se lo sblocco avviene tardi (es. a meno di 10 giorni dallo scambio).

## Ordine dei lavori
1. ✅ Bozza grafica (`/prove/albero`, `components/albero/disegni.tsx`).
2. Albero 3D in sala prove (rotazione, scuotimento, luci, tinsel, 2D di riserva).
3. Pagina vera + database (migrazione solo con tabelle nuove, applicata con Marzia al computer): sblocco, annaffiate, crescita, presenze.
4. Scatolone e trascinamento. 5. Lettere. 6. Doni dei giochi, doppioni, carte. 7. Stella e finale. 8. Collaudo, STATO.md, Novità del sito (testo da far confermare a Marzia).
