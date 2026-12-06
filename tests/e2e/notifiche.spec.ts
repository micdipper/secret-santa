import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { entraComeUtente } from "./accesso";
import { telefono } from "./telefono-finto";
import { chiamateA, simulaSupabase } from "./supabase-finto";

// Pagina "Notifiche" del gruppo. Il telefono (permessi, service worker, push) e il database sono finti.
const ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const IO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

async function apri(page: Page, context: BrowserContext, preferenze = { chat: true, novita: true, giochi: true, albero: true, iscritto: false }) {
  await entraComeUtente(page, context, { utente: IO, gruppo: { id: ID, name: "Amici di prova", invite_code: "inv", status: "aperto" }, mioMembro: "m-io", tabelle: { group_members: [{ id: "m-io", group_id: ID, display_name: "Marzia Rossi", user_id: IO, envelope_opened_at: null, moodboard_items: [{ count: 0 }] }], profiles: [] } });
  const chiamate = await simulaSupabase(page, { rpc: { mie_preferenze_push: preferenze, registra_push: {}, togli_push: {}, salva_preferenze_push: {} } });
  await page.goto(`/gruppo/${ID}/notifiche`);
  return chiamate;
}

test.describe("pagina Notifiche", () => {
  test("su iPhone nel browser spiega di aggiungere il sito alla Home e non offre il tasto", async ({ page, context }) => {
    await telefono(page, { ios: true, home: false });
    await apri(page, context);
    await expect(page.getByText("Aggiungi alla schermata Home", { exact: false })).toBeVisible();
    await expect(page.getByRole("button", { name: "Attiva le notifiche" })).toHaveCount(0);
  });
  test("se il browser non ha le notifiche lo dice", async ({ page, context }) => {
    await telefono(page, { push: false });
    await apri(page, context);
    await expect(page.getByText("non supporta le notifiche")).toBeVisible();
  });
  test("con il permesso già negato spiega come riattivarle", async ({ page, context }) => {
    await telefono(page, { permesso: "denied" });
    await apri(page, context);
    await expect(page.getByText("Hai bloccato le notifiche")).toBeVisible();
  });
  test("tocco su «Attiva»: chiede il permesso, si iscrive una volta e mostra le scelte", async ({ page, context }) => {
    await telefono(page);
    const chiamate = await apri(page, context);
    await page.getByRole("button", { name: "Attiva le notifiche" }).click();
    await expect.poll(() => chiamateA(chiamate, "registra_push").length).toBe(1);
    const corpo = chiamateA(chiamate, "registra_push")[0].corpo as Record<string, string>;
    expect(corpo.p_endpoint).toBe("https://push.esempio.test/ep/nuovo-telefono-123456");
    expect(corpo.p_p256dh).toBe("P".repeat(30));
    await expect(page.getByRole("switch", { name: /Santa Chat/ })).toBeVisible();
    await expect(page.getByRole("switch")).toHaveCount(4);
  });
  test("se rifiuti il permesso non si iscrive e lo dice", async ({ page, context }) => {
    await telefono(page, { rifiuta: true });
    const chiamate = await apri(page, context);
    await page.getByRole("button", { name: "Attiva le notifiche" }).click();
    await expect(page.getByText("Non hai dato il permesso")).toBeVisible();
    expect(chiamateA(chiamate, "registra_push")).toHaveLength(0);
  });
  test("già iscritto: gli interruttori mostrano le preferenze e si salvano al tocco", async ({ page, context }) => {
    await telefono(page, { permesso: "granted", iscritto: true });
    const chiamate = await apri(page, context, { chat: true, novita: false, giochi: true, albero: true, iscritto: true });
    const novita = page.getByRole("switch", { name: /Novità/ });
    await expect(novita).toHaveAttribute("aria-checked", "false");
    await expect(page.getByRole("switch", { name: /Santa Chat/ })).toHaveAttribute("aria-checked", "true");
    await novita.click();
    await expect(novita).toHaveAttribute("aria-checked", "true");
    await expect.poll(() => chiamateA(chiamate, "salva_preferenze_push").length).toBe(1);
    expect(chiamateA(chiamate, "salva_preferenze_push")[0].corpo).toEqual({ p_chat: true, p_novita: true, p_giochi: true, p_albero: true });
  });
  test("«Spegni su questo telefono» toglie l'iscrizione", async ({ page, context }) => {
    await telefono(page, { permesso: "granted", iscritto: true });
    const chiamate = await apri(page, context, { chat: true, novita: true, giochi: true, albero: true, iscritto: true });
    await page.getByRole("button", { name: "Spegni su questo telefono" }).click();
    await expect.poll(() => chiamateA(chiamate, "togli_push").length).toBe(1);
    expect((chiamateA(chiamate, "togli_push")[0].corpo as Record<string, string>).p_endpoint).toBe("https://push.esempio.test/ep/abcdefghijklmnopqrstu");
  });
});
