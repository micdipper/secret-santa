import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { dataBreve } from "../../lib/date";
import { entraComeUtente } from "./accesso";
import { chiamateA, simulaSupabase, type Risposta } from "./supabase-finto";
import { telefono } from "./telefono-finto";

// Pagina principale del gruppo (il punto di partenza): è disegnata dal SERVER di Next, quindi i dati arrivano dal finto Supabase locale.
const ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const IO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ALTRO = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"; // chi organizza, quando non sono io
const traGiorni = (n: number) => new Date(Date.now() + n * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Europe/Rome" });
const APERTA = "2026-12-01T10:00:00Z";

type Riga = Record<string, unknown>;
const gruppoBase = (o: Riga = {}): Riga => ({
  id: ID, name: "Amici di prova", budget_eur: 30, exchange_date: null, theme: null, status: "aperto", invite_code: "inv-prova", organizer_id: ALTRO,
  quiz_salvato_at: APERTA, giochi_attivi: false, giorni_proposti: null, estrazione_fatta: false, ...o,
});
// io, Giulia e Marco (entrati) e Sara (non ancora entrata)
const membri = (o: { aperte?: Record<string, boolean>; sara?: boolean } = {}): Riga[] => {
  const apertaDi = (chi: string) => (o.aperte?.[chi] ? APERTA : null);
  return [
    { id: "m-io", group_id: ID, display_name: "Marzia Rossi", user_id: IO, envelope_opened_at: apertaDi("io"), moodboard_items: [{ count: 0 }] },
    { id: "m-giulia", group_id: ID, display_name: "Giulia Bianchi", user_id: "u-giulia", envelope_opened_at: apertaDi("giulia") },
    { id: "m-marco", group_id: ID, display_name: "Marco Verdi", user_id: "u-marco", envelope_opened_at: apertaDi("marco") },
    ...(o.sara === false ? [] : [{ id: "m-sara", group_id: ID, display_name: "Sara Neri", user_id: null, envelope_opened_at: null }]),
  ];
};
const TUTTE_APERTE = { io: true, giulia: true, marco: true };

async function apri(
  page: Page,
  context: BrowserContext,
  o: { gruppo?: Riga; membri?: Riga[]; organizzo?: boolean; abbinamento?: boolean; disponibilita?: Riga[]; quanti?: number; codice?: boolean; fine?: unknown; saltaCodice?: boolean } = {},
) {
  const g = gruppoBase({ ...(o.organizzo ? { organizer_id: IO } : {}), ...o.gruppo });
  await entraComeUtente(page, context, {
    utente: IO,
    gruppo: { id: ID, name: String(g.name), invite_code: "inv-prova", status: String(g.status) },
    mioMembro: "m-io",
    fine: o.fine,
    tabelle: {
      groups: [g],
      group_members: o.membri ?? membri(),
      profiles: [],
      quiz_results: [],
      quiz_totems: [],
      disponibilita: o.disponibilita ?? [],
      assignments: o.abbinamento ? [{ group_id: ID, giver_member_id: "m-io", receiver_member_id: "m-giulia" }] : [],
    },
    rpc: { quanti_hanno_scelto: o.quanti ?? 0 },
  });
  const chiamate = await simulaSupabase(page, { rpc: { ho_codice_recupero: (o.codice ?? true) as Risposta } });
  await page.goto(`/gruppo/${ID}`);
  return chiamate;
}
const tastoNotifiche = (page: Page) => page.getByRole("button", { name: /^(Attiva notifiche|Notifiche attive)$/ });
const collegamento = (page: Page, nome: string | RegExp) => page.getByRole("link", { name: nome });

test.describe("novità e doni dei giochi", () => {
  test("«Crea un nuovo post» sta in alto nelle Novità, prima di «Tutte le novità», e porta alla pagina con il campo già pronto", async ({ page, context }) => {
    await apri(page, context);
    const crea = collegamento(page, "Crea un nuovo post");
    await expect(crea).toBeVisible();
    await expect(crea).toHaveAttribute("href", `/gruppo/${ID}/novita?scrivi=1`);
    const tutte = collegamento(page, /Tutte le novità/);
    await expect(tutte).toBeVisible();
    expect((await crea.boundingBox())!.y).toBeLessThan((await tutte.boundingBox())!.y);
  });
  test("«Come ottenere i doni»: la pagina ha probabilità, luci arcobaleno (7 vittorie) e i 25 doni del personaggio", async ({ page, context }) => {
    await apri(page, context);
    await page.goto(`/gruppo/${ID}/giochi/doni`);
    await expect(page.getByRole("heading", { name: "Come ottenere i doni", level: 1 })).toBeVisible();
    for (const posizione of ["1° posto", "2° posto", "3° posto", "Dal 4° posto in poi"]) await expect(page.getByRole("heading", { name: posizione })).toBeVisible();
    await expect(page.getByText("40%", { exact: true })).toBeVisible();
    await expect(page.getByText(/primi in 7 giochi/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Per il tuo personaggio" })).toBeVisible();
    await expect(page.getByRole("list").last().getByRole("listitem")).toHaveCount(25);
    // il dono non dice da quale gioco arriva
    await expect(page.getByText(/Gioco \d/)).toHaveCount(0);
    // i doni sono cerchi con il disegno, senza nome scritto
    await expect(page.getByText("Cappello da cowboy")).toHaveCount(0);
    await expect(page.getByRole("list").last().getByRole("listitem").first().locator("svg").first()).toBeVisible();
  });
});

test.describe("intestazione", () => {
  test("in alto a sinistra il tasto indietro porta alla home con l'elenco dei gruppi e \"Crea un gruppo\"", async ({ page, context }) => {
    await apri(page, context);
    const indietro = collegamento(page, "I miei gruppi");
    await expect(indietro).toBeVisible();
    await expect(indietro).toHaveAttribute("href", "/");
  });

  test("nome del gruppo, data, budget e tema", async ({ page, context }) => {
    const data = traGiorni(20);
    await apri(page, context, { gruppo: { exchange_date: data, theme: "Regali fatti a mano" } });
    await expect(page.getByRole("heading", { name: "Amici di prova", level: 1 })).toBeVisible();
    await expect(page.getByText(`Scambio ${dataBreve(data)}`)).toBeVisible();
    await expect(page.getByText("budget 30 €")).toBeVisible();
    await expect(page.getByText("Tema: Regali fatti a mano")).toBeVisible();
  });
  test("senza data, budget e tema non compare nessuna etichetta", async ({ page, context }) => {
    await apri(page, context, { gruppo: { budget_eur: null } });
    await expect(page.getByRole("heading", { name: "Amici di prova", level: 1 })).toBeVisible();
    await expect(page.getByText(/^Scambio /)).toHaveCount(0);
    await expect(page.getByText(/^budget /)).toHaveCount(0);
    await expect(page.getByText(/^Tema:/)).toHaveCount(0);
    await expect(page.getByRole("timer")).toHaveCount(0);
  });
  test("con lo scambio in futuro c'è il conto alla rovescia in giorni, ore e minuti", async ({ page, context }) => {
    await apri(page, context, { gruppo: { exchange_date: traGiorni(10) } });
    const timer = page.getByRole("timer");
    await expect(timer).toBeVisible();
    await expect(timer).toHaveAttribute("aria-label", /^Mancano \d+ giorni, \d+ ore e \d+ minuti$/);
    await expect(timer.getByText("giorni", { exact: true })).toBeVisible();
  });
  test("il giorno dello scambio lo dice; dopo non c'è più né conto né frase", async ({ page, context }) => {
    await apri(page, context, { gruppo: { exchange_date: traGiorni(0) } });
    await expect(page.getByText("“È il giorno dello scambio!”")).toBeVisible();
    await expect(page.getByRole("timer")).toHaveCount(0);
    await apri(page, context, { gruppo: { exchange_date: traGiorni(-3) } });
    await expect(page.getByRole("heading", { name: "Amici di prova", level: 1 })).toBeVisible();
    await expect(page.getByText("È il giorno dello scambio!")).toHaveCount(0);
    await expect(page.getByRole("timer")).toHaveCount(0);
  });
});

test.describe("prima dell'estrazione", () => {
  test("un partecipante vede 'In attesa dell'estrazione' con quanti sono entrati, senza il riquadro dell'organizzatore", async ({ page, context }) => {
    await apri(page, context);
    await expect(page.getByRole("heading", { name: "In attesa dell'estrazione" })).toBeVisible();
    await expect(page.getByText("Sono entrati 3 su 4.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Organizza il gruppo" })).toHaveCount(0);
    await expect(collegamento(page, "Invito ed estrazione")).toHaveCount(0);
  });
  test("l'organizzatore senza sondaggio vede 'Prima crea il sondaggio' e il tasto per crearlo", async ({ page, context }) => {
    await apri(page, context, { organizzo: true, gruppo: { quiz_salvato_at: null } });
    await expect(page.getByText("Sei l'organizzatore")).toBeVisible();
    await expect(page.getByText("Prima crea il sondaggio: poi arriva il link d'invito da mandare agli amici.")).toBeVisible();
    await expect(collegamento(page, "Crea il sondaggio")).toHaveAttribute("href", `/gruppo/${ID}/organizza`);
  });
  test("l'organizzatore con qualcuno che manca: dice quanti sono entrati e di fare l'estrazione quando ci sono tutti", async ({ page, context }) => {
    await apri(page, context, { organizzo: true });
    await expect(page.getByText("Sono entrati 3 su 4: manda il link a chi manca. Quando ci sono tutti fai l'estrazione.")).toBeVisible();
    await expect(collegamento(page, "Invito ed estrazione")).toHaveAttribute("href", `/gruppo/${ID}/organizza`);
  });
  test("con l'estrazione fatta fuori dal sito la frase non dice di fare l'estrazione", async ({ page, context }) => {
    await apri(page, context, { organizzo: true, gruppo: { estrazione_fatta: true } });
    await expect(page.getByText("Sono entrati 3 su 4: manda il link a chi manca.", { exact: true })).toBeVisible();
    await expect(page.getByText("Quando ci sono tutti fai l'estrazione.")).toHaveCount(0);
  });
  test("quando ci sono tutti l'organizzatore può fare l'estrazione", async ({ page, context }) => {
    await apri(page, context, { organizzo: true, membri: membri({ sara: false }) });
    await expect(page.getByText("Ci sono tutti: puoi fare l'estrazione!")).toBeVisible();
  });
  test("con l'estrazione fuori dal sito e tutti dentro dice che aspettiamo che ognuno indichi la sua persona", async ({ page, context }) => {
    await apri(page, context, { organizzo: true, membri: membri({ sara: false }), gruppo: { estrazione_fatta: true } });
    await expect(page.getByText("Ci sono tutti: aspettiamo che ognuno indichi la sua persona.")).toBeVisible();
  });
});

test.describe("estrazione fatta fuori dal sito: la scelta di chi si regala", () => {
  test("ognuno vede 'A chi fai il regalo?' con le altre persone (non sé stesso)", async ({ page, context }) => {
    await apri(page, context, { gruppo: { estrazione_fatta: true }, membri: membri({ sara: false }), quanti: 1 });
    await expect(page.getByRole("heading", { name: "A chi fai il regalo?" })).toBeVisible();
    await expect(page.getByText("Lo saprà solo il sito, nessun altro.")).toBeVisible();
    await expect(page.getByRole("button", { name: /Giulia/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Marco/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Marzia/ })).toHaveCount(0);
  });
  test("chi ha già scelto vede chi e quanti hanno scelto, con il tasto per cambiare", async ({ page, context }) => {
    await apri(page, context, { gruppo: { estrazione_fatta: true }, membri: membri({ sara: false }), abbinamento: true, quanti: 2 });
    await expect(page.getByRole("heading", { name: "Fatto, acqua in bocca!" })).toBeVisible();
    await expect(page.getByText("Hai indicato Giulia Bianchi.")).toBeVisible();
    await expect(page.getByText("Hanno indicato la loro persona in 2 su 3.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Ho sbagliato, cambia" })).toBeVisible();
  });
  test("l'organizzatore vede il suo riquadro e anche la scelta", async ({ page, context }) => {
    await apri(page, context, { organizzo: true, gruppo: { estrazione_fatta: true }, membri: membri({ sara: false }) });
    await expect(page.getByRole("heading", { name: "Organizza il gruppo" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "A chi fai il regalo?" })).toBeVisible();
  });
  test("con l'estrazione normale la scelta non c'è", async ({ page, context }) => {
    await apri(page, context, { membri: membri({ sara: false }) });
    await expect(page.getByRole("heading", { name: "A chi fai il regalo?" })).toHaveCount(0);
  });
});

test.describe("dopo l'estrazione", () => {
  test("con la busta ancora chiusa c'è 'La tua busta è pronta' e il tasto per aprirla; il nome della persona pescata non compare", async ({ page, context }) => {
    await apri(page, context, { gruppo: { status: "estratto" }, abbinamento: true });
    await expect(page.getByText("Scopri a chi farai il regalo. Lo vedrai solo tu.")).toBeVisible();
    await expect(collegamento(page, "Apri la busta")).toHaveAttribute("href", `/gruppo/${ID}/busta`);
    await expect(page.getByText("Il tuo regalo è per")).toHaveCount(0);
    await expect(page.getByText("Guarda la sua bacheca")).toHaveCount(0);
  });
  test("con la busta aperta c'è la card con il nome, la bacheca e il biglietto", async ({ page, context }) => {
    await apri(page, context, { gruppo: { status: "estratto", exchange_date: traGiorni(10) }, membri: membri({ aperte: { io: true } }), abbinamento: true });
    await expect(page.getByText("Il tuo regalo è per").first()).toBeVisible(); // la card ha due facce con lo stesso testo
    await expect(page.getByText("Giulia Bianchi").first()).toBeVisible();
    await expect(collegamento(page, "Guarda la sua bacheca")).toHaveAttribute("href", `/gruppo/${ID}/bacheca/m-giulia`);
    await expect(collegamento(page, "Rivedi la sua card")).toHaveAttribute("href", `/gruppo/${ID}/biglietto`);
    await expect(collegamento(page, "Apri la busta")).toHaveCount(0);
  });
  test("in alto restano budget e data dello scambio", async ({ page, context }) => {
    const data = traGiorni(10);
    await apri(page, context, { gruppo: { status: "estratto", exchange_date: data }, membri: membri({ aperte: { io: true } }), abbinamento: true });
    await expect(page.getByText(`Scambio ${dataBreve(data)}`)).toBeVisible();
    await expect(page.getByText("budget 30 €")).toBeVisible();
  });
  test("senza budget né data non ci sono le etichette", async ({ page, context }) => {
    await apri(page, context, { gruppo: { status: "estratto", budget_eur: null }, membri: membri({ aperte: { io: true } }), abbinamento: true });
    await expect(page.getByText(/^budget /)).toHaveCount(0);
    await expect(page.getByText(/^Scambio /)).toHaveCount(0);
  });
  test("l'organizzatore dopo l'estrazione ha il riquadro 'Data, budget e tema' e vede quante buste mancano", async ({ page, context }) => {
    await apri(page, context, { organizzo: true, gruppo: { status: "estratto" }, membri: membri({ aperte: { io: true, giulia: true } }) });
    // chi non è ancora entrato (Sara) conta tra quelli che devono aprire la busta
    await expect(page.getByText("Estrazione fatta. Mancano 2 persone ad aprire la busta.", { exact: false })).toBeVisible();
    await expect(collegamento(page, "Data, budget e tema")).toHaveAttribute("href", `/gruppo/${ID}/organizza`);
  });
  test("più buste mancanti: 'Mancano N persone'; tutte aperte: il messaggio finale", async ({ page, context }) => {
    await apri(page, context, { organizzo: true, gruppo: { status: "estratto" }, membri: membri({ aperte: { io: true } }) });
    await expect(page.getByText("Mancano 3 persone ad aprire la busta.", { exact: false })).toBeVisible();
    await apri(page, context, { organizzo: true, gruppo: { status: "estratto" }, membri: membri({ aperte: { ...TUTTE_APERTE } }) });
    await expect(page.getByText("Estrazione fatta. Manca 1 persona ad aprire la busta.", { exact: false })).toBeVisible(); // solo Sara
    await apri(page, context, { organizzo: true, gruppo: { status: "estratto" }, membri: membri({ sara: false, aperte: { ...TUTTE_APERTE } }) });
    await expect(page.getByText("Estrazione fatta e buste aperte da tutti. Puoi sempre cambiare data, budget e tema.")).toBeVisible();
  });
});

test.describe("quando facciamo lo scambio? (disponibilità)", () => {
  const giorni = () => [traGiorni(10), traGiorni(12)];
  test("senza sondaggio aperto il riquadro non c'è", async ({ page, context }) => {
    await apri(page, context);
    await expect(page.getByRole("heading", { name: "Quando facciamo lo scambio?" })).toHaveCount(0);
  });
  test("nessuna risposta: lo dice, e un partecipante ha il tasto principale 'Dimmi quando ci sei'", async ({ page, context }) => {
    await apri(page, context, { gruppo: { giorni_proposti: giorni() } });
    await expect(page.getByText("Nessuno ha ancora detto quando c'è. Hanno risposto 0 su 4.")).toBeVisible();
    await expect(collegamento(page, "Dimmi quando ci sei")).toHaveAttribute("href", `/gruppo/${ID}/disponibilita`);
  });
  test("se ho già risposto il tasto diventa 'Cambia i tuoi giorni' e dice il giorno più probabile", async ({ page, context }) => {
    const [d1, d2] = giorni();
    await apri(page, context, { gruppo: { giorni_proposti: [d1, d2] }, disponibilita: [{ group_id: ID, member_id: "m-io", giorni: [d1] }, { group_id: ID, member_id: "m-giulia", giorni: [d1, d2] }] });
    await expect(page.getByText(/Per ora il più probabile è .* \(2 persone\)\. Hanno risposto 2 su 4\./)).toBeVisible();
    await expect(collegamento(page, "Cambia i tuoi giorni")).toBeVisible();
  });
  test("a pari merito li elenca tutti; l'organizzatore ha 'Risposte e data'", async ({ page, context }) => {
    const [d1, d2] = giorni();
    await apri(page, context, { organizzo: true, gruppo: { giorni_proposti: [d1, d2] }, disponibilita: [{ group_id: ID, member_id: "m-io", giorni: [d1] }, { group_id: ID, member_id: "m-giulia", giorni: [d2] }] });
    await expect(page.getByText(/Per ora pari merito: /)).toBeVisible();
    await expect(collegamento(page, "Risposte e data")).toHaveAttribute("href", `/gruppo/${ID}/disponibilita`);
  });
  test("con una sola persona dice 'persona' al singolare", async ({ page, context }) => {
    const [d1, d2] = giorni();
    await apri(page, context, { gruppo: { giorni_proposti: [d1, d2] }, disponibilita: [{ group_id: ID, member_id: "m-giulia", giorni: [d1] }] });
    await expect(page.getByText(/\(1 persona\)/)).toBeVisible();
  });
});

test.describe("Santa Chat e Mini giochi", () => {
  const chat = (page: Page) => page.getByRole("link", { name: /^Santa Chat/ });
  const giochi = (page: Page) => page.getByRole("link", { name: /^Mini giochi/ });

  test("prima dell'estrazione la chat è bloccata e dice quando si apre", async ({ page, context }) => {
    await apri(page, context);
    await expect(page.getByRole("link", { name: "Santa Chat (ancora bloccata)" })).toHaveAttribute("href", `/gruppo/${ID}/santa-chat`);
    await expect(page.getByText("Si apre dopo l'estrazione")).toBeVisible();
  });
  test("dopo l'estrazione, con buste ancora chiuse, dice quante mancano (singolare e plurale)", async ({ page, context }) => {
    await apri(page, context, { gruppo: { status: "estratto" }, membri: membri({ aperte: { io: true, giulia: true } }) });
    await expect(page.getByText("Si apre quando tutti avranno aperto la busta (mancano 2)")).toBeVisible();
    await apri(page, context, { gruppo: { status: "estratto" }, membri: membri({ aperte: { io: true, giulia: true, marco: true } }) });
    await expect(page.getByText("Si apre quando tutti avranno aperto la busta (manca 1)")).toBeVisible();
  });
  test("con tutte le buste aperte la chat si sblocca", async ({ page, context }) => {
    await apri(page, context, { gruppo: { status: "estratto" }, membri: membri({ sara: false, aperte: { ...TUTTE_APERTE } }) });
    await expect(page.getByText("Messaggi segreti col tuo pescato e col tuo Babbo")).toBeVisible();
    await expect(page.getByRole("link", { name: "Santa Chat (ancora bloccata)" })).toHaveCount(0);
    await expect(chat(page)).toHaveAttribute("href", `/gruppo/${ID}/santa-chat`);
  });
  test("giochi non ancora avviati: la sezione è sempre aperta (mai col lucchetto) e dice chi li avvia", async ({ page, context }) => {
    await apri(page, context); // io non sono l'organizzatore
    await expect(giochi(page)).toHaveAttribute("href", `/gruppo/${ID}/giochi`);
    await expect(page.getByRole("link", { name: "Mini giochi (ancora bloccata)" })).toHaveCount(0);
    await expect(page.getByText("Li avvia l'organizzatore")).toBeVisible();
  });
  test("la data dello scambio non cambia la sezione dei giochi", async ({ page, context }) => {
    for (const giorni of [null, 3, 40, -1]) {
      await apri(page, context, { gruppo: { exchange_date: giorni === null ? null : traGiorni(giorni), giochi_attivi: false } });
      await expect(page.getByText("Li avvia l'organizzatore")).toBeVisible();
      await expect(page.getByRole("link", { name: "Mini giochi (ancora bloccata)" })).toHaveCount(0);
    }
  });
  test("l'organizzatore vede che può avviarli quando vuole", async ({ page, context }) => {
    await apri(page, context, { organizzo: true });
    await expect(page.getByText("Avviali quando vuoi: partono alla mezzanotte")).toBeVisible();
  });
  test("giochi avviati: 'un regalo da scartare ogni giorno', con qualunque data dello scambio", async ({ page, context }) => {
    for (const giorni of [null, 2, -1]) {
      await apri(page, context, { gruppo: { exchange_date: giorni === null ? null : traGiorni(giorni), giochi_attivi: true } });
      await expect(page.getByText("Un regalo da scartare ogni giorno")).toBeVisible();
      await expect(page.getByRole("link", { name: "Mini giochi (ancora bloccata)" })).toHaveCount(0);
    }
  });
});

test.describe("guardaroba, bacheca, chi c'è", () => {
  test("il guardaroba e la bacheca portano alle pagine giuste", async ({ page, context }) => {
    await apri(page, context);
    await expect(collegamento(page, /Guardaroba/)).toHaveAttribute("href", `/gruppo/${ID}/guardaroba`);
    await expect(collegamento(page, /La tua bacheca/)).toHaveAttribute("href", `/gruppo/${ID}/bacheca/m-io`);
  });
  test("'Chi c'è' elenca tutti con il nome di battesimo e conta le persone", async ({ page, context }) => {
    await apri(page, context);
    await expect(page.getByRole("heading", { name: "Chi c'è" })).toBeVisible();
    await expect(page.getByText("4 persone", { exact: true })).toBeVisible();
    for (const nome of ["Marzia", "Giulia", "Marco", "Sara"]) await expect(page.getByRole("list").getByText(nome, { exact: true }).first()).toBeVisible();
  });
  test("chi è entrato ha il collegamento alla sua bacheca, chi non è entrato no", async ({ page, context }) => {
    await apri(page, context);
    await expect(page.getByRole("link", { name: "Bacheca di Giulia Bianchi" })).toHaveAttribute("href", `/gruppo/${ID}/bacheca/m-giulia`);
    await expect(page.getByRole("link", { name: "Bacheca di Marco Verdi" })).toHaveAttribute("href", `/gruppo/${ID}/bacheca/m-marco`);
    await expect(page.getByRole("link", { name: "Bacheca di Sara Neri" })).toHaveCount(0);
  });
  test("c'è il rimando a password e codice di recupero", async ({ page, context }) => {
    await apri(page, context);
    await expect(collegamento(page, "Password e codice di recupero")).toHaveAttribute("href", `/gruppo/${ID}/sicurezza`);
  });
  test("la pagina sta nello schermo del telefono e ha un solo titolo principale", async ({ page, context }) => {
    await apri(page, context, { gruppo: { exchange_date: traGiorni(10) } });
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const w = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, finestra: window.innerWidth }));
    expect(w.doc).toBeLessThanOrEqual(w.finestra);
  });
});

test.describe("accesso al gruppo", () => {
  test("se non fai parte del gruppo non vedi niente del gruppo: solo come entrare", async ({ page, context }) => {
    await entraComeUtente(page, context, { utente: IO, gruppo: { id: ID, name: "Amici di prova", invite_code: "inv" }, tabelle: { groups: [], group_members: [] } });
    await simulaSupabase(page, { rpc: { ho_codice_recupero: true } });
    await page.goto(`/gruppo/${ID}`);
    await expect(page.getByRole("heading", { name: "Entra nel gruppo" })).toBeVisible();
    await expect(page.getByText("Su questo telefono non sei ancora entrato")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Amici di prova" })).toHaveCount(0);
    await expect(page.getByText("Chi c'è")).toHaveCount(0);
  });
});

test.describe("pop-up del codice di recupero", () => {
  test("se non hai ancora un codice compare il pop-up con 'Crea il codice'", async ({ page, context }) => {
    await apri(page, context, { codice: false });
    await expect(page.getByRole("heading", { name: "Crea il tuo codice di recupero" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Crea il codice" })).toHaveAttribute("href", `/gruppo/${ID}/sicurezza`);
  });
  test("'Più tardi' lo chiude e per oggi non ricompare", async ({ page, context }) => {
    await apri(page, context, { codice: false });
    await page.getByRole("button", { name: "Più tardi" }).click();
    await expect(page.getByRole("heading", { name: "Crea il tuo codice di recupero" })).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Amici di prova", level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Crea il tuo codice di recupero" })).toHaveCount(0);
  });
  test("se il codice c'è già il pop-up non compare", async ({ page, context }) => {
    await apri(page, context, { codice: true });
    await expect(page.getByRole("heading", { name: "Amici di prova", level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Crea il tuo codice di recupero" })).toHaveCount(0);
  });
});

test.describe("tasto notifiche in alto", () => {
  test("c'è sempre, dopo il tasto indietro fino al tasto dell'audio, e non resta fisso scorrendo", async ({ page, context }) => {
    await apri(page, context);
    const t = tastoNotifiche(page);
    await expect(t).toBeVisible();
    const prima = (await t.boundingBox())!;
    const audio = (await page.getByRole("button", { name: /musica e suoni/ }).boundingBox())!;
    const indietro = (await collegamento(page, "I miei gruppi").boundingBox())!;
    expect(indietro.x).toBeGreaterThanOrEqual(20 - 1); // margine del sito
    expect(prima.x).toBeGreaterThanOrEqual(indietro.x + indietro.width + 12 - 1); // dopo il tasto indietro
    expect(prima.y).toBeCloseTo(indietro.y, 0);
    expect(prima.x + prima.width).toBeLessThanOrEqual(audio.x - 8);
    expect(prima.y).toBeCloseTo(audio.y, 0); // alla stessa altezza dell'audio
    await page.evaluate(() => window.scrollTo(0, 600));
    expect((await t.boundingBox())!.y).toBeLessThan(prima.y - 100); // scorre via con la pagina
  });
  test("tocco: chiede il permesso, diventa vermiglio 'Notifiche attive'; un altro tocco lo spegne", async ({ page, context }) => {
    await telefono(page, {});
    const chiamate = await apri(page, context);
    await tastoNotifiche(page).click();
    await expect(page.getByRole("button", { name: "Notifiche attive" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "Notifiche attive" })).toHaveClass(/stoffa-vermiglio/);
    await expect.poll(() => chiamateA(chiamate, "registra_push").length).toBe(1);
    await page.getByRole("button", { name: "Notifiche attive" }).click();
    await expect(page.getByRole("button", { name: "Attiva notifiche" })).toHaveClass(/stoffa-chiara/);
    await expect.poll(() => chiamateA(chiamate, "togli_push").length).toBe(1);
  });
  test("già iscritto: si presenta vermiglio", async ({ page, context }) => {
    await telefono(page, { iscritto: true, permesso: "granted" });
    await apri(page, context);
    await expect(page.getByRole("button", { name: "Notifiche attive" })).toHaveClass(/stoffa-vermiglio/);
  });
  test("iPhone fuori dalla Home: dice il problema e il tasto porta alla spiegazione", async ({ page, context }) => {
    await telefono(page, { ios: true, home: false });
    await apri(page, context);
    await tastoNotifiche(page).click();
    await expect(page.getByRole("alert").getByText("Su iPhone le notifiche funzionano solo se il sito è sulla schermata Home.")).toBeVisible();
    await expect(collegamento(page, "Come si risolve")).toHaveAttribute("href", `/gruppo/${ID}/notifiche`);
  });
  test("browser senza notifiche: dice il problema", async ({ page, context }) => {
    await telefono(page, { push: false });
    await apri(page, context);
    await tastoNotifiche(page).click();
    await expect(page.getByRole("alert").getByText("Questo browser non supporta le notifiche.")).toBeVisible();
    await expect(collegamento(page, "Come si risolve")).toBeVisible();
  });
  test("permesso bloccato: dice il problema", async ({ page, context }) => {
    await telefono(page, { permesso: "denied" });
    await apri(page, context);
    await tastoNotifiche(page).click();
    await expect(page.getByRole("alert").getByText("Hai bloccato le notifiche per il sito", { exact: false })).toBeVisible();
    await expect(collegamento(page, "Come si risolve")).toBeVisible();
  });
  test("se rifiuti il permesso resta com'era e lo dice", async ({ page, context }) => {
    await telefono(page, { rifiuta: true });
    const chiamate = await apri(page, context);
    await tastoNotifiche(page).click();
    await expect(page.getByRole("alert").getByText("Non hai dato il permesso", { exact: false })).toBeVisible();
    await expect(page.getByRole("button", { name: "Attiva notifiche" })).toHaveClass(/stoffa-chiara/);
    expect(chiamateA(chiamate, "registra_push")).toHaveLength(0);
  });
  test("in fondo resta il tasto 'Notifiche' delle impostazioni", async ({ page, context }) => {
    await apri(page, context);
    await expect(collegamento(page, "Notifiche")).toHaveAttribute("href", `/gruppo/${ID}/notifiche`);
  });
});

