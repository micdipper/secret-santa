import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { entraComeUtente } from "./accesso";
import { chiamateA, simulaSupabase } from "./supabase-finto";

// Pagina "Notifiche" del gruppo. Il telefono (permessi, service worker, push) e il database sono finti.
const ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const IO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

// Un telefono finto: `push` = ha PushManager, `permesso` = stato iniziale, `home` = sito sulla Home, `ios` = user agent iPhone
async function telefono(page: Page, o: { push?: boolean; permesso?: string; home?: boolean; ios?: boolean; iscritto?: boolean; rifiuta?: boolean } = {}) {
  await page.addInitScript((p) => {
    const w = window as unknown as Record<string, unknown>;
    w.__pushFinto = true;
    // lo user agent lo decidiamo noi: il telefono simulato "iPhone" ne ha già uno da iPhone
    Object.defineProperty(navigator, "userAgent", { get: () => (p.ios ? "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)" : "Mozilla/5.0 (Linux; Android 14; Pixel 7)") });
    Object.defineProperty(navigator, "platform", { get: () => (p.ios ? "iPhone" : "Linux armv8l") });
    Object.defineProperty(navigator, "standalone", { get: () => p.home, configurable: true });
    const origMatch = window.matchMedia.bind(window);
    window.matchMedia = (q: string) => (q.includes("standalone") ? ({ ...origMatch(q), matches: p.home } as MediaQueryList) : origMatch(q));
    if (!p.push) {
      delete w.PushManager;
      return;
    }
    let sub: object | null = p.iscritto
      ? { endpoint: "https://push.esempio.test/ep/abcdefghijklmnopqrstu", toJSON: () => ({ keys: { p256dh: "P".repeat(30), auth: "A".repeat(15) } }), unsubscribe: async () => ((sub = null), true) }
      : null;
    const pushManager = {
      getSubscription: async () => sub,
      subscribe: async () => {
        sub = { endpoint: "https://push.esempio.test/ep/nuovo-telefono-123456", toJSON: () => ({ keys: { p256dh: "P".repeat(30), auth: "A".repeat(15) } }), unsubscribe: async () => ((sub = null), true) };
        return sub;
      },
    };
    const reg = { pushManager };
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { register: async () => reg, getRegistration: async () => reg, ready: Promise.resolve(reg) },
    });
    class N {
      static permission = p.permesso ?? "default";
      static requestPermission = async () => ((N.permission = p.rifiuta ? "denied" : "granted"), N.permission);
    }
    w.Notification = N;
  }, { push: true, permesso: "default", home: false, ios: false, iscritto: false, rifiuta: false, ...o });
}

async function apri(page: Page, context: BrowserContext, preferenze = { chat: true, novita: true, giochi: true, albero: true, iscritto: false }) {
  await entraComeUtente(page, context, { utente: IO, gruppo: { id: ID, name: "Amici di prova", invite_code: "inv", status: "aperto" }, mioMembro: "m-io", banner: true, tabelle: { group_members: [{ id: "m-io", group_id: ID, display_name: "Marzia Rossi", user_id: IO, envelope_opened_at: null, moodboard_items: [{ count: 0 }] }], profiles: [] } });
  const chiamate = await simulaSupabase(page, { rpc: { mie_preferenze_push: preferenze, registra_push: {}, togli_push: {}, salva_preferenze_push: {} } });
  await page.goto(`/gruppo/${ID}/notifiche`);
  return chiamate;
}

test.describe("pagina Notifiche", () => {
  test("su iPhone nel browser spiega di aggiungere il sito alla Home e non offre il tasto", async ({ page, context }) => {
    await telefono(page, { ios: true, home: false });
    await apri(page, context);
    await expect(page.getByText("Aggiungi alla schermata Home", { exact: false })).toBeVisible();
    await expect(page.locator("main").getByRole("button", { name: "Attiva le notifiche" })).toHaveCount(0);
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
    await page.locator("main").getByRole("button", { name: "Attiva le notifiche" }).click();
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
    await page.locator("main").getByRole("button", { name: "Attiva le notifiche" }).click();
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

test.describe("tasto 'Attiva le notifiche' in alto, accanto all'audio", () => {
  const tasto = (page: Page) => page.getByRole("region", { name: "Notifiche" });
  test("compare in alto a chi non le ha attivate e al tocco le attiva: poi il testo cambia", async ({ page, context }) => {
    await telefono(page, {});
    const chiamate = await apri(page, context);
    await expect(tasto(page).getByRole("button", { name: "Attiva le notifiche" })).toBeVisible();
    await tasto(page).getByRole("button", { name: "Attiva le notifiche" }).click();
    await expect(tasto(page).getByText("Notifiche attive ✓")).toBeVisible();
    await expect(tasto(page).getByRole("button")).toHaveCount(0); // non è più un tasto
    await expect.poll(() => chiamateA(chiamate, "registra_push").length).toBe(1);
  });
  test("resta fermo in alto anche scorrendo la pagina, accanto al tasto dell'audio", async ({ page, context }) => {
    await telefono(page, {});
    await apri(page, context);
    const prima = await tasto(page).getByRole("button").boundingBox();
    await page.evaluate(() => window.scrollTo(0, 400));
    const dopo = await tasto(page).getByRole("button").boundingBox();
    expect(dopo?.y).toBe(prima?.y);
    const audio = await page.getByRole("button", { name: /musica e suoni/ }).boundingBox();
    expect(prima!.y).toBeLessThan(120);
    expect(prima!.x + prima!.width).toBeLessThanOrEqual(audio!.x);
  });
  test("se il permesso viene rifiutato resta il tasto e dice perché", async ({ page, context }) => {
    await telefono(page, { rifiuta: true });
    const chiamate = await apri(page, context);
    await tasto(page).getByRole("button", { name: "Attiva le notifiche" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Non hai dato il permesso" })).toBeVisible();
    await expect(tasto(page).getByRole("button", { name: "Attiva le notifiche" })).toBeVisible();
    expect(chiamateA(chiamate, "registra_push")).toHaveLength(0);
  });
  test("se il permesso è negato non compare", async ({ page, context }) => {
    await telefono(page, { permesso: "denied" });
    await apri(page, context);
    await expect(page.getByText("Notifiche sul telefono")).toBeVisible();
    await expect(tasto(page)).toHaveCount(0);
  });
  test("se il telefono è già iscritto non compare", async ({ page, context }) => {
    await telefono(page, { iscritto: true, permesso: "granted" });
    await apri(page, context);
    await expect(page.getByText("Notifiche sul telefono")).toBeVisible();
    await expect(tasto(page)).toHaveCount(0);
  });
  test("su iPhone nel browser (fuori dalla Home) non compare", async ({ page, context }) => {
    await telefono(page, { ios: true, home: false });
    await apri(page, context);
    await expect(page.getByText("Notifiche sul telefono")).toBeVisible();
    await expect(tasto(page)).toHaveCount(0);
  });
});
