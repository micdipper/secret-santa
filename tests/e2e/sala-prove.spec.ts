import { expect, test, type Page } from "@playwright/test";
import { DOMANDE_PREDEFINITE, TOTEM_PREDEFINITI, type Punti } from "../../lib/totem";

// Pagine che non hanno bisogno di accesso né di database: si provano sempre.

test("la home si apre in italiano e senza scorrimento orizzontale", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Secret Santa" })).toBeVisible();
  const larghezze = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, finestra: window.innerWidth }));
  expect(larghezze.doc).toBeLessThanOrEqual(larghezze.finestra);
});

test("la home ha il tasto per creare un gruppo", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Crea un gruppo" })).toBeVisible();
});

test("il manifest PWA è valido", async ({ request }) => {
  const r = await request.get("/manifest.webmanifest");
  expect(r.ok()).toBe(true);
  const m = await r.json();
  expect(m.name).toBeTruthy();
  expect(m.display).toBe("standalone");
  expect(m.icons.length).toBeGreaterThan(0);
});

test("una pagina che non esiste dà 404", async ({ request }) => {
  const r = await request.get("/questa-pagina-non-esiste");
  expect(r.status()).toBe(404);
});

test("la sala prove elenca le prove e i tasti sono abbastanza grandi per il dito (≥ 44px)", async ({ page }) => {
  await page.goto("/prove");
  await expect(page.getByRole("heading", { name: "Sala prove" })).toBeVisible();
  const tasti = page.getByRole("link", { name: "Prova", exact: true });
  expect(await tasti.count()).toBeGreaterThanOrEqual(6);
  for (const t of await tasti.all()) {
    const box = await t.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
});

// Risponde a tutte le domande scegliendo, per ognuna, la risposta con quel punteggio (l'ordine sul telefono è mescolato).
async function rispondiSempre(page: Page, punti: Punti) {
  await page.getByRole("button", { name: "Iniziamo" }).click();
  for (let i = 0; i < DOMANDE_PREDEFINITE.length; i++) {
    await expect(page.getByText(`${i + 1} di 6`)).toBeVisible();
    await page.getByRole("button", { name: DOMANDE_PREDEFINITE[i].risposte[punti], exact: true }).click();
  }
}

test("sondaggio totem: tutte le risposte +2 → L'avvocato", async ({ page }) => {
  await page.goto("/prove/sondaggio");
  await rispondiSempre(page, "2");
  await expect(page.getByText("Il tuo totem è…")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(TOTEM_PREDEFINITI.IMPEGNO_ALTO_ESIGENTE.nome).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Rifai la prova" })).toBeVisible({ timeout: 10_000 });
});

test("sondaggio totem: tutte le risposte −2 → Autogrill core", async ({ page }) => {
  await page.goto("/prove/sondaggio");
  await rispondiSempre(page, "-2");
  await expect(page.getByText(TOTEM_PREDEFINITI.IMPEGNO_BASSO_RICEVE_TUTTO.nome).first()).toBeVisible({ timeout: 10_000 });
});

test("sondaggio totem: non si vedono mai punti, parametri o nomi dei profili durante le domande", async ({ page }) => {
  await page.goto("/prove/sondaggio");
  await page.getByRole("button", { name: "Iniziamo" }).click();
  await expect(page.getByText("1 di 6")).toBeVisible();
  const testo = await page.locator("main").innerText();
  for (const vietato of ["IMPEGNO", "ESIGENZA", "BONUS", "+2", "−2", "punti"]) expect(testo).not.toContain(vietato);
});

test("sondaggio totem: 'Adesso no' chiude la bacheca e si può rifare dopo", async ({ page }) => {
  await page.goto("/prove/sondaggio");
  await page.getByRole("button", { name: "Adesso no" }).click();
  await expect(page.getByText("La tua bacheca è chiusa")).toBeVisible();
  await page.getByRole("button", { name: "Fai il sondaggio" }).click();
  await expect(page.getByText("1 di 6")).toBeVisible();
});

// L'estrazione di prova chiama il database: qui la sua risposta è finta, così il test è sempre uguale.
const RPC = "**/rest/v1/rpc/prova_estrazione";

test("estrazione di prova: mostra chi regala a chi, in cerchio", async ({ page }) => {
  let corpo: { p_n: number } | undefined;
  await page.route(RPC, async (route) => {
    corpo = route.request().postDataJSON();
    await route.fulfill({ json: Array.from({ length: corpo!.p_n }, (_, i) => i + 1) });
  });
  await page.goto("/prove/estrazione");
  await page.getByRole("button", { name: "Estrai", exact: true }).click();
  // la richiesta parte dopo il tocco: aspetto che sia registrata prima di leggerla
  await expect.poll(() => corpo?.p_n).toBeGreaterThan(0);
  // le righe del risultato sono <li>: la frase di istruzioni sopra contiene "regala a" ma non è una riga
  await expect(page.locator("li", { hasText: "regala a" })).toHaveCount(corpo!.p_n);
  await expect(page.getByRole("button", { name: "Estrai di nuovo" })).toBeVisible();
});

test("estrazione di prova: se non esiste una catena valida mostra un messaggio chiaro", async ({ page }) => {
  await page.route(RPC, (route) => route.fulfill({ json: null }));
  await page.goto("/prove/estrazione");
  await page.getByRole("button", { name: "Estrai", exact: true }).click();
  await expect(page.getByText("non si trova una catena valida")).toBeVisible();
  await expect(page.locator("li", { hasText: "regala a" })).toHaveCount(0);
});

test("estrazione di prova: se il database dà errore lo mostra", async ({ page }) => {
  await page.route(RPC, (route) => route.fulfill({ status: 400, json: { message: "errore di prova" } }));
  await page.goto("/prove/estrazione");
  await page.getByRole("button", { name: "Estrai", exact: true }).click();
  await expect(page.getByText("errore di prova")).toBeVisible();
});

test("sala prove del dono: il pop-up ringrazia della donazione, il personaggio diventa oro e si chiude", async ({ page }) => {
  await page.goto("/prove/dono-oro");
  const popup = page.getByRole("dialog");
  await expect(popup.getByRole("heading", { name: "Ti ringrazio" })).toBeVisible();
  await expect(popup).toContainText("Grazie per aver donato");
  // lo strato oro c'è nel pop-up e, a fine transizione, la maschera lo mostra tutto
  await expect.poll(() => popup.locator(".oro-strato").evaluate((el) => (el as HTMLElement).style.maskImage), { timeout: 8000 }).toContain("100%");
  await popup.getByRole("button", { name: "Grazie a te!" }).click();
  await expect(popup).toBeHidden();
  // nella pagina: il personaggio con il dono ha lo sfondo oro, quello normale no
  await expect(page.locator(".toppa .oro-strato")).toHaveCount(1);
  // si rivede quante volte si vuole
  await page.getByRole("button", { name: "Rivedi il pop-up" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("personaggio: un solo tasto per gli orecchini (uno → l'altro → tutti e due → niente), girocollo, stellina e lupetto nel tondino", async ({ page }) => {
  await page.goto("/prove/personaggio");
  await expect(page.getByRole("heading", { name: "Personaggio di prova" })).toBeVisible();
  // gli orecchini: 4 tocchi = giro completo
  const nomi = ["Un orecchino", "L'altro orecchino", "Tutti e due gli orecchini", "Orecchini"];
  const tasto = (nome: string) => page.getByRole("button", { name: nome, exact: true });
  await expect(tasto("Orecchini")).toHaveAttribute("aria-pressed", "false");
  for (const nome of nomi) {
    await page.locator("button[aria-pressed]", { hasText: /orecchin/i }).first().click();
    await expect(tasto(nome)).toBeVisible();
  }
  await expect(tasto("Orecchini")).toHaveAttribute("aria-pressed", "false");
  // girocollo e stellina si accendono e si spengono
  for (const nome of ["Girocollo", "Stellina"]) {
    await tasto(nome).click();
    await expect(tasto(nome)).toHaveAttribute("aria-pressed", "true");
    await tasto(nome).click();
    await expect(tasto(nome)).toHaveAttribute("aria-pressed", "false");
  }
  // il lupetto è un tondino accanto ai maglioni, e si toglie con un secondo tocco
  const lupetto = page.getByRole("button", { name: "Lupetto grigio da restituire", exact: true });
  await expect(lupetto).toBeVisible();
  await tasto("Girocollo").click();
  await expect(tasto("Girocollo")).toHaveAttribute("aria-pressed", "true");
  await lupetto.click();
  await expect(lupetto).toHaveAttribute("aria-pressed", "true");
  // col lupetto il girocollo è spento (il collo è coperto); senza lupetto torna com'era
  await expect(tasto("Girocollo")).toBeDisabled();
  await expect(tasto("Girocollo")).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Maglione 1", exact: true }).click();
  await expect(lupetto).toHaveAttribute("aria-pressed", "false");
  await expect(tasto("Girocollo")).toBeEnabled();
  await expect(tasto("Girocollo")).toHaveAttribute("aria-pressed", "true");
  await tasto("Girocollo").click();
  // il maglione di Natale e il baffo performativo ci sono
  await expect(page.getByRole("button", { name: "Maglione di Natale" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Baffo performativo" })).toBeVisible();
});

test("personaggio: lo sfondo oro olografico si mette e si toglie dal guardaroba", async ({ page }) => {
  await page.goto("/prove/personaggio");
  const gruppo = page.getByRole("radiogroup", { name: "Sfondo della toppa" });
  const anteprima = page.locator(".toppa:has(svg[aria-label='Personaggio di prova'])");
  await gruppo.getByRole("radio", { name: "Feltro" }).click();
  await expect(gruppo.getByRole("radio", { name: "Feltro" })).toHaveAttribute("aria-checked", "true");
  await expect(anteprima.locator(".oro-strato")).toHaveCount(0);
  await gruppo.getByRole("radio", { name: "Oro olografico" }).click();
  await expect(gruppo.getByRole("radio", { name: "Oro olografico" })).toHaveAttribute("aria-checked", "true");
  await expect(anteprima.locator(".oro-strato")).toHaveCount(1);
});
