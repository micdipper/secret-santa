import { expect, test } from "@playwright/test";

// La stella luminosa nella sala prove (pagina vera dell'albero con database finto): ?v=stella la accende e la dà a Marzia (chi guarda).

async function dopoLIntro(page: import("@playwright/test").Page) {
  await page.goto("/prove/albero/innaffia?v=stella");
  return page.getByRole("button", { name: "Trascina la stella fino in cima all'albero" });
}

test("la scena nasconde l'interfaccia, poi la persona porta la stella in cima e resta quella", async ({ page }) => {
  const stella = await dopoLIntro(page);
  // durante la scena l'interfaccia sparisce (compresi i tasti)
  await expect(page.locator("main[data-scena='true']")).toBeVisible();
  await expect(stella).toBeVisible({ timeout: 45_000 });
  await expect(page.getByText("Marzia deve portare la stella fino in cima")).toBeVisible();
  await expect(page.getByRole("button", { name: "Togli musica e suoni" })).toBeVisible(); // resta solo il tasto del volume
  const prima = (await stella.boundingBox())!;
  expect(prima.width).toBeGreaterThan(100); // grande
  expect(prima.y + prima.height / 2).toBeGreaterThan(page.viewportSize()!.height * 0.7); // e in basso, ad aspettare
  // la trascino sull'albero (il dito sta 56 px sotto la stella)
  const cima = (await page.locator("[data-cima]").boundingBox())!;
  const casa = { x: cima.x + cima.width * 0.5, y: cima.y + cima.height * 0.03 };
  await page.mouse.move(prima.x + prima.width / 2, prima.y + prima.height / 2);
  await page.mouse.down();
  await page.mouse.move(casa.x, casa.y + 200, { steps: 8 });
  const incammino = (await stella.boundingBox())!;
  expect(incammino.width).toBeLessThan(prima.width); // si rimpicciolisce strada facendo
  await page.mouse.move(casa.x, casa.y + 56, { steps: 8 });
  await page.mouse.up();
  // finita: è la stessa stella, ormai piccola sull'albero, e l'interfaccia torna
  const fine = page.getByRole("img", { name: "La stella luminosa" });
  await expect(fine).toBeVisible();
  await expect(stella).toHaveCount(0);
  await expect(page.locator("main[data-scena='true']")).toHaveCount(0, { timeout: 10_000 });
  await expect.poll(async () => (await fine.boundingBox())!.width).toBeLessThan(80);
  // le scintille si spengono piano e non restano ferme sullo schermo
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const t = [...document.querySelectorAll("canvas")].find((c) => c.style.zIndex === "10" && c.className.includes("fixed")) as HTMLCanvasElement | undefined;
          const ctx = t?.getContext("2d");
          if (!t || !ctx) return 0;
          const d = ctx.getImageData(0, 0, t.width, t.height).data;
          let a = 0;
          for (let i = 3; i < d.length; i += 4) a += d[i];
          return a;
        }),
      { timeout: 15_000 },
    )
    .toBe(0);
});

test("prima delle 18 del giorno dopo: conto alla rovescia, stella ferma, interfaccia visibile; poi si sblocca", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/prove/albero/innaffia?v=stella-attesa");
  const attesa = page.getByText(/Marzia potrà mettere la stella (oggi|domani|il .+) alle 18/);
  await expect(attesa).toBeVisible({ timeout: 45_000 });
  await expect(page.getByText(/^00:00:\d\d$/)).toBeVisible(); // il conto alla rovescia in alto
  await expect(page.getByRole("img", { name: "La stella luminosa" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Trascina la stella fino in cima all'albero" })).toHaveCount(0); // non si può ancora spostare
  await expect(page.locator("main[data-scena='true']")).toHaveCount(0); // intanto l'albero si può usare
  // scaduto il conto alla rovescia: cambia la scritta e la stella si può portare in cima
  await expect(page.getByText("Marzia deve portare la stella fino in cima")).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole("button", { name: "Trascina la stella fino in cima all'albero" })).toBeVisible();
});

test("lasciata lontano dall'albero, la stella torna dov'era in basso", async ({ page }) => {
  const stella = await dopoLIntro(page);
  await expect(stella).toBeVisible({ timeout: 45_000 });
  const prima = (await stella.boundingBox())!;
  await page.mouse.move(prima.x + prima.width / 2, prima.y + prima.height / 2);
  await page.mouse.down();
  await page.mouse.move(40, prima.y + prima.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(stella).toBeVisible();
  await expect.poll(async () => Math.abs((await stella.boundingBox())!.y - prima.y)).toBeLessThan(4);
});

test("senza la stella (giochi non finiti) non c'è nessuna scena", async ({ page }) => {
  await page.goto("/prove/albero/innaffia?v=cresciuto");
  await expect(page.getByText("Palline 0/")).toBeVisible();
  await expect(page.locator("main[data-scena='true']")).toHaveCount(0);
  await expect(page.getByRole("img", { name: "La stella luminosa" })).toHaveCount(0);
});

test("sala prove addobbi: «Stella luminosa: scena finale» fa partire la scena", async ({ page }) => {
  await page.goto("/prove/albero/decora");
  await page.getByRole("button", { name: "Prove", exact: true }).click();
  await page.getByRole("button", { name: "Stella luminosa: scena finale" }).click();
  await expect(page.locator("main[data-scena='true']")).toBeVisible();
  await expect(page.getByRole("button", { name: "Trascina la stella fino in cima all'albero" })).toBeVisible({ timeout: 45_000 });
});
