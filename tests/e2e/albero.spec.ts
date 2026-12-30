import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { entraComeUtente } from "./accesso";
import { simulaSupabase } from "./supabase-finto";

// L'albero del gruppo: nelle scelte («A chi?», «Con la mia firma», il timbro sul pacco) i personaggi sono quelli VERI
// dei profili, sfondo oro compreso: mai inventati dal nome.
const ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const IO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const LOOK = { pelle: 3, capelli: 2, coloreCapelli: 4, maglione: 1, accessori: [] as string[] };

async function apri(page: Page, context: BrowserContext) {
  await entraComeUtente(page, context, {
    utente: IO,
    gruppo: { id: ID, name: "Amici di prova", invite_code: "inv-prova", status: "aperto" },
    mioMembro: "m-io",
    tabelle: {
      group_members: [
        { id: "m-io", group_id: ID, display_name: "Marzia", user_id: IO, envelope_opened_at: null, moodboard_items: [{ count: 0 }] },
        { id: "m-giulia", group_id: ID, display_name: "Giulia", user_id: "u-giulia", envelope_opened_at: null },
        { id: "m-marco", group_id: ID, display_name: "Marco", user_id: "u-marco", envelope_opened_at: null },
      ],
      profiles: [
        { user_id: IO, look: LOOK },
        { user_id: "u-giulia", look: { ...LOOK, pelle: 0, maglione: 2, accessori: ["sfondo_oro"] } },
        { user_id: "u-marco", look: LOOK }, // Marco è vestito come me: i due disegni devono uscire identici
      ],
    },
  });
  const palla = (id: string) => ({ id, chiave: "p|tonda|vermiglio|tinta", posto: null }); // un doppione: si può regalare
  await simulaSupabase(page, {
    rpc: {
      ho_codice_recupero: true,
      riscuoti_tutti_doni: null,
      stella_luminosa: null,
      get_albero: {
        albero: { sbloccato: true, crescita: 1, finito: true, annaffiate_oggi: 0, bonus_annaffiate: 0, persone: 3, quota: { palline: 3, luci: 1, tinsel: 1 } },
        mancano: [],
        miei: [palla("o1"), palla("o2")],
        appesi: [],
        regali: [],
        lettere: [],
        lettere_tenute: [],
      },
    },
  });
  await page.goto(`/gruppo/${ID}/albero`);
}

// il disegno del personaggio, senza il nome e i codici interni che cambiano da un disegno all'altro
const disegno = async (dove: Locator) => (await dove.locator(".toppa svg").first().innerHTML()).replace(/<title>.*?<\/title>/g, "").replace(/(id="|url\(#|href="#)[^")]*/g, "$1");

async function controllaScelte(scelte: Locator, firma: Locator) {
  const giulia = scelte.getByRole("radio", { name: /Giulia/ });
  const marco = scelte.getByRole("radio", { name: /Marco/ });
  const mio = await disegno(firma);
  expect(await disegno(marco)).toBe(mio);
  expect(await disegno(giulia)).not.toBe(mio);
  await expect(giulia.locator(".toppa-oro")).toHaveCount(1);
  await expect(marco.locator(".toppa-oro")).toHaveCount(0);
  await expect(firma.locator(".toppa-oro")).toHaveCount(0);
}

test("lettera sull'albero: «A chi?» mostra i personaggi veri di chi riceve, anche con lo sfondo oro", async ({ page, context }) => {
  await apri(page, context);
  await page.getByRole("button", { name: "Scrivi una lettera sull'albero" }).click();
  const scelte = page.getByRole("radiogroup", { name: "A chi scrivi" });
  await expect(scelte.getByRole("radio")).toHaveCount(2);
  await controllaScelte(scelte, page.getByRole("radio", { name: /Con la mia firma/ }));
});

const scotchDi = (page: Page) => page.getByRole("img", { name: "Scatolone chiuso con lo scotch da tagliare" });

// alzo lo scatolone e taglio lo scotch dall'alto in basso
async function scarta(page: Page) {
  await page.getByRole("button", { name: "Il tuo scatolone: apri" }).click();
  const scotch = scotchDi(page);
  await page.waitForTimeout(800); // lo scatolone sale con la molla
  const b = (await scotch.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + 4);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height - 2, { steps: 24 });
  await page.mouse.up();
  await expect(scotch).toBeHidden();
}

test("lo scatolone si scarta una volta sola: tornando sull'albero è già aperto", async ({ page, context }) => {
  await apri(page, context);
  await scarta(page);
  await page.reload();
  await page.getByRole("button", { name: "Il tuo scatolone: apri" }).click();
  await expect(page.getByRole("button", { name: /, 2 uguali$/ })).toBeVisible();
  await expect(scotchDi(page)).toBeHidden();
});

test("lo scatolone scartato da un'altra persona sullo stesso telefono non conta per me", async ({ page, context }) => {
  await context.addInitScript(() => localStorage.setItem("scatolone-aperto:m-giulia", "1"));
  await apri(page, context);
  await page.getByRole("button", { name: "Il tuo scatolone: apri" }).click();
  await expect(scotchDi(page)).toBeVisible();
});

test("fai un regalo: «A chi?», il timbro sul pacco e la firma hanno i personaggi veri", async ({ page, context }) => {
  await apri(page, context);
  await scarta(page);
  await page.getByRole("button", { name: /, 2 uguali$/ }).click();
  await page.getByRole("button", { name: "Fai un regalo" }).click();

  const scelte = page.getByRole("radiogroup", { name: "A chi lo regali" });
  await expect(scelte.getByRole("radio")).toHaveCount(2);
  const firma = page.getByRole("radio", { name: /Con la mia firma/ });
  await controllaScelte(scelte, firma);
  // il timbro sul pacco è il personaggio di chi ho scelto
  await scelte.getByRole("radio", { name: /Giulia/ }).click();
  const timbro = page.locator("span.ring-crema");
  await expect(timbro.locator(".toppa-oro")).toHaveCount(1);
  expect(await disegno(timbro)).toBe(await disegno(scelte.getByRole("radio", { name: /Giulia/ })));
});
