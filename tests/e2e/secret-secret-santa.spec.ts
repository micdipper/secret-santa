import { expect, test } from "@playwright/test";

// Easter egg (sala prove, senza accesso né database): il cappello è più facile di prima, 5 prese in 15 secondi.
test("il Secret secret Santa dice 5 prese in 15 secondi e si vince prendendo il cappello 5 volte", async ({ page }) => {
  await page.goto("/prove/secret-secret-santa");
  await expect(page.getByText("Toccalo 5 volte in 15 secondi")).toBeVisible();
  await page.getByRole("button", { name: "Via!" }).click();
  const cappello = page.getByRole("button", { name: "Prendi il cappello" });
  await expect(cappello).toBeVisible();
  // il cappello è abbastanza grande da toccare con il dito (≥ 44 px)
  const box = (await cappello.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  for (let i = 0; i < 5; i++) await cappello.dispatchEvent("pointerdown");
  await expect(page.getByRole("heading", { name: "Preso!" })).toBeVisible();
});

test("se il tempo finisce si perde, e in sala prove si può riprovare", async ({ page }) => {
  await page.clock.install();
  await page.goto("/prove/secret-secret-santa");
  await page.getByRole("button", { name: "Via!" }).click();
  await page.clock.runFor(17_000);
  await expect(page.getByRole("heading", { name: "Ti è scappato!" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Riprova" })).toBeVisible();
});

test("la sala prove elenca l'easter egg e il tasto porta al minigioco", async ({ page }) => {
  await page.goto("/prove");
  await expect(page.getByRole("heading", { name: "Secret secret Santa (easter egg)" })).toBeVisible();
  await page.getByRole("heading", { name: "Secret secret Santa (easter egg)" }).locator("xpath=ancestor::*[contains(@class,'feltro')][1]").getByRole("link", { name: "Prova" }).click();
  await expect(page).toHaveURL(/\/prove\/secret-secret-santa$/);
  await expect(page.getByRole("button", { name: "Via!" })).toBeVisible();
});
