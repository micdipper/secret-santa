import { expect, test } from "@playwright/test";

// Sala prove dei giochi: UN pop-up per gioco, con tutti i doni di quel gioco a schede (si scorre verso destra);
// la 7ª vittoria ha in più la scheda delle luci arcobaleno. Chiuso un pop-up compare quello del gioco dopo.
async function apri(page: import("@playwright/test").Page, tasto: RegExp) {
  await page.goto("/prove/giochi");
  await page.getByRole("button", { name: "Si gioca!" }).click({ timeout: 3000 }).catch(() => {});
  await page.getByRole("button", { name: tasto }).click();
  const dono = page.getByRole("dialog", { name: "Doni dei mini giochi" });
  await expect(dono).toBeVisible();
  return dono;
}

test("un pop-up per gioco: tutti i doni del gioco insieme, uno dopo l'altro, con le luci arcobaleno ultima scheda", async ({ page }) => {
  const dono = await apri(page, /Doni: albero cresciuto/);
  // gioco 8: 3 cose per l'albero in un solo pop-up
  await expect(dono.getByText("Gioco 8")).toBeVisible();
  await expect(dono.getByText("Hai ricevuto 3 doni!")).toBeVisible();
  await expect(dono.getByText("Scorri verso destra per vederli tutti")).toBeVisible();
  await expect(dono.locator('[aria-label^="Dono "]')).toHaveCount(3);
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await dono.getByLabel("Dono 3 di 3").scrollIntoViewIfNeeded();
  await expect(dono.getByRole("button", { name: "Vai all'albero" })).toBeEnabled();
  await dono.getByRole("button", { name: "Chiudi" }).first().click();
  // gioco 9: un solo dono
  await expect(dono.getByText("Gioco 9")).toBeVisible();
  await expect(dono.getByText("Hai ricevuto un dono!")).toBeVisible();
  await dono.getByRole("button", { name: "Chiudi" }).first().click();
  // gioco 10: dono + luci arcobaleno
  await expect(dono.getByText("Gioco 10")).toBeVisible();
  await expect(dono.getByText("Hai ricevuto 2 doni!")).toBeVisible();
  await expect(dono.locator('[aria-label^="Dono "]')).toHaveCount(2);
  const ultima = dono.getByLabel("Dono 2 di 2");
  await ultima.scrollIntoViewIfNeeded();
  await expect(ultima.getByText("Luci arcobaleno")).toBeVisible();
  await expect(ultima.getByText(/hai vinto 7 giochi/)).toBeVisible();
  await expect(dono.getByRole("button", { name: "Vai all'albero" })).toBeEnabled();
  await dono.getByRole("button", { name: "Chiudi" }).first().click();
  await expect(dono).toBeHidden();
});

test("le schede normali non contengono le luci arcobaleno", async ({ page }) => {
  const dono = await apri(page, /Doni: albero cresciuto/);
  for (let i = 1; i <= 3; i++) await expect(dono.getByLabel(`Dono ${i} di 3`).getByText("Luci arcobaleno")).toHaveCount(0);
});

test("con l'albero non ancora sbloccato il tasto «Vai all'albero» è spento", async ({ page }) => {
  const dono = await apri(page, /Doni: albero non ancora sbloccato/);
  await expect(dono.getByRole("button", { name: "Vai all'albero" })).toBeDisabled();
});

test("con l'albero che cresce il tasto «Vai all'albero» è spento (gli addobbi non si possono ancora appendere) e si possono scorrere tutti i doni", async ({ page }) => {
  const dono = await apri(page, /Doni: albero che sta crescendo/);
  const n = await dono.locator('[aria-label^="Dono "]').count();
  expect(n).toBeGreaterThan(1);
  for (let i = 1; i <= n; i++) {
    await dono.getByLabel(`Dono ${i} di ${n}`).scrollIntoViewIfNeeded();
    // nessun tasto «Vai all'albero» attivo; «Vai ad annaffiare» solo per le annaffiate bonus
    await expect(dono.getByRole("button", { name: "Vai all'albero", disabled: false })).toHaveCount(0);
  }
});

test("con più doni i tasti restano spenti finché non si arriva all'ultima scheda, e la freccia invita a scorrere", async ({ page }) => {
  const dono = await apri(page, /Doni: albero cresciuto/);
  await expect(dono.getByText("Scorri verso destra per vederli tutti")).toBeVisible();
  await expect(dono.getByRole("button", { name: "Vai all'albero" })).toBeDisabled();
  await dono.getByLabel("Dono 3 di 3").scrollIntoViewIfNeeded();
  await expect(dono.getByRole("button", { name: "Vai all'albero" })).toBeEnabled();
  await expect(dono.getByText("Li hai visti tutti")).toBeVisible();
  await expect(dono.getByText("Scorri verso destra per vederli tutti")).toHaveCount(0);
});

test("vincitori: il pop-up di vittoria esce solo a chi ha vinto, mai per i doni degli altri", async ({ page }) => {
  const dono = await apri(page, /Prova i doni con i vincitori/);
  await expect(page.getByRole("dialog")).toHaveCount(1);
  // gioco 1: ha vinto un altro -> a me non esce niente di suo
  await expect(page.getByText(/Ha vinto .+: riceve questo dono/)).toHaveCount(0);
  await expect(dono.getByText("Gioco 1")).toHaveCount(0);
  // gioco 5: ho vinto io, tasto per il guardaroba
  await expect(dono.getByText("Gioco 5")).toBeVisible();
  await expect(dono.getByText("Hai vinto tu! Ricevi questo dono.")).toBeVisible();
  await expect(dono.getByRole("button", { name: "Vai al guardaroba" })).toBeVisible();
});
