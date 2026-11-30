import { expect, test } from "@playwright/test";

// Ogni pagina senza accesso deve aprirsi senza errori di codice e senza uscire dallo schermo del telefono.
const PAGINE = [
  { url: "/", titolo: "Secret Santa" },
  { url: "/prove", titolo: "Sala prove" },
  { url: "/prove/bacheca", titolo: /bacheca/i },
  { url: "/prove/personaggio", titolo: /personaggio/i },
  { url: "/prove/sondaggio", titolo: "Sondaggio di prova" },
  { url: "/prove/estrazione", titolo: "Estrazione di prova" },
  { url: "/stile", titolo: /stile/i },
];

for (const { url, titolo } of PAGINE) {
  test(`${url}: si apre, ha il titolo, nessun errore di codice, nessuno scorrimento orizzontale`, async ({ page }) => {
    const errori: string[] = [];
    page.on("pageerror", (e) => errori.push(e.message));
    await page.goto(url);
    await expect(page.getByRole("heading", { name: titolo }).first()).toBeVisible();
    await page.waitForTimeout(500);
    const w = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, finestra: window.innerWidth }));
    expect(w.doc).toBeLessThanOrEqual(w.finestra);
    expect(errori).toEqual([]);
  });
}

test("la busta di prova si apre senza errori con 'riduci movimento' (niente 3D)", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 375, height: 667 } });
  const page = await ctx.newPage();
  const errori: string[] = [];
  page.on("pageerror", (e) => errori.push(e.message));
  await page.goto("http://localhost:3100/prova-busta");
  await expect(page.locator("main")).toBeVisible();
  await page.waitForTimeout(1500);
  expect(errori).toEqual([]);
  await ctx.close();
});

test("le pagine protette non si rompono senza accesso (gruppo inesistente)", async ({ page }) => {
  const errori: string[] = [];
  page.on("pageerror", (e) => errori.push(e.message));
  const r = await page.goto("/gruppo/00000000-0000-0000-0000-000000000000");
  expect(r!.status()).toBeLessThan(500);
  expect(errori).toEqual([]);
});

// Segue l'elenco vero della sala prove: ogni prova che verrà aggiunta in futuro viene controllata da sola.
test("ogni prova linkata dalla sala prove si apre senza errori di codice e senza scorrimento orizzontale", async ({ page }) => {
  test.setTimeout(180_000); // visita tutte le prove una dopo l'altra: più ne aggiungiamo, più ci vuole
  await page.goto("/prove");
  const indirizzi = await page.locator("main a[href^='/']").evaluateAll((a) => [...new Set(a.map((x) => (x as HTMLAnchorElement).getAttribute("href")!))]);
  expect(indirizzi.length).toBeGreaterThanOrEqual(6);
  for (const url of indirizzi) {
    const errori: string[] = [];
    const ascolta = (e: Error) => errori.push(e.message);
    page.on("pageerror", ascolta);
    const r = await page.goto(url);
    expect(r!.status(), url).toBeLessThan(400);
    await page.waitForTimeout(400);
    const w = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, finestra: window.innerWidth }));
    expect(w.doc, `${url} esce dallo schermo`).toBeLessThanOrEqual(w.finestra);
    expect(errori, url).toEqual([]);
    page.off("pageerror", ascolta);
  }
});

// Le Novità di prova mostrano orari ("4 min fa", "ieri", una data): il testo dipende dall'ora e dal fuso di chi guarda.
// Il server non può scriverlo uguale al telefono, quindi l'elenco compare solo dopo il caricamento (errore React #418 trovato sul Mac).
for (const fuso of ["UTC", "Pacific/Auckland", "America/Los_Angeles", "Europe/Rome"]) {
  test(`/prove/novita non dà errori di codice con il telefono nel fuso ${fuso}`, async ({ browser }) => {
    const ctx = await browser.newContext({ timezoneId: fuso, viewport: { width: 375, height: 800 } });
    const page = await ctx.newPage();
    const errori: string[] = [];
    page.on("pageerror", (e) => errori.push(e.message));
    await page.goto("http://localhost:3100/prove/novita");
    await expect(page.getByText("Pandoro forever")).toBeVisible();
    await page.waitForTimeout(500);
    expect(errori).toEqual([]);
    await ctx.close();
  });
}
