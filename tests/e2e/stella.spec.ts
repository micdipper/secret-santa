import { expect, test } from "@playwright/test";

// La stella luminosa nella sala prove (pagina vera dell'albero con database finto): ?v=stella la accende e la dà ad Anna.

test("la scena parte da sola la prima volta, si chiude con «Ho finito» e si rivede col tasto", async ({ page }) => {
  await page.goto("/prove/albero/innaffia?v=stella");
  await expect(page.getByRole("heading", { name: "La stella luminosa va a Anna!" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Condividi la foto" })).toBeVisible();
  await page.getByRole("button", { name: "Ho finito" }).click();
  await expect(page.getByRole("heading", { name: "La stella luminosa va a Anna!" })).toBeHidden();
  const rivedi = page.getByRole("button", { name: "Rivedi il finale della stella luminosa" });
  await expect(rivedi).toBeVisible();
  expect((await rivedi.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await rivedi.click();
  await expect(page.getByRole("heading", { name: "La stella luminosa va a Anna!" })).toBeVisible();
});

test("la seconda volta (stesso telefono) la scena non riparte da sola", async ({ page }) => {
  await page.goto("/prove/albero/innaffia?v=stella");
  await expect(page.getByRole("heading", { name: "La stella luminosa va a Anna!" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Rivedi il finale della stella luminosa" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "La stella luminosa va a Anna!" })).toBeHidden();
});

test("senza la stella (giochi non finiti) non c'è né scena né tasto", async ({ page }) => {
  await page.goto("/prove/albero/innaffia?v=cresciuto");
  await expect(page.getByText("Palline 0/")).toBeVisible();
  await expect(page.getByRole("button", { name: "Rivedi il finale della stella luminosa" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /La stella luminosa/ })).toHaveCount(0);
});

// La stella nella sala prove degli addobbi: il tasto in «Prove» la accende e fa partire la scena.
test("sala prove addobbi: «Stella luminosa: scena finale» apre la scena", async ({ page }) => {
  await page.goto("/prove/albero/decora");
  await page.getByRole("button", { name: "Prove", exact: true }).click();
  await page.getByRole("button", { name: "Stella luminosa: scena finale" }).click();
  const scena = page.getByRole("dialog", { name: "La stella luminosa va a Anna!" });
  await expect(scena).toBeVisible();
  await scena.getByRole("button", { name: "Ho finito" }).click();
  await expect(scena).toBeHidden();
});
