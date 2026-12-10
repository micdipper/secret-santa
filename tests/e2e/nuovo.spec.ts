import { expect, test, type Page, type Route } from "@playwright/test";
import { POSTI_OK, SESSIONE, chiamateA, richiesteAccesso, simulaSupabase, type Chiamata } from "./supabase-finto";

// "Crea un gruppo": la prima cosa che fa l'organizzatore. Il database è finto (risposte fisse): niente accessi né gruppi veri.
const GRUPPO = "55555555-5555-4555-8555-555555555555";
const SESSIONE_OK = (route: Route) =>
  route.fulfill({ status: 200, json: SESSIONE("66666666-6666-4666-8666-666666666666") });

// Apre la pagina e aspetta che i posti del sito siano arrivati: i controlli sul numero di persone li usano.
async function apriNuovo(page: Page) {
  const posti = page.waitForResponse(/rest\/v1\/rpc\/posti_sito/);
  await page.goto("/nuovo");
  await (await posti).finished();
}

async function aggiungi(page: Page, nomi: string[]) {
  for (const n of nomi) {
    await page.getByLabel("Aggiungi una persona").fill(n);
    await page.getByRole("button", { name: "Aggiungi la persona" }).click();
  }
}
async function compila(page: Page, { nome = "Natale 2026", mio = "Marzia Rossi", altri = ["Giulia Bianchi", "Marco Verdi"], password = "password-lunga-ok" } = {}) {
  if (nome) await page.getByLabel("Come si chiama?").fill(nome);
  if (mio) await page.getByLabel("Il tuo nome").fill(mio);
  if (password) await page.getByLabel("Scegli una password").fill(password);
  await aggiungi(page, altri);
}
const crea = (page: Page) => page.getByRole("button", { name: "Crea il gruppo" }).click();
const senzaRete = (c: Chiamata[]) => expect([...richiesteAccesso(c), ...chiamateA(c, "create_group")]).toEqual([]);

test.describe("controlli prima di creare (nessuna richiesta al database)", () => {
  test("il modulo vuoto chiede prima il nome del gruppo", async ({ page }) => {
    const c = await simulaSupabase(page, { rpc: { posti_sito: POSTI_OK } });
    await page.goto("/nuovo");
    await crea(page);
    await expect(page.getByText("Dai un nome al gruppo.")).toBeVisible();
    senzaRete(c);
  });
  test("poi il tuo nome, poi almeno altre 2 persone, poi la password", async ({ page }) => {
    const c = await simulaSupabase(page, { rpc: { posti_sito: POSTI_OK } });
    await page.goto("/nuovo");
    await page.getByLabel("Come si chiama?").fill("Natale");
    await crea(page);
    await expect(page.getByText("Scrivi il tuo nome.")).toBeVisible();
    await page.getByLabel("Il tuo nome").fill("Marzia");
    await crea(page);
    await expect(page.getByText("Servono almeno altre 2 persone oltre a te.")).toBeVisible();
    await aggiungi(page, ["Giulia"]);
    await crea(page);
    await expect(page.getByText("Servono almeno altre 2 persone oltre a te.")).toBeVisible();
    await aggiungi(page, ["Marco"]);
    await crea(page);
    await expect(page.getByText("La password deve avere almeno 8 caratteri.")).toBeVisible();
    await page.getByLabel("Scegli una password").fill("1234567");
    await crea(page);
    await expect(page.getByText("La password deve avere almeno 8 caratteri.")).toBeVisible();
    senzaRete(c);
  });
  test("password di oltre 72 byte rifiutata", async ({ page }) => {
    const c = await simulaSupabase(page, { rpc: { posti_sito: POSTI_OK } });
    await page.goto("/nuovo");
    await compila(page, { password: "x".repeat(73) });
    await crea(page);
    await expect(page.getByText("troppo lunga")).toBeVisible();
    senzaRete(c);
  });
  test("un giorno dello scambio già passato è rifiutato", async ({ page }) => {
    const c = await simulaSupabase(page, { rpc: { posti_sito: POSTI_OK } });
    await page.goto("/nuovo");
    await compila(page);
    await page.getByLabel("Giorno dello scambio").fill("2020-01-01");
    await crea(page);
    await expect(page.getByText("Il giorno dello scambio è già passato")).toBeVisible();
    senzaRete(c);
  });
});

test.describe("elenco dei partecipanti", () => {
  test("si aggiungono e si tolgono nomi, e il conteggio include te", async ({ page }) => {
    await simulaSupabase(page, { rpc: { posti_sito: POSTI_OK } });
    await page.goto("/nuovo");
    await page.getByLabel("Il tuo nome").fill("Marzia");
    await expect(page.getByText("Nessuno ancora.")).toBeVisible();
    await aggiungi(page, ["Giulia", "Marco", "Sara"]);
    await expect(page.getByText("4 persone, te compreso.")).toBeVisible();
    await page.getByRole("button", { name: "Togli Marco" }).click();
    await expect(page.getByText("3 persone, te compreso.")).toBeVisible();
    await expect(page.getByText("Marco", { exact: true })).toHaveCount(0);
  });
  test("il tasto + è spento finché il campo è vuoto", async ({ page }) => {
    await simulaSupabase(page, { rpc: { posti_sito: POSTI_OK } });
    await page.goto("/nuovo");
    await expect(page.getByRole("button", { name: "Aggiungi la persona" })).toBeDisabled();
    await page.getByLabel("Aggiungi una persona").fill("Giulia");
    await expect(page.getByRole("button", { name: "Aggiungi la persona" })).toBeEnabled();
  });
  test("un nome già in lista (anche in maiuscolo, anche il tuo) è rifiutato", async ({ page }) => {
    await simulaSupabase(page, { rpc: { posti_sito: POSTI_OK } });
    await page.goto("/nuovo");
    await page.getByLabel("Il tuo nome").fill("Marzia");
    await aggiungi(page, ["Giulia", "GIULIA"]);
    await expect(page.getByText('"GIULIA" è già nella lista.')).toBeVisible();
    await aggiungi(page, ["marzia"]);
    await expect(page.getByText('"marzia" è già nella lista.')).toBeVisible();
    await expect(page.getByText("2 persone, te compreso.")).toBeVisible();
  });
  test("il gruppo non supera il massimo di persone dato dal sito", async ({ page }) => {
    await simulaSupabase(page, { rpc: { posti_sito: { ...POSTI_OK, persone_per_gruppo: 3 } } });
    await apriNuovo(page);
    await page.getByLabel("Il tuo nome").fill("Marzia");
    await aggiungi(page, ["Giulia", "Marco", "Sara"]);
    await expect(page.locator("p[role=alert]")).toHaveText("Il gruppo è al completo: al massimo 3 persone, te compreso.");
    await expect(page.getByText(/^3 persone, te compreso\. Il −/)).toBeVisible(); // il quarto nome non è stato aggiunto
  });
  test("se il sito ha pochi posti lo dice e non fa aggiungere oltre", async ({ page }) => {
    await simulaSupabase(page, { rpc: { posti_sito: { ...POSTI_OK, posti_liberi: 3 } } });
    await apriNuovo(page);
    await page.getByLabel("Il tuo nome").fill("Marzia");
    await aggiungi(page, ["Giulia", "Marco", "Sara"]);
    await expect(page.getByText("Il sito è quasi al completo")).toBeVisible();
    await expect(page.getByText("Sul sito restano 0 posti per altre persone.")).toBeVisible();
  });
});

test.describe("budget", () => {
  test("il − si spegne a 5 euro e il + non ha limiti", async ({ page }) => {
    await simulaSupabase(page, { rpc: { posti_sito: POSTI_OK } });
    await page.goto("/nuovo");
    const meno = page.getByRole("button", { name: "Diminuisci il budget" });
    for (let i = 0; i < 5; i++) await meno.click(); // 30 → 5
    await expect(meno).toBeDisabled();
    await page.getByRole("button", { name: "Aumenta il budget" }).click();
    await expect(meno).toBeEnabled();
  });
});

test.describe("quando il sito è pieno", () => {
  test("accessi finiti: messaggio e nessun accesso creato", async ({ page }) => {
    const c = await simulaSupabase(page, { rpc: { posti_sito: { ...POSTI_OK, accessi_pieni: true } } });
    await page.goto("/nuovo");
    await compila(page);
    await crea(page);
    await expect(page.getByText("Siamo al completo, riprova più tardi.")).toBeVisible();
    senzaRete(c);
  });
  test("pochi posti per le persone del gruppo: dice quanti ne restano", async ({ page }) => {
    const c = await simulaSupabase(page, { rpc: { posti_sito: POSTI_OK } });
    await page.goto("/nuovo");
    await compila(page, { altri: ["Giulia", "Marco", "Sara", "Luca"] });
    // nel frattempo il sito si riempie: all'invio i posti liberi sono meno di quelli che servono
    await page.unroute(/rest\/v1\/rpc\/posti_sito/);
    await page.route(/rest\/v1\/rpc\/posti_sito/, (route) => route.fulfill({ json: { ...POSTI_OK, posti_liberi: 4 } }));
    await crea(page);
    await expect(page.getByText("Il sito è quasi al completo: restano 4 posti. Togli qualche persona per creare il gruppo.")).toBeVisible();
    senzaRete(c);
  });
});

test.describe("data dello scambio troppo vicina (niente mini giochi)", () => {
  const traGiorni = (n: number) => new Date(Date.now() + n * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Europe/Rome" });

  test("con meno di 26 giorni compare l'avviso e non si crea niente finché non si conferma", async ({ page }) => {
    const c = await simulaSupabase(page, { rpc: { posti_sito: POSTI_OK } });
    await page.goto("/nuovo");
    await compila(page);
    await page.getByLabel("Giorno dello scambio").fill(traGiorni(3));
    await crea(page);
    await expect(page.getByText(/Con questa data perdete \d+ giochi/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Scegli un altro giorno" })).toBeVisible();
    senzaRete(c);
  });
  test("'Scegli un altro giorno' chiude l'avviso e porta sul campo della data", async ({ page }) => {
    await simulaSupabase(page, { rpc: { posti_sito: POSTI_OK } });
    await page.goto("/nuovo");
    await compila(page);
    await page.getByLabel("Giorno dello scambio").fill(traGiorni(3));
    await crea(page);
    await page.getByRole("button", { name: "Scegli un altro giorno" }).click();
    await expect(page.getByText(/Con questa data perdete \d+ giochi/)).toHaveCount(0);
    await expect(page.getByLabel("Giorno dello scambio")).toBeFocused();
  });
  test("con 26 giorni o più non compare nessun avviso", async ({ page }) => {
    await simulaSupabase(page, { rpc: { posti_sito: POSTI_OK }, accesso: SESSIONE_OK });
    await page.goto("/nuovo");
    await compila(page);
    await page.getByLabel("Giorno dello scambio").fill(traGiorni(26));
    await crea(page);
    await expect(page.getByText(/Con questa data perdete \d+ giochi/)).toHaveCount(0);
  });
  test("'Confermo questa data' crea il gruppo con quella data", async ({ page }) => {
    const data = traGiorni(3);
    const c = await simulaSupabase(page, {
      rpc: { posti_sito: POSTI_OK, create_group: [{ group_id: GRUPPO, invite_code: "abc" }], save_avatar: null },
      accesso: SESSIONE_OK,
    });
    await page.goto("/nuovo");
    await compila(page);
    await page.getByLabel("Giorno dello scambio").fill(data);
    await crea(page);
    await page.getByRole("button", { name: "Confermo questa data" }).click();
    await page.waitForURL(new RegExp(`/gruppo/${GRUPPO}/sicurezza`), { timeout: 15_000 });
    expect(chiamateA(c, "create_group")[0].corpo).toMatchObject({ p_exchange_date: data });
  });
});

test.describe("creazione riuscita e errori del database", () => {
  test("crea l'accesso, il gruppo, il personaggio e porta al codice di recupero, poi al sondaggio", async ({ page }) => {
    const c = await simulaSupabase(page, {
      rpc: { posti_sito: POSTI_OK, create_group: [{ group_id: GRUPPO, invite_code: "abc" }], save_avatar: null },
      accesso: SESSIONE_OK,
    });
    await page.goto("/nuovo");
    await compila(page, { nome: "Natale 2026", mio: "Marzia Rossi", altri: ["Giulia Bianchi", "Marco Verdi"] });
    await page.getByLabel("Tema (facoltativo)").fill("Regali fatti a mano");
    await crea(page);
    await page.waitForURL(new RegExp(`/gruppo/${GRUPPO}/sicurezza\\?nuovo=1&avanti=`), { timeout: 15_000 });
    expect(decodeURIComponent(page.url())).toContain(`avanti=/gruppo/${GRUPPO}/sondaggio?nuovo=1`);
    expect(chiamateA(c, "create_group")[0].corpo).toEqual({
      p_name: "Natale 2026",
      p_budget_eur: 30,
      p_exchange_date: null,
      p_theme: "Regali fatti a mano",
      p_my_name: "Marzia Rossi",
      p_my_avatar: null,
      p_other_names: ["Giulia Bianchi", "Marco Verdi"],
    });
    expect(chiamateA(c, "save_avatar")).toHaveLength(1);
    expect(chiamateA(c, "imposta_estrazione_fatta")).toHaveLength(0);
    const signup = richiesteAccesso(c).find((x) => x.url.includes("/signup"))!;
    expect(JSON.parse(String(signup.corpo)).email).toMatch(/^[0-9a-f-]{36}@users\.secretsanta\.local$/);
    expect(JSON.parse(String(signup.corpo)).password).toBe("password-lunga-ok");
  });
  test("con 'Abbiamo già fatto l'estrazione' lo comunica al database dopo aver creato il gruppo", async ({ page }) => {
    const c = await simulaSupabase(page, {
      rpc: { posti_sito: POSTI_OK, create_group: [{ group_id: GRUPPO, invite_code: "abc" }], save_avatar: null, imposta_estrazione_fatta: null },
      accesso: SESSIONE_OK,
    });
    await page.goto("/nuovo");
    await compila(page);
    const interruttore = page.getByRole("switch");
    await expect(interruttore).toHaveAttribute("aria-checked", "false");
    await interruttore.click();
    await expect(interruttore).toHaveAttribute("aria-checked", "true");
    await crea(page);
    await page.waitForURL(new RegExp(`/gruppo/${GRUPPO}/sicurezza`), { timeout: 15_000 });
    expect(chiamateA(c, "imposta_estrazione_fatta")[0].corpo).toEqual({ p_group_id: GRUPPO, p_attiva: true });
  });
  test("due nomi uguali nel database: messaggio chiaro", async ({ page }) => {
    await simulaSupabase(page, { rpc: { posti_sito: POSTI_OK, create_group: { errore: 'duplicate key value violates unique constraint "group_members_group_name_uidx"' } }, accesso: SESSIONE_OK });
    await page.goto("/nuovo");
    await compila(page);
    await crea(page);
    await expect(page.getByText("Ci sono due nomi uguali nella lista")).toBeVisible();
    expect(page.url()).toContain("/nuovo");
  });
  test("gruppo al completo per il database: il messaggio del database con l'invito a togliere persone", async ({ page }) => {
    await simulaSupabase(page, { rpc: { posti_sito: POSTI_OK, create_group: { errore: "Il gruppo è al completo (massimo 50 persone)" } }, accesso: SESSIONE_OK });
    await page.goto("/nuovo");
    await compila(page);
    await crea(page);
    await expect(page.getByText("Il gruppo è al completo (massimo 50 persone). Togli qualche persona e riprova.")).toBeVisible();
  });
  test("qualsiasi altro errore: messaggio generico e si resta nella pagina con i dati scritti", async ({ page }) => {
    await simulaSupabase(page, { rpc: { posti_sito: POSTI_OK, create_group: { errore: "boom", stato: 500 } }, accesso: SESSIONE_OK });
    await page.goto("/nuovo");
    await compila(page);
    await crea(page);
    await expect(page.getByText("Non sono riuscito a creare il gruppo. Riprova.")).toBeVisible();
    await expect(page.getByLabel("Come si chiama?")).toHaveValue("Natale 2026");
    expect(page.url()).toContain("/nuovo");
  });
  test("se l'accesso non si crea: messaggio chiaro e nessun gruppo", async ({ page }) => {
    const c = await simulaSupabase(page, {
      rpc: { posti_sito: POSTI_OK, create_group: [{ group_id: GRUPPO, invite_code: "abc" }] },
      accesso: (route) => route.fulfill({ status: 500, json: { error: "server_error", error_description: "boom" } }),
    });
    await page.goto("/nuovo");
    await compila(page);
    await crea(page);
    await expect(page.getByText("Non riesco a creare il tuo accesso. Riprova tra un momento.")).toBeVisible();
    expect(chiamateA(c, "create_group")).toEqual([]);
  });
});
