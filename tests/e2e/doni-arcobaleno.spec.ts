import { expect, test } from "@playwright/test";

// Sala prove dei giochi: i doni arrivano un pop-up per gioco; la decima vittoria ha in più il pop-up delle luci arcobaleno.
test("la decima vittoria: dopo i doni normali compare il pop-up delle luci arcobaleno con il motivo", async ({ page }) => {
  await page.goto("/prove/giochi");
  await page.getByRole("button", { name: "Si gioca!" }).click({ timeout: 3000 }).catch(() => {});
  await page.getByRole("button", { name: /Doni: albero cresciuto/ }).click();
  // i giochi 8, 9 e 10 hanno ognuno il suo pop-up dei doni (le luci arcobaleno non sono tra le schede normali)
  for (const gioco of [8, 9, 10]) {
    const dono = page.getByRole("dialog", { name: `Doni del gioco ${gioco}` });
    await expect(dono).toBeVisible();
    await expect(dono.getByText("Luci arcobaleno")).toHaveCount(0);
    await dono.getByRole("button", { name: "Chiudi" }).click();
    await expect(dono).toBeHidden();
  }
  const speciale = page.getByRole("dialog", { name: "Dono speciale: luci arcobaleno" });
  await expect(speciale).toBeVisible();
  await expect(speciale.getByText("Hai vinto 10 giochi!")).toBeVisible();
  await expect(speciale.getByText(/primo posto in 10 minigiochi/)).toBeVisible();
  await expect(speciale.getByRole("button", { name: "Vai all'albero" })).toBeEnabled();
  await speciale.getByRole("button", { name: "Chiudi" }).click();
  await expect(speciale).toBeHidden();
});

test("con l'albero non ancora sbloccato il tasto «Vai all'albero» del dono speciale è spento", async ({ page }) => {
  await page.goto("/prove/giochi");
  await page.getByRole("button", { name: "Si gioca!" }).click({ timeout: 3000 }).catch(() => {});
  await page.getByRole("button", { name: /Doni: albero non ancora sbloccato/ }).click();
  for (const gioco of [8, 9, 10]) {
    const dono = page.getByRole("dialog", { name: `Doni del gioco ${gioco}` });
    await expect(dono).toBeVisible();
    await dono.getByRole("button", { name: "Chiudi" }).click();
    await expect(dono).toBeHidden();
  }
  await expect(page.getByRole("dialog", { name: "Dono speciale: luci arcobaleno" }).getByRole("button", { name: "Vai all'albero" })).toBeDisabled();
});
