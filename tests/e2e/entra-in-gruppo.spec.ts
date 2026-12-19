import { expect, test } from "@playwright/test";

// «Entra in un gruppo» nella home: per l'app aggiunta alla Home dell'iPhone, che non conosce i gruppi già aperti in Safari.
test("la home ha «Entra in un gruppo» insieme a «Crea un gruppo», nella stessa card", async ({ page }) => {
  await page.goto("/");
  const crea = page.getByRole("link", { name: "Crea un gruppo" });
  const entra = page.getByRole("button", { name: "Entra in un gruppo" });
  await expect(crea).toBeVisible();
  await expect(entra).toBeVisible();
  expect((await entra.boundingBox())!.y).toBeGreaterThan((await crea.boundingBox())!.y);
  expect((await entra.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("incollando il link d'invito (anche dentro un messaggio) si apre la pagina dell'invito", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Entra in un gruppo" }).click();
  await page.getByLabel("Link d'invito").fill("Ciao! Entra qui: https://secret-santa.example/invito/abc123XY ci vediamo");
  await page.getByRole("button", { name: "Apri il gruppo" }).click();
  await expect(page).toHaveURL(/\/invito\/abc123XY$/);
});

test("anche il solo codice funziona", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Entra in un gruppo" }).click();
  await page.getByLabel("Link d'invito").fill("abc123XY");
  await page.getByRole("button", { name: "Apri il gruppo" }).click();
  await expect(page).toHaveURL(/\/invito\/abc123XY$/);
});

test("un testo che non è un link dà un messaggio chiaro e non cambia pagina", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Entra in un gruppo" }).click();
  await page.getByLabel("Link d'invito").fill("ciao a tutti");
  await page.getByRole("button", { name: "Apri il gruppo" }).click();
  await expect(page.getByText("Non riconosco questo link")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  // scrivendo di nuovo il messaggio sparisce
  await page.getByLabel("Link d'invito").fill("ciao");
  await expect(page.getByText("Non riconosco questo link")).toHaveCount(0);
});
