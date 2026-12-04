import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { entraComeUtente } from "./accesso";
import { chiamateA, richiesteA, simulaSupabase, type Risposta, type Tabelle } from "./supabase-finto";

// Pagina "Organizza": la vede solo l'organizzatore. Qui la parte con il database è finta (risposte fisse e una piccola
// memoria che cambia quando la pagina scrive), e l'accesso è un cookie finto: niente di vero viene toccato.
const ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ORG = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const traGiorni = (n: number) => new Date(Date.now() + n * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Europe/Rome" });

type Riga = Record<string, unknown>;
const gruppoBase = (o: Riga = {}): Riga => ({
  id: ID, name: "Amici di prova", budget_eur: 30, exchange_date: null, theme: null, status: "aperto", invite_code: "inv-prova",
  organizer_id: ORG, quiz_salvato_at: "2026-01-01T00:00:00Z", giochi_attivi: false, giorni_proposti: null, estrazione_fatta: false, ...o,
});
const TUTTI = (): Riga[] => [
  { id: "m-org", display_name: "Marzia Rossi", user_id: ORG },
  { id: "m-giulia", display_name: "Giulia Bianchi", user_id: "u-giulia" },
  { id: "m-marco", display_name: "Marco Verdi", user_id: "u-marco" },
];

// Le risposte di un test si sommano a quelle di base metodo per metodo (cambiare solo la POST non cancella la GET)
const unite = (base: Tabelle, extra: Tabelle = {}): Tabelle =>
  Object.fromEntries(Object.keys({ ...base, ...extra }).map((k) => [k, { ...base[k], ...extra[k] }]));

async function apri(
  page: Page,
  context: BrowserContext,
  o: { gruppo?: Riga; membri?: Riga[]; esclusioni?: Riga[]; utente?: string; query?: string; rpc?: Record<string, Risposta | ((c: unknown) => Risposta)>; tabelle?: Tabelle } = {},
) {
  const stato = { gruppo: gruppoBase(o.gruppo), membri: o.membri ?? TUTTI(), esclusioni: o.esclusioni ?? [] };
  await entraComeUtente(page, context, { utente: o.utente ?? ORG, gruppo: { id: ID, name: String(stato.gruppo.name), invite_code: "inv-prova" }, mioMembro: "m-org" });
  const idDa = (url: string) => decodeURIComponent(new URL(url).searchParams.get("id") ?? "").replace("eq.", "");
  const chiamate = await simulaSupabase(page, {
    rpc: {
      release_member: (c) => { const m = stato.membri.find((x) => x.id === (c as { p_member_id: string }).p_member_id); if (m) m.user_id = null; return null; },
      run_draw: () => { stato.gruppo.status = "estratto"; return null; },
      rifai_estrazione: () => { stato.gruppo.status = "aperto"; return null; },
      imposta_estrazione_fatta: (c) => { stato.gruppo.estrazione_fatta = (c as { p_attiva: boolean }).p_attiva; return null; },
      ...o.rpc,
    },
    tabelle: unite({
      groups: { GET: () => [stato.gruppo], PATCH: (r) => { Object.assign(stato.gruppo, r.corpo); return [{ giochi_attivi: stato.gruppo.giochi_attivi }]; } },
      group_members: {
        GET: () => stato.membri,
        POST: (r) => { stato.membri.push({ id: `m-nuovo-${stato.membri.length}`, display_name: (r.corpo as { display_name: string }).display_name, user_id: null }); return null; },
        DELETE: (r) => { stato.membri = stato.membri.filter((m) => m.id !== idDa(r.url)); return null; },
      },
      exclusions: {
        GET: () => stato.esclusioni,
        POST: (r) => { stato.esclusioni.push(r.corpo as Riga); return null; },
        DELETE: () => { stato.esclusioni = []; return null; },
      },
      profiles: { GET: [] },
    }, o.tabelle),
  });
  await page.goto(`/gruppo/${ID}/organizza${o.query ?? ""}`);
  return { chiamate, stato };
}
const pulsante = (page: Page, nome: string | RegExp, esatto = true) => page.getByRole("button", { name: nome, exact: typeof nome === "string" ? esatto : undefined });

test.describe("accesso alla pagina", () => {
  test("un membro che non è l'organizzatore viene rimandato alla pagina del gruppo", async ({ page, context }) => {
    await apri(page, context, { utente: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" });
    await page.waitForURL(new RegExp(`/gruppo/${ID}$`), { timeout: 15_000 });
  });
  test("l'organizzatore vede il titolo, il nome del gruppo e i due tasti di navigazione", async ({ page, context }) => {
    await apri(page, context);
    await expect(page.getByRole("heading", { name: "Organizza" })).toBeVisible();
    await expect(page.getByText("Solo tu vedi questa pagina.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Vai alla pagina del gruppo" })).toHaveAttribute("href", `/gruppo/${ID}`);
    await expect(page.getByRole("link", { name: /Torna a Amici di prova/ })).toHaveAttribute("href", `/gruppo/${ID}`);
  });
  test("subito dopo la creazione dice di condividere il link", async ({ page, context }) => {
    await apri(page, context, { query: "?nuovo=1" });
    await expect(page.getByText("Gruppo creato! Ora condividi il link d'invito qui sotto.")).toBeVisible();
  });
});

test.describe("sondaggio e link d'invito", () => {
  test("senza sondaggio salvato non c'è il link: c'è 'Crea il sondaggio'", async ({ page, context }) => {
    await apri(page, context, { gruppo: { quiz_salvato_at: null } });
    await expect(page.getByRole("heading", { name: "Prima il sondaggio" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Crea il sondaggio" })).toHaveAttribute("href", `/gruppo/${ID}/sondaggio?nuovo=1`);
    await expect(pulsante(page, "Condividi il link")).toHaveCount(0);
  });
  test("con il sondaggio c'è il link d'invito e 'Rivedi il sondaggio'", async ({ page, context }) => {
    await apri(page, context);
    await expect(page.getByRole("heading", { name: "Link d'invito" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Rivedi il sondaggio" })).toHaveAttribute("href", `/gruppo/${ID}/sondaggio`);
    await expect(page.getByText("Mandalo nel gruppo: ognuno tocca il proprio nome.")).toBeVisible();
  });
  test("'Condividi il link' usa la condivisione del telefono con l'indirizzo giusto", async ({ page, context }) => {
    await page.addInitScript(() => {
      (navigator as unknown as { share: (d: unknown) => Promise<void> }).share = async (d) => { (window as unknown as { condiviso: unknown }).condiviso = d; };
    });
    await apri(page, context);
    await pulsante(page, "Condividi il link").click();
    const condiviso = (await page.evaluate(() => (window as unknown as { condiviso: unknown }).condiviso)) as { title: string; text: string; url: string };
    expect(condiviso.url).toBe("http://localhost:3100/invito/inv-prova");
    expect(condiviso.title).toBe("Amici di prova");
    expect(condiviso.text).toContain('Entra nel Secret Santa "Amici di prova"');
  });
  test("senza condivisione copia il link negli appunti e lo dice", async ({ page, context }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t: string) => { (window as unknown as { copiato: string }).copiato = t; } }, configurable: true });
    });
    await apri(page, context);
    await pulsante(page, "Condividi il link").click();
    await expect(page.getByText("Link copiato.")).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { copiato: string }).copiato)).toBe("http://localhost:3100/invito/inv-prova");
  });
  test("dopo l'estrazione il testo del link cambia: serve solo per rientrare", async ({ page, context }) => {
    await apri(page, context, { gruppo: { status: "estratto" } });
    await expect(page.getByText("Dopo l'estrazione il link serve solo per rientrare da un altro telefono.")).toBeVisible();
  });
  test("c'è il rimando alle toppe del gruppo", async ({ page, context }) => {
    await apri(page, context);
    await expect(page.getByRole("link", { name: "Crea le toppe del gruppo" })).toHaveAttribute("href", `/gruppo/${ID}/toppe`);
  });
});

test.describe("il gruppo: nome, budget, tema", () => {
  test("il nome si salva uscendo dal campo, e lo dice", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await page.getByLabel("Nome del gruppo").fill("Natale in famiglia");
    await page.getByLabel("Nome del gruppo").blur();
    await expect(page.getByText("Salvato ✓ Tutti lo vedono nella pagina del gruppo.")).toBeVisible();
    expect(richiesteA(chiamate, "groups", "PATCH")[0].corpo).toEqual({ name: "Natale in famiglia" });
  });
  test("se il nome non è cambiato non salva niente", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await page.getByLabel("Nome del gruppo").click();
    await page.getByLabel("Nome del gruppo").blur();
    expect(richiesteA(chiamate, "groups", "PATCH")).toHaveLength(0);
  });
  test("il nome non può restare vuoto: torna quello di prima e non salva", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await page.getByLabel("Nome del gruppo").fill("   ");
    await page.getByLabel("Nome del gruppo").blur();
    await expect(page.getByLabel("Nome del gruppo")).toHaveValue("Amici di prova");
    expect(richiesteA(chiamate, "groups", "PATCH")).toHaveLength(0);
  });
  test("il budget cambia di 5 in 5 e si salva ogni volta", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await expect(page.getByText("30 €")).toBeVisible();
    await pulsante(page, "Aumenta il budget").click();
    await expect(page.getByText("35 €")).toBeVisible();
    await pulsante(page, "Diminuisci il budget").click();
    await pulsante(page, "Diminuisci il budget").click();
    await expect(page.getByText("25 €")).toBeVisible();
    await expect.poll(() => richiesteA(chiamate, "groups", "PATCH").map((c) => (c.corpo as { budget_eur: number }).budget_eur)).toEqual([35, 30, 25]);
  });
  test("il budget non scende sotto 5: il − si spegne", async ({ page, context }) => {
    await apri(page, context, { gruppo: { budget_eur: 5 } });
    await expect(pulsante(page, "Diminuisci il budget")).toBeDisabled();
    await expect(pulsante(page, "Aumenta il budget")).toBeEnabled();
  });
  test("il tema si salva uscendo dal campo; svuotato diventa 'nessun tema'", async ({ page, context }) => {
    const { chiamate } = await apri(page, context, { gruppo: { theme: "Regali fatti a mano" } });
    await page.getByLabel("Tema (facoltativo)").fill("");
    await page.getByLabel("Tema (facoltativo)").blur();
    await expect.poll(() => richiesteA(chiamate, "groups", "PATCH").length).toBe(1);
    expect(richiesteA(chiamate, "groups", "PATCH")[0].corpo).toEqual({ theme: null });
  });
  test("se il database rifiuta di salvare lo dice in modo chiaro, senza dettagli tecnici", async ({ page, context }) => {
    await apri(page, context, { tabelle: { groups: { PATCH: { errore: "boom", stato: 500 } } } });
    await pulsante(page, "Aumenta il budget").click();
    await expect(page.getByText("Non sono riuscito a salvare. Riprova.")).toBeVisible();
    await expect(page.getByText("boom")).toHaveCount(0);
  });
  test("un cambio ammesso si può fare anche dopo l'estrazione", async ({ page, context }) => {
    const { chiamate } = await apri(page, context, { gruppo: { status: "estratto" } });
    await pulsante(page, "Aumenta il budget").click();
    await expect.poll(() => richiesteA(chiamate, "groups", "PATCH").length).toBe(1);
  });
});

test.describe("la data dello scambio", () => {
  test("il tasto si chiama 'Salva la data' senza data e 'Cambia la data' con una data, ed è spento finché non cambia", async ({ page, context }) => {
    await apri(page, context);
    await expect(pulsante(page, "Salva la data")).toBeDisabled();
    await page.getByLabel("Giorno dello scambio").fill(traGiorni(40));
    await expect(pulsante(page, "Salva la data")).toBeEnabled();
    await page.getByLabel("Giorno dello scambio").fill("");
    await expect(pulsante(page, "Salva la data")).toBeDisabled();
  });
  test("una data lontana (26 giorni o più) si salva senza avvisi", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await page.getByLabel("Giorno dello scambio").fill(traGiorni(40));
    await pulsante(page, "Salva la data").click();
    await expect(page.getByText("Salvato ✓")).toBeVisible();
    expect(richiesteA(chiamate, "groups", "PATCH")[0].corpo).toEqual({ exchange_date: traGiorni(40) });
    await expect(pulsante(page, "Cambia la data")).toBeVisible();
  });
  test("una data già passata è rifiutata e non salva", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await page.getByLabel("Giorno dello scambio").fill("2020-01-01");
    await pulsante(page, "Salva la data").click();
    await expect(page.getByText("Il giorno dello scambio è già passato: scegline un altro.")).toBeVisible();
    expect(richiesteA(chiamate, "groups", "PATCH")).toHaveLength(0);
  });
  test("una data a meno di 26 giorni mostra l'avviso dei giochi e non salva finché non si conferma", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await page.getByLabel("Giorno dello scambio").fill(traGiorni(1));
    await pulsante(page, "Salva la data").click();
    await expect(page.getByText("Con questa data niente mini giochi")).toBeVisible();
    expect(richiesteA(chiamate, "groups", "PATCH")).toHaveLength(0);
    await pulsante(page, "Confermo questa data").click();
    await expect.poll(() => richiesteA(chiamate, "groups", "PATCH").length).toBe(1);
    expect(richiesteA(chiamate, "groups", "PATCH")[0].corpo).toEqual({ exchange_date: traGiorni(1) });
  });
  test("'Scegli un altro giorno' chiude l'avviso senza salvare", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await page.getByLabel("Giorno dello scambio").fill(traGiorni(1));
    await pulsante(page, "Salva la data").click();
    await pulsante(page, "Scegli un altro giorno").click();
    await expect(page.getByText("Con questa data niente mini giochi")).toHaveCount(0);
    expect(richiesteA(chiamate, "groups", "PATCH")).toHaveLength(0);
  });
  test("con i giochi attivi dice da quando la data si blocca", async ({ page, context }) => {
    await apri(page, context, { gruppo: { exchange_date: traGiorni(40), giochi_attivi: true } });
    await expect(page.getByText("Dal primo giorno di gioco la data si blocca.")).toBeVisible();
    await expect(pulsante(page, "Cambia la data")).toBeVisible();
  });
  test("con i giochi già iniziati la data è bloccata: campo spento e niente tasto", async ({ page, context }) => {
    await apri(page, context, { gruppo: { exchange_date: traGiorni(4), giochi_attivi: true }, rpc: { data_bloccata: true } });
    await expect(page.getByLabel("Giorno dello scambio")).toBeDisabled();
    await expect(page.getByText("La data è bloccata: i giochi sono iniziati.")).toBeVisible();
    await expect(pulsante(page, "Cambia la data")).toHaveCount(0);
    await expect(pulsante(page, "Chiedi la disponibilità al gruppo")).toHaveCount(0);
  });
  test("senza data e senza giochi spiega cosa serve per i mini giochi; con meno di 26 giorni perdono giochi", async ({ page, context }) => {
    await apri(page, context);
    await expect(page.getByText("Con una data lontana almeno 26 giorni (da oggi) ci sono tutti i 25 mini giochi dell'avvento.")).toBeVisible();
  });
  test("con meno di 26 giorni dice che si perdono dei giochi", async ({ page, context }) => {
    await apri(page, context, { gruppo: { exchange_date: traGiorni(2), giochi_attivi: false } });
    await expect(page.getByText("Mancano meno di 26 giorni: perdete alcuni mini giochi. Dal primo giorno di gioco la data si blocca.")).toBeVisible();
  });
  test("il database può bloccare la data: il suo messaggio viene mostrato", async ({ page, context }) => {
    await apri(page, context, { tabelle: { groups: { PATCH: { errore: "La data è bloccata: i giochi stanno per iniziare." } } } });
    await page.getByLabel("Giorno dello scambio").fill(traGiorni(40));
    await pulsante(page, "Salva la data").click();
    await expect(page.getByText("La data è bloccata: i giochi stanno per iniziare.").first()).toBeVisible();
  });
});

test.describe("decidere la data insieme (disponibilità)", () => {
  const proponi = async (page: Page, giorni: string[]) => {
    for (const g of giorni) {
      await page.getByLabel("Proponi un giorno").fill(g);
      await pulsante(page, "Aggiungi il giorno").click();
    }
  };
  test("servono almeno 2 giorni, poi 'Chiedi la disponibilità al gruppo' toglie la data e salva i giorni", async ({ page, context }) => {
    const { chiamate } = await apri(page, context, { gruppo: { exchange_date: traGiorni(30) } });
    await expect(pulsante(page, "Chiedi la disponibilità al gruppo")).toBeDisabled();
    await expect(page.getByText("Proponi almeno 2 giorni: poi ognuno dirà in quali c'è.")).toBeVisible();
    await proponi(page, [traGiorni(12)]);
    await expect(pulsante(page, "Chiedi la disponibilità al gruppo")).toBeDisabled();
    await proponi(page, [traGiorni(10)]);
    await expect(page.getByText("2 giorni proposti.")).toBeVisible();
    await pulsante(page, "Chiedi la disponibilità al gruppo").click();
    await expect.poll(() => richiesteA(chiamate, "groups", "PATCH").length).toBe(1);
    expect(richiesteA(chiamate, "groups", "PATCH")[0].corpo).toEqual({ giorni_proposti: [traGiorni(10), traGiorni(12)], exchange_date: null });
  });
  test("un giorno passato, uno già proposto e più di 14 giorni sono rifiutati con un messaggio", async ({ page, context }) => {
    await apri(page, context);
    await proponi(page, ["2020-01-01"]);
    await expect(page.getByText("Quel giorno è già passato.")).toBeVisible();
    await proponi(page, [traGiorni(10)]);
    await proponi(page, [traGiorni(10)]);
    await expect(page.getByText("Quel giorno c'è già.")).toBeVisible();
    await proponi(page, Array.from({ length: 14 }, (_, i) => traGiorni(11 + i)));
    await expect(page.getByText("Al massimo 14 giorni.")).toBeVisible();
    await expect(page.getByText("14 giorni proposti.")).toBeVisible();
  });
  test("un giorno proposto si può togliere", async ({ page, context }) => {
    await apri(page, context);
    await proponi(page, [traGiorni(10), traGiorni(11)]);
    await page.getByRole("button", { name: /^Togli \S+ \d{1,2} \S+$/ }).first().click(); // un giorno (non "Togli musica e suoni")
    await expect(page.getByText("Proponi almeno 2 giorni: poi ognuno dirà in quali c'è.")).toBeVisible();
  });
  test("con il sondaggio già aperto non c'è più la data fissa: c'è 'Risposte e data' e 'Aggiorna i giorni proposti'", async ({ page, context }) => {
    const proposti = [traGiorni(10), traGiorni(12)];
    await apri(page, context, { gruppo: { giorni_proposti: proposti } });
    await expect(page.getByText("Il gruppo sta dicendo in quali giorni c'è.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Risposte e data" })).toHaveAttribute("href", `/gruppo/${ID}/disponibilita`);
    await expect(page.getByLabel("Giorno dello scambio")).toHaveCount(0);
    await expect(pulsante(page, "Aggiorna i giorni proposti")).toBeDisabled(); // niente di cambiato
    await expect(page.getByText("2 giorni proposti.")).toBeVisible();
  });
});

test.describe("chi partecipa", () => {
  test("mostra quanti sono entrati, chi sei tu e chi non è ancora entrato", async ({ page, context }) => {
    await apri(page, context, { membri: [...TUTTI(), { id: "m-sara", display_name: "Sara Neri", user_id: null }] });
    await expect(page.getByText("3 su 4 entrati")).toBeVisible();
    await expect(page.getByText("Marzia Rossi (tu)")).toBeVisible();
    await expect(page.getByText("non è ancora entrato")).toHaveCount(1);
    await expect(page.getByText("è entrato", { exact: true })).toHaveCount(3);
  });
  test("le opzioni sono spente per te stesso, accese per chi è entrato e per chi non è entrato", async ({ page, context }) => {
    await apri(page, context, { membri: [...TUTTI(), { id: "m-sara", display_name: "Sara Neri", user_id: null }] });
    await expect(pulsante(page, "Opzioni per Marzia Rossi")).toBeDisabled();
    await expect(pulsante(page, "Opzioni per Giulia Bianchi")).toBeEnabled();
    await expect(pulsante(page, "Opzioni per Sara Neri")).toBeEnabled();
  });
  test("'Libera il nome' libera chi ha preso il nome per sbaglio", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await pulsante(page, "Opzioni per Giulia Bianchi").click();
    await expect(page.getByText("Se qualcuno ha preso questo nome per sbaglio")).toBeVisible();
    await pulsante(page, "Libera il nome").click();
    await expect(page.getByText("2 su 3 entrati")).toBeVisible();
    expect(chiamateA(chiamate, "release_member")[0].corpo).toEqual({ p_member_id: "m-giulia" });
  });
  test("se il database non lo permette mostra il suo messaggio", async ({ page, context }) => {
    await apri(page, context, { rpc: { release_member: { errore: "Solo l'organizzatore può liberare un nome." } } });
    await pulsante(page, "Opzioni per Giulia Bianchi").click();
    await pulsante(page, "Libera il nome").click();
    await expect(page.getByText("Solo l'organizzatore può liberare un nome.")).toBeVisible();
  });
  test("chi non è entrato si toglie dalla lista", async ({ page, context }) => {
    const { chiamate } = await apri(page, context, { membri: [...TUTTI(), { id: "m-sara", display_name: "Sara Neri", user_id: null }] });
    await pulsante(page, "Opzioni per Sara Neri").click();
    await expect(pulsante(page, "Libera il nome")).toHaveCount(0);
    await pulsante(page, "Togli dalla lista").click();
    await expect(page.getByText("Sara Neri")).toHaveCount(0);
    expect(richiesteA(chiamate, "group_members", "DELETE")[0].url).toContain("id=eq.m-sara");
  });
  test("se togliere non riesce lo dice", async ({ page, context }) => {
    await apri(page, context, { membri: [...TUTTI(), { id: "m-sara", display_name: "Sara Neri", user_id: null }], tabelle: { group_members: { DELETE: { errore: "boom" } } } });
    await pulsante(page, "Opzioni per Sara Neri").click();
    await pulsante(page, "Togli dalla lista").click();
    await expect(page.getByText("Non sono riuscito a toglierlo.")).toBeVisible();
  });
  test("si aggiunge una persona con il tasto + (spento a campo vuoto) e con Invio", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await expect(pulsante(page, "Aggiungi la persona")).toBeDisabled();
    await page.getByLabel("Aggiungi una persona").fill("Sara Neri");
    await pulsante(page, "Aggiungi la persona").click();
    await expect(page.getByText("Sara Neri")).toBeVisible();
    await expect(page.getByLabel("Aggiungi una persona")).toHaveValue("");
    await page.getByLabel("Aggiungi una persona").fill("Luca Gallo");
    await page.getByLabel("Aggiungi una persona").press("Enter");
    await expect(page.getByText("Luca Gallo")).toBeVisible();
    expect(richiesteA(chiamate, "group_members", "POST").map((c) => c.corpo)).toEqual([
      { group_id: ID, display_name: "Sara Neri" },
      { group_id: ID, display_name: "Luca Gallo" },
    ]);
  });
  test("un nome uguale a uno già in lista dà un messaggio chiaro", async ({ page, context }) => {
    await apri(page, context, { tabelle: { group_members: { GET: TUTTI(), POST: { errore: 'duplicate key value violates unique constraint "group_members_group_name_uidx"' } } } });
    await page.getByLabel("Aggiungi una persona").fill("Giulia Bianchi");
    await pulsante(page, "Aggiungi la persona").click();
    await expect(page.getByText('"Giulia Bianchi" è già nella lista.')).toBeVisible();
  });
  test("sito pieno, gruppo pieno e altri errori hanno ognuno il suo messaggio", async ({ page, context }) => {
    for (const [dal_db, atteso] of [
      ["Il sito è al completo: non c'è posto per un'altra persona", "Il sito è quasi al completo: non c'è posto per un'altra persona, quindi non potrebbe entrare nel gruppo."],
      ["Il gruppo è al completo (massimo 50 persone)", "Il gruppo è al completo (massimo 50 persone)."],
      ["boom", "Non sono riuscito ad aggiungerlo."],
    ]) {
      await apri(page, context, { tabelle: { group_members: { GET: TUTTI(), POST: { errore: dal_db } } } });
      await page.getByLabel("Aggiungi una persona").fill("Sara Neri");
      await pulsante(page, "Aggiungi la persona").click();
      await expect(page.getByText(atteso)).toBeVisible();
    }
  });
  test("dopo l'estrazione non si aggiungono né si liberano persone", async ({ page, context }) => {
    await apri(page, context, { gruppo: { status: "estratto" } });
    await expect(page.getByLabel("Aggiungi una persona")).toHaveCount(0);
    await expect(pulsante(page, "Opzioni per Giulia Bianchi")).toBeDisabled();
  });
});

test.describe("estrazione", () => {
  test("con meno di 3 persone dice 'Servono almeno 3 persone' e il tasto è spento", async ({ page, context }) => {
    await apri(page, context, { membri: TUTTI().slice(0, 2) });
    await expect(page.getByText("Servono almeno 3 persone.")).toBeVisible();
    await expect(pulsante(page, "Fai l'estrazione")).toBeDisabled();
  });
  test("se manca qualcuno dice chi (singolare e plurale) e il tasto è spento", async ({ page, context }) => {
    await apri(page, context, { membri: [...TUTTI(), { id: "m-sara", display_name: "Sara Neri", user_id: null }] });
    await expect(page.getByText("Manca Sara. Quando entrano tutti potrai fare l'estrazione.")).toBeVisible();
    await expect(pulsante(page, "Fai l'estrazione")).toBeDisabled();
    await apri(page, context, { membri: [...TUTTI(), { id: "m-sara", display_name: "Sara Neri", user_id: null }, { id: "m-luca", display_name: "Luca Gallo", user_id: null }] });
    await expect(page.getByText("Mancano Sara, Luca. Quando entrano tutti potrai fare l'estrazione.")).toBeVisible();
  });
  test("con tutti dentro il tasto è acceso; chiede conferma e, se si rifiuta, non estrae", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await expect(page.getByText("Ci sono tutti! Dopo l'estrazione nessuno potrà più entrare (a meno di rifarla).")).toBeVisible();
    let domanda = "";
    page.once("dialog", (d) => { domanda = d.message(); void d.dismiss(); });
    await pulsante(page, "Fai l'estrazione").click();
    await expect.poll(() => domanda).toContain("Fare l'estrazione adesso?");
    expect(chiamateA(chiamate, "run_draw")).toHaveLength(0);
  });
  test("confermando estrae e porta alla pagina del gruppo", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    page.once("dialog", (d) => void d.accept());
    await pulsante(page, "Fai l'estrazione").click();
    await page.waitForURL(new RegExp(`/gruppo/${ID}$`), { timeout: 15_000 });
    expect(chiamateA(chiamate, "run_draw")[0].corpo).toEqual({ p_group_id: ID });
  });
  test("se il database rifiuta (es. catena impossibile) mostra il suo messaggio e resta qui", async ({ page, context }) => {
    await apri(page, context, { rpc: { run_draw: { errore: "Con queste esclusioni non si trova una catena valida. Prova a toglierne qualcuna." } } });
    page.once("dialog", (d) => void d.accept());
    await pulsante(page, "Fai l'estrazione").click();
    await expect(page.getByText("Con queste esclusioni non si trova una catena valida.")).toBeVisible();
    expect(page.url()).toContain("/organizza");
  });
  test("dopo l'estrazione dice 'Fatta!' e non c'è più il tasto per estrarre", async ({ page, context }) => {
    await apri(page, context, { gruppo: { status: "estratto" } });
    await expect(page.getByText("Fatta! Ognuno trova la sua busta nella pagina del gruppo.")).toBeVisible();
    await expect(pulsante(page, "Fai l'estrazione")).toHaveCount(0);
    await expect(pulsante(page, "L'abbiamo già fatta noi")).toHaveCount(0);
  });
});

test.describe("rifare l'estrazione", () => {
  test("c'è fino al giorno dello scambio compreso, e non dopo", async ({ page, context }) => {
    await apri(page, context, { gruppo: { status: "estratto", exchange_date: traGiorni(5) } });
    await expect(pulsante(page, "Rifai l'estrazione")).toBeVisible();
    await apri(page, context, { gruppo: { status: "estratto", exchange_date: traGiorni(0) } });
    await expect(pulsante(page, "Rifai l'estrazione")).toBeVisible();
    await apri(page, context, { gruppo: { status: "estratto", exchange_date: traGiorni(-1) } });
    await expect(pulsante(page, "Rifai l'estrazione")).toHaveCount(0);
    await apri(page, context, { gruppo: { status: "estratto", exchange_date: null } });
    await expect(pulsante(page, "Rifai l'estrazione")).toBeVisible();
  });
  test("non c'è prima dell'estrazione", async ({ page, context }) => {
    await apri(page, context);
    await expect(pulsante(page, "Rifai l'estrazione")).toHaveCount(0);
  });
  test("il pop-up spiega cosa succede e 'Lascia com'è' non fa niente", async ({ page, context }) => {
    const { chiamate } = await apri(page, context, { gruppo: { status: "estratto" } });
    await pulsante(page, "Rifai l'estrazione").click();
    await expect(page.getByText("Rifare l'estrazione?")).toBeVisible();
    await expect(page.getByText("La Santa Chat si svuota")).toBeVisible();
    await expect(page.getByText("I doni ricevuti restano a tutti.")).toBeVisible();
    await pulsante(page, "Lascia com'è").click();
    await expect(page.getByText("Rifare l'estrazione?")).toHaveCount(0);
    expect(chiamateA(chiamate, "rifai_estrazione")).toHaveLength(0);
  });
  test("'Sì, rifacciamola' rifà l'estrazione e il gruppo torna in attesa", async ({ page, context }) => {
    const { chiamate } = await apri(page, context, { gruppo: { status: "estratto" } });
    await pulsante(page, "Rifai l'estrazione").click();
    await pulsante(page, "Sì, rifacciamola").click();
    await expect(page.getByText("Rifare l'estrazione?")).toHaveCount(0);
    await expect(pulsante(page, "Fai l'estrazione")).toBeVisible();
    expect(chiamateA(chiamate, "rifai_estrazione")[0].corpo).toEqual({ p_group_id: ID });
  });
  test("se il database rifiuta mostra il messaggio dentro il pop-up e il pop-up resta aperto", async ({ page, context }) => {
    await apri(page, context, { gruppo: { status: "estratto" }, rpc: { rifai_estrazione: { errore: "Lo scambio è già passato: l'estrazione non si può più rifare." } } });
    await pulsante(page, "Rifai l'estrazione").click();
    await pulsante(page, "Sì, rifacciamola").click();
    await expect(page.getByText("Lo scambio è già passato: l'estrazione non si può più rifare.")).toBeVisible();
    await expect(page.getByText("Rifare l'estrazione?")).toBeVisible();
  });
});

test.describe("estrazione fatta fuori dal sito", () => {
  test("'L'abbiamo già fatta noi' attiva la modalità e cambia il riquadro", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await pulsante(page, "L'abbiamo già fatta noi").click();
    await expect(page.getByRole("heading", { name: "Estrazione già fatta" })).toBeVisible();
    await expect(page.getByText("Ognuno, dalla pagina del gruppo, indica a chi fa il regalo (anche tu).")).toBeVisible();
    expect(chiamateA(chiamate, "imposta_estrazione_fatta")[0].corpo).toEqual({ p_group_id: ID, p_attiva: true });
    await expect(pulsante(page, "Fai l'estrazione")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Chi non deve pescarsi" })).toHaveCount(0);
  });
  test("'No, fatela fare al sito' torna alla modalità normale", async ({ page, context }) => {
    const { chiamate } = await apri(page, context, { gruppo: { estrazione_fatta: true } });
    await pulsante(page, "No, fatela fare al sito").click();
    await expect(pulsante(page, "Fai l'estrazione")).toBeVisible();
    expect(chiamateA(chiamate, "imposta_estrazione_fatta")[0].corpo).toEqual({ p_group_id: ID, p_attiva: false });
  });
  test("se qualcuno ha già indicato la sua persona il database non lo permette e il messaggio si vede", async ({ page, context }) => {
    await apri(page, context, { rpc: { imposta_estrazione_fatta: { errore: "Non si può più cambiare: qualcuno ha già indicato la sua persona." } } });
    await pulsante(page, "L'abbiamo già fatta noi").click();
    await expect(page.getByText("Non si può più cambiare: qualcuno ha già indicato la sua persona.")).toBeVisible();
  });
  test("a estrazione già completata dice che hanno indicato tutti, senza il tasto per tornare indietro", async ({ page, context }) => {
    await apri(page, context, { gruppo: { estrazione_fatta: true, status: "estratto" } });
    await expect(page.getByText("Hanno indicato tutti la loro persona: ognuno trova la sua busta nella pagina del gruppo.")).toBeVisible();
    await expect(pulsante(page, "No, fatela fare al sito")).toHaveCount(0);
  });
});

test.describe("chi non deve pescarsi", () => {
  const aggiungiPrima = async (page: Page) => pulsante(page, "Aggiungi").click();

  test("senza esclusioni c'è il riquadro con 'Aggiungi'; il tasto per togliere è spento", async ({ page, context }) => {
    await apri(page, context);
    await expect(page.getByRole("heading", { name: "Chi non deve pescarsi" })).toBeVisible();
    await expect(pulsante(page, "Togli una coppia")).toBeDisabled();
  });
  test("si aggiunge una coppia toccando due persone: si salva da sola, in ordine, con il motivo", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await aggiungiPrima(page);
    await expect(page.getByRole("radio", { name: /Si amano/ })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByText("Tocca la prima persona")).toBeVisible();
    await pulsante(page, "Marco Verdi").click();
    await expect(page.getByText(/E l'altra persona\? Si salva da sola\./)).toBeVisible();
    await pulsante(page, "Giulia Bianchi").click();
    await expect(page.getByText("💞 Giulia e Marco si amano")).toBeVisible();
    expect(richiesteA(chiamate, "exclusions", "POST")[0].corpo).toEqual({ group_id: ID, member_a: "m-giulia", member_b: "m-marco", reason: "coppia" });
  });
  test("chi è già in coppia sparisce dalla scelta di 'si amano'", async ({ page, context }) => {
    await apri(page, context, { esclusioni: [{ member_a: "m-giulia", member_b: "m-marco", reason: "coppia" }] });
    await aggiungiPrima(page);
    await expect(pulsante(page, "Giulia Bianchi")).toHaveCount(0);
    await expect(pulsante(page, "Marco Verdi")).toHaveCount(0);
    await expect(pulsante(page, "Marzia Rossi")).toBeVisible();
  });
  test("'si odiano' vale nei due versi; 'già regalato' solo da chi ha regalato a chi, nell'ordine toccato", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await aggiungiPrima(page);
    await page.getByRole("radio", { name: /Si odiano/ }).click();
    await pulsante(page, "Marco Verdi").click();
    await pulsante(page, "Giulia Bianchi").click();
    await page.getByRole("radio", { name: /Già regalato negli anni scorsi/ }).click();
    await expect(page.getByText("Chi ha fatto il regalo?")).toBeVisible();
    await pulsante(page, "Marco Verdi").click();
    await expect(page.getByText(/A chi l'ha fatto Marco\?/)).toBeVisible();
    await pulsante(page, "Giulia Bianchi").click();
    await expect.poll(() => richiesteA(chiamate, "exclusions", "POST").length).toBe(2); // la seconda può essere ancora in viaggio
    const corpi = richiesteA(chiamate, "exclusions", "POST").map((c) => c.corpo);
    expect(corpi).toEqual([
      { group_id: ID, member_a: "m-giulia", member_b: "m-marco", reason: "odio" }, // ordinata
      { group_id: ID, member_a: "m-marco", member_b: "m-giulia", reason: "anno_scorso" }, // nel verso toccato
    ]);
  });
  test("toccando di nuovo la prima persona si può cambiare idea; 'Ho finito' chiude", async ({ page, context }) => {
    await apri(page, context);
    await aggiungiPrima(page);
    await pulsante(page, "Marco Verdi").click();
    await page.getByTitle("Tocca per cambiarla").click();
    await expect(page.getByText("Tocca la prima persona")).toBeVisible();
    await pulsante(page, "Ho finito").click();
    await expect(page.getByRole("radio")).toHaveCount(0);
  });
  test("una coppia già presente: il database dice 'C'è già.' e il sito lo mostra", async ({ page, context }) => {
    await apri(page, context, { tabelle: { exclusions: { GET: [], POST: { errore: "duplicate", codice: "23505" } } } });
    await aggiungiPrima(page);
    await pulsante(page, "Marco Verdi").click();
    await pulsante(page, "Giulia Bianchi").click();
    await expect(page.getByText("C'è già.")).toBeVisible();
  });
  test("un altro errore del database dà un messaggio generico", async ({ page, context }) => {
    await apri(page, context, { tabelle: { exclusions: { GET: [], POST: { errore: "boom", codice: "XX000" } } } });
    await aggiungiPrima(page);
    await pulsante(page, "Marco Verdi").click();
    await pulsante(page, "Giulia Bianchi").click();
    await expect(page.getByText("Non sono riuscito a salvarla.")).toBeVisible();
  });
  test("si toglie una coppia: modalità 'Tocca quella da togliere', poi la richiesta giusta", async ({ page, context }) => {
    const { chiamate } = await apri(page, context, { esclusioni: [{ member_a: "m-giulia", member_b: "m-marco", reason: "coppia" }] });
    await expect(page.getByText("💞 Giulia e Marco si amano")).toBeVisible();
    await pulsante(page, "Togli una coppia").click();
    await expect(page.getByText("Tocca quella da togliere.")).toBeVisible();
    await page.getByRole("button", { name: /Togli 💞 Giulia e Marco si amano/ }).click();
    await expect(page.getByText("💞 Giulia e Marco si amano")).toHaveCount(0);
    const url = richiesteA(chiamate, "exclusions", "DELETE")[0].url;
    for (const pezzo of [`group_id=eq.${ID}`, "member_a=eq.m-giulia", "member_b=eq.m-marco", "reason=eq.coppia"]) expect(url).toContain(pezzo);
  });
  test("con esclusioni che rendono l'estrazione impossibile avvisa subito", async ({ page, context }) => {
    await apri(page, context, {
      esclusioni: [
        { member_a: "m-giulia", member_b: "m-marco", reason: "odio" },
        { member_a: "m-giulia", member_b: "m-org", reason: "odio" },
        { member_a: "m-marco", member_b: "m-org", reason: "odio" },
      ],
    });
    await expect(page.getByRole("alert").filter({ hasText: "l'estrazione è impossibile" })).toBeVisible();
  });
  test("con esclusioni possibili non avvisa", async ({ page, context }) => {
    await apri(page, context, { esclusioni: [{ member_a: "m-giulia", member_b: "m-marco", reason: "coppia" }] });
    await expect(page.getByText("l'estrazione è impossibile")).toHaveCount(0);
  });
  test("dopo l'estrazione le esclusioni si vedono ma non si cambiano", async ({ page, context }) => {
    await apri(page, context, { gruppo: { status: "estratto" }, esclusioni: [{ member_a: "m-giulia", member_b: "m-marco", reason: "coppia" }] });
    await expect(page.getByText("💞 Giulia e Marco si amano")).toBeVisible();
    await expect(pulsante(page, "Aggiungi")).toHaveCount(0);
    await expect(pulsante(page, "Togli una coppia")).toHaveCount(0);
  });
});
