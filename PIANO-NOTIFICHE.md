# Piano – Notifiche sul telefono (Web Push)

Richiesta di Marzia del 3/12/2026. Stato: **codice scritto e provato in locale; migrazione NON applicata** (si applica con Marzia al computer, come da regole).

## Cosa arriva (decisioni)
| Tipo | Quando | Testo (esempio) | Chi |
|---|---|---|---|
| Santa Chat | subito, a ogni messaggio (le notifiche dello stesso gruppo si sostituiscono) | «Il tuo Babbo Segreto ti ha scritto» / «Ti ha risposto la persona a cui fai il regalo» | solo l'altra persona della conversazione |
| Novità | quando qualcuno scrive un **post** (non per le voci automatiche) | «Marco ha postato nelle Novità» | tutto il gruppo tranne chi scrive |
| Novità: risposte | quando qualcuno risponde a un post (19/12) | «Tizio ha risposto al tuo post» (all'autore) / «Tizio ha risposto al post di Caio» (agli altri) | tutto il gruppo tranne chi risponde; mai il testo; stesso interruttore delle Novità; migrazione `20261219100000_push_risposte_ai_post.sql` |
| Mini giochi: inizio | il giorno in cui un gioco si apre, dalle 9 alle 18 | «Si è aperto un nuovo gioco: hai 3 tentativi!» | tutti |
| Mini giochi: fine | dalle 18, il giorno del gioco | «Ultime ore: il gioco chiude a mezzanotte e ti restano N tentativi» | solo chi ha ancora tentativi |
| Albero: mattina | dalle 9 alle 18, finché l'albero cresce | «L'albero ha sete: oggi puoi annaffiarlo 2 volte» | chi oggi non ha ancora annaffiato |
| Albero: sera | dalle 18 | «Ultime ore per annaffiare l'albero: ti restano 2 annaffiate» (o «ti resta 1 annaffiata») | chi ha ancora annaffiate libere |

- **Mai il testo dei messaggi o dei post** nella notifica (si legge dalla schermata bloccata e passa dalla censura dei nomi solo nel database). Santa Chat: nessun nome, nessun dettaglio sull'abbinamento.
- **Ore di silenzio (22-8, ora italiana)**: dalle 22 alle 8 non suona niente; quello che arriva di notte aspetta le 8. Motivo: chi dorme col telefono acceso verrebbe svegliato da un post o da «inizia un gioco» (i giochi si aprono a mezzanotte, ma l'avviso parte alle 9). Le notifiche più vecchie di 12 ore di ritardo si scartano.
- Ognuno sceglie cosa ricevere (Santa Chat / Novità / Mini giochi / Albero) da `/gruppo/[id]/notifiche`, tasto «Notifiche» in fondo alla pagina del gruppo.

## Come funziona (tecnica)
1. **Telefono**: `public/sw.js` (service worker, solo notifiche, nessuna cache) + `components/notifiche.tsx`. L'iscrizione si crea **solo dopo un tocco** su «Attiva le notifiche» (obbligo di iOS). `RiregistraPush` (nel layout del gruppo) rinnova in silenzio l'iscrizione per l'accesso di ogni gruppo: un telefono ha UNA iscrizione, ma ogni gruppo è un'identità a sé (portachiavi), quindi la stessa iscrizione si salva per ogni accesso.
2. **Database** (`supabase/migrations/20261204120000_notifiche_push.sql`): `push_subscriptions`, `push_preferenze` (solo via funzioni: le chiavi non escono mai), coda `private.push_coda`, trigger su `santa_messages` e `feed_events` che **accodano** (nessuna rete nel database), `private.push_promemoria()` per i giochi, `push_da_inviare()` / `push_togli_spente()` solo per `service_role`.
3. **Invio**: `app/api/push/route.ts` (Node, `web-push`). La chiama **pg_cron di Supabase ogni minuto** con `pg_net` (`supabase/push-cron.sql`, con `PUSH_SECRET`). Prende le notifiche pronte, le manda, toglie i telefoni spenti (404/410). Consegna **al massimo una volta**; ritardo massimo ~1 minuto.
4. Perché pg_cron e non il cron di Vercel: il cron gratuito di Vercel gira una volta al giorno (e c'è già quello notturno).

## Limiti da sapere
- **iPhone**: funziona solo con il sito aggiunto alla schermata Home (iOS 16.4+). La pagina lo spiega. Android: anche da Chrome.
- Il permesso negato si cambia solo dalle impostazioni del telefono.
- Un'iscrizione può smettere di valere (telefono resettato, app tolta): viene tolta al primo invio fallito.

## Costi
Trascurabili: Apple/Google non fanno pagare; per ~12 persone sono decine di invii al giorno. Il cron ogni minuto fa una chiamata HTTP al minuto (≈1440 richieste/giorno al sito, vuote nella maggior parte dei casi) e un controllo leggero sul database.

## Da fare per pubblicare (con Marzia al computer)
1. Applicare la migrazione `20261204120000_notifiche_push.sql`.
2. Su Vercel (Settings → Environment Variables): `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:…`), `PUSH_SECRET` (lungo e casuale). Chiavi: `npx web-push generate-vapid-keys`.
3. Rideploy, poi eseguire `supabase/push-cron.sql` nel SQL editor (con lo stesso `PUSH_SECRET`).
4. Prova dal telefono: attivare, scrivere un post con un altro account, controllare l'arrivo.
5. Voce in `lib/novita-sito.ts` (testo da far confermare a Marzia).
6. L'albero: i promemoria sono già nella migrazione (`private.push_promemoria_albero`), ma se le tabelle dell'albero non ci sono non fanno niente. Funzioneranno quando si applica la migrazione dell'albero (ramo `claude/inspiring-noether-oy4x3b`).
7. Icona piccola di Android: `public/badge-s.png` (la S del sito, bianca su trasparente).

## Test
- Database (`tests/db/notifiche-push.test.ts`, 31 test): iscrizioni (permessi, limite 5 telefoni, stesso telefono su più accessi), preferenze, Santa Chat (nessun testo/nome, solo l'altra persona), post (non chi scrive, non altri gruppi), ore di silenzio (10:30 / 23:30 / 03:00 / 22:00 / 08:00), promemoria giochi (nessun doppione, orari, chi ha finito i tentativi, gruppo senza giochi, tipo spento), `push_da_inviare` solo per il servizio, una volta sola, troppo vecchie, pulizia a cascata.
- Unitari (`tests/unit/push.test.ts`) e e2e (`tests/e2e/notifiche.spec.ts`: iPhone non sulla Home, nessun supporto, permesso negato/rifiutato, attivazione, interruttori, spegni).
- **Non coperti**: l'invio vero ad Apple/Google (`app/api/push/route.ts`, serve il telefono), il service worker, il cron su Supabase.

## ⚠ Calendario dei giochi (4/12)
Sul database vero `private.push_promemoria()` è la versione di `20261204150000_push_promemoria_calendario.sql` (ramo `claude/inspiring-noether-oy4x3b`): legge il calendario per gruppo (`public.group_games`) e tace con i giochi in manutenzione. La versione in `20261204120000_notifiche_push.sql` (vecchio calendario, giochi 1-5 negli ultimi 5 giorni) è superata: i due rami vanno uniti insieme e in quest'ordine di migrazioni, e i test «promemoria dei giochi» di `tests/db/notifiche-push.test.ts` vanno riscritti sul calendario per gruppo.
