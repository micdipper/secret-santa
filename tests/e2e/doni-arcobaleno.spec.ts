import { expect, test } from "@playwright/test";

// Sala prove dei giochi: i doni di tutti i giochi arrivano INSIEME in un solo pop-up a schede (si scorre verso destra);
// la 7ª vittoria ha in più la scheda delle luci arcobaleno.
test("i doni arrivano tutti insieme in un solo pop-up scorrevole, con le luci arcobaleno come ultima scheda", async ({ page }) => {
  await page.goto("/prove/giochi");
  await page.getByRole("button", { name: "Si gioca!" }).click({ timeout: 3000 }).catch(() => {});
  await page.getByRole("button", { name: /Doni: albero cresciuto/ }).click();
  const dono = page.getByRole("dialog", { name: "Doni dei mini giochi" });
  await expect(dono).toBeVisible();
  // un solo pop-up per tutti i giochi (8, 9 e 10): 3 + 1 + 1 cose per l'albero e le luci arcobaleno = 6 schede
  await expect(dono.getByText("Hai ricevuto 6 doni!")).toBeVisible();
  await expect(dono.getByText("Scorri verso destra per vederli tutti.")).toBeVisible();
  await expect(dono.locator('[aria-label^="Dono "]')).toHaveCount(6);
  await expect(page.getByRole("dialog")).toHaveCount(1);
  // si scorre verso destra fino all'ultima scheda
  const ultima = dono.getByLabel("Dono 6 di 6");
  await ultima.scrollIntoViewIfNeeded();
  await expect(ultima.getByText("Luci arcobaleno")).toBeVisible();
  await expect(ultima.getByText(/hai vinto 7 giochi/)).toBeVisible();
  await expect(dono.getByRole("button", { name: "Vai all'albero" })).toBeEnabled();
  await dono.getByRole("button", { name: "Chiudi" }).click();
  await expect(dono).toBeHidden();
});

test("le schede normali non contengono le luci arcobaleno e ogni scheda dice il suo gioco", async ({ page }) => {
  await page.goto("/prove/giochi");
  await page.getByRole("button", { name: "Si gioca!" }).click({ timeout: 3000 }).catch(() => {});
  await page.getByRole("button", { name: /Doni: albero cresciuto/ }).click();
  const dono = page.getByRole("dialog", { name: "Doni dei mini giochi" });
  await expect(dono).toBeVisible();
  for (let i = 1; i <= 5; i++) await expect(dono.getByLabel(`Dono ${i} di 6`).getByText("Luci arcobaleno")).toHaveCount(0);
  await expect(dono.getByLabel("Dono 1 di 6").getByText(/^Gioco 8/)).toBeVisible();
  await expect(dono.getByLabel("Dono 6 di 6").getByText(/^Gioco 10/)).toBeVisible();
});

test("con l'albero non ancora sbloccato il tasto «Vai all'albero» è spento", async ({ page }) => {
  await page.goto("/prove/giochi");
  await page.getByRole("button", { name: "Si gioca!" }).click({ timeout: 3000 }).catch(() => {});
  await page.getByRole("button", { name: /Doni: albero non ancora sbloccato/ }).click();
  const dono = page.getByRole("dialog", { name: "Doni dei mini giochi" });
  await expect(dono).toBeVisible();
  await expect(dono.getByRole("button", { name: "Vai all'albero" })).toBeDisabled();
});

test("vincitori e doni nello stesso pop-up: il dono del personaggio di chi ha vinto, anche altri, e quelli dell'albero", async ({ page }) => {
  await page.goto("/prove/giochi");
  await page.getByRole("button", { name: "Si gioca!" }).click({ timeout: 3000 }).catch(() => {});
  await page.getByRole("button", { name: /Prova i doni con i vincitori/ }).click();
  const dono = page.getByRole("dialog", { name: "Doni dei mini giochi" });
  await expect(dono).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(dono.getByText(/^Ha vinto .+: riceve questo dono\.$/)).toBeVisible();
  await expect(dono.getByText("Hai vinto tu! Ricevi questo dono.")).toBeVisible();
  await expect(dono.getByText(/^Hai ricevuto \d+ doni!$/)).toBeVisible();
  // la prima scheda è di un altro vincitore: nessuna azione, solo «Chiudi»
  await expect(dono.getByRole("button", { name: "Chiudi" })).toHaveCount(1);
  await dono.getByRole("button", { name: "Chiudi" }).click();
  await expect(dono).toBeHidden();
});
