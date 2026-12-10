import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { entraComeUtente } from "./accesso";
import { chiamateA, simulaSupabase, type Risposta } from "./supabase-finto";

// Pagina dei mini giochi: l'organizzatore li avvia (la sezione si apre per tutti, il primo gioco parte alla mezzanotte),
// gli altri aspettano. La data dello scambio non c'entra. Database finto: niente di vero viene toccato.
const ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ORG = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ALTRO = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const GIORNO = 86_400_000;

const giochiAvviati = () => {
  const mezzanotte = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Rome" }) + "T00:00:00Z").getTime() + GIORNO;
  return {
    attivi: true,
    ora_server: new Date().toISOString(),
    mio_member_id: "m-org",
    giochi: Array.from({ length: 25 }, (_, i) => ({
      n: i + 1, stato: "bloccato", apre_alle: new Date(mezzanotte + i * GIORNO).toISOString(), chiude_alle: new Date(mezzanotte + (i + 1) * GIORNO).toISOString(),
      miei_tentativi: 0, deciso: false, vincitore_member_id: null,
    })),
  };
};
const giochiNonAvviati = { attivi: false, ora_server: new Date().toISOString(), mio_member_id: "m-org", giochi: [] };

async function apri(page: Page, context: BrowserContext, o: { utente?: string; avviati?: boolean; persi?: number; rpc?: Record<string, Risposta | ((c: unknown) => Risposta)> } = {}) {
  const stato = { avviati: o.avviati ?? false };
  await entraComeUtente(page, context, { utente: o.utente ?? ORG, gruppo: { id: ID, name: "Amici di prova", invite_code: "inv-prova" }, mioMembro: "m-org" });
  const chiamate = await simulaSupabase(page, {
    rpc: {
      get_giochi: () => (stato.avviati ? giochiAvviati() : giochiNonAvviati),
      stella_luminosa: { pronta: false, messa: false },
      giochi_persi_avvio: o.persi ?? 0,
      avvia_giochi: () => { stato.avviati = true; return null; },
      ...o.rpc,
    },
    tabelle: {
      groups: { GET: [{ name: "Amici di prova", organizer_id: ORG, exchange_date: null }] },
      group_members: { GET: [{ id: "m-org", display_name: "Marzia Rossi", user_id: ORG }] },
      profiles: { GET: [] },
    },
  });
  await page.goto(`/gruppo/${ID}/giochi`);
  return chiamate;
}
const tasto = (page: Page, nome: string) => page.getByRole("button", { name: nome, exact: true });

test.describe("giochi non ancora avviati", () => {
  test("chi non organizza vede che li avvia l'organizzatore, senza tasto", async ({ page, context }) => {
    await apri(page, context, { utente: ALTRO });
    await expect(page.getByText("Li avvia l'organizzatore, quando vuole")).toBeVisible();
    await expect(tasto(page, "Avvia i mini giochi")).toHaveCount(0);
  });
  test("l'organizzatore vede il tasto; non si avvia finché non conferma", async ({ page, context }) => {
    const c = await apri(page, context);
    await tasto(page, "Avvia i mini giochi").click();
    await expect(page.getByText("Avviare i mini giochi?")).toBeVisible();
    await expect(page.getByText(/Il primo gioco parte alla mezzanotte/)).toBeVisible();
    expect(chiamateA(c, "avvia_giochi")).toHaveLength(0);
    await tasto(page, "Non ancora").click();
    await expect(page.getByText("Avviare i mini giochi?")).toHaveCount(0);
    expect(chiamateA(c, "avvia_giochi")).toHaveLength(0);
  });
  test("lontano dalla chiusura del sito il pop-up non avvisa di giochi persi", async ({ page, context }) => {
    await apri(page, context, { persi: 0 });
    await tasto(page, "Avvia i mini giochi").click();
    await expect(tasto(page, "Sì, avvia")).toBeEnabled();
    await expect(page.getByText(/Il sito sta per chiudere/)).toHaveCount(0);
  });
  test("a ridosso della chiusura del sito il pop-up dice quanti giochi non si riusciranno a giocare", async ({ page, context }) => {
    await apri(page, context, { persi: 11 });
    await tasto(page, "Avvia i mini giochi").click();
    await expect(page.getByText("Il sito sta per chiudere: 11 giochi su 25 non riusciranno a essere giocati, e con loro i doni in palio.")).toBeVisible();
  });
  test("con 1 solo gioco perso il testo è al singolare", async ({ page, context }) => {
    await apri(page, context, { persi: 1 });
    await tasto(page, "Avvia i mini giochi").click();
    await expect(page.getByText("Il sito sta per chiudere: 1 gioco su 25 non riuscirà a essere giocato, e con lui i doni in palio.")).toBeVisible();
  });
  test("«Sì, avvia» chiama il database una volta sola e la sezione si apre con il calendario", async ({ page, context }) => {
    const c = await apri(page, context);
    await tasto(page, "Avvia i mini giochi").click();
    await tasto(page, "Sì, avvia").click();
    await expect.poll(() => chiamateA(c, "avvia_giochi").length).toBe(1);
    expect(chiamateA(c, "avvia_giochi")[0].corpo).toEqual({ p_group: ID });
    await expect(page.getByText("I giochi non sono ancora partiti")).toHaveCount(0);
    await expect(page.getByText("Sono arrivati i mini giochi!")).toBeVisible();
  });
  test("se il database rifiuta l'avvio lo dice e la sezione resta chiusa", async ({ page, context }) => {
    await apri(page, context, { rpc: { avvia_giochi: { errore: "Non va" } } });
    await tasto(page, "Avvia i mini giochi").click();
    await tasto(page, "Sì, avvia").click();
    await expect(page.getByText("Non sono riuscito ad avviarli. Riprova.")).toBeVisible();
    await expect(page.getByText("Avviare i mini giochi?")).toBeVisible();
  });
});

test.describe("giochi avviati", () => {
  test("per tutti c'è il calendario, e nessun tasto per avviarli di nuovo", async ({ page, context }) => {
    await apri(page, context, { avviati: true });
    await expect(page.getByText("Sono arrivati i mini giochi!")).toBeVisible();
    await expect(tasto(page, "Avvia i mini giochi")).toHaveCount(0);
    await expect(page.getByText("I giochi non sono ancora partiti")).toHaveCount(0);
  });
  test("la pagina non parla più di scambio", async ({ page, context }) => {
    await apri(page, context, { avviati: true });
    await expect(page.getByText(/scambio/i)).toHaveCount(0);
  });
});
