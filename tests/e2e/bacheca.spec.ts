import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { entraComeUtente } from "./accesso";
import { richiesteA, simulaSupabase, type Risposta, type Tabelle } from "./supabase-finto";

// Bacheca: la pagina (disegnata dal server) e la tela con la cassettiera (nel telefono). Database e accesso finti.
const ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const IO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const APERTA = "2026-12-01T10:00:00Z";

type Riga = Record<string, unknown>;
const toppa = (id: string, nome: string, extra: Riga = {}): Riga => ({ id, member_id: "m-io", kind: "toppa", content: { toppa: nome, tipo: "simbolo" }, x: 50, y: 60, width: 26, rotation: 0, z: 1, ...extra });
const foto = (id: string): Riga => ({ id, member_id: "m-io", kind: "foto", content: { path: `${ID}/m-io/${id}.jpg`, rapporto: 1 }, x: 50, y: 60, width: 36, rotation: 0, z: 1 });

async function apri(
  page: Page,
  context: BrowserContext,
  o: { mia?: boolean; risultato?: boolean; rifiutato?: boolean; elementi?: Riga[]; totem?: string; toppeGruppo?: Riga[]; tabelle?: Tabelle; rpc?: Record<string, Risposta | ((c: unknown) => Risposta)>; membro?: string } = {},
) {
  const mia = o.mia ?? true;
  const membro = o.membro ?? (mia ? "m-io" : "m-giulia");
  const proprietario = mia ? IO : "u-giulia";
  const risultato = o.risultato ?? true;
  const stato = { elementi: (o.elementi ?? []).map((e) => ({ ...e, member_id: membro })) as Riga[] };
  await entraComeUtente(page, context, {
    utente: IO,
    gruppo: { id: ID, name: "Amici di prova", invite_code: "inv" },
    mioMembro: "m-io",
    tabelle: {
      groups: [{ id: ID, name: "Amici di prova", status: "aperto", invite_code: "inv" }],
      group_members: [
        { id: "m-io", group_id: ID, display_name: "Marzia Rossi", user_id: IO, envelope_opened_at: APERTA, quiz_rifiutato_at: null, moodboard_items: [{ count: 0 }] },
        { id: "m-giulia", group_id: ID, display_name: "Giulia Bianchi", user_id: "u-giulia", envelope_opened_at: APERTA, quiz_rifiutato_at: o.rifiutato ? APERTA : null },
      ],
      moodboard_items: stato.elementi,
      group_toppe: o.toppeGruppo ?? [],
      quiz_results: risultato ? [{ group_id: ID, user_id: proprietario, profilo: o.totem ?? "BONUS" }] : [],
      quiz_totems: [{ group_id: ID, profilo: o.totem ?? "BONUS", nome: "So cooked", descrizione: null, immagine: null }],
      profiles: [],
    },
  });
  let n = 0;
  const caricate: { path: string; tipo: string; byte: number; jpeg: boolean }[] = [];
  const chiamate = await simulaSupabase(page, {
    rpc: { ho_codice_recupero: true, ...o.rpc },
    tabelle: {
      moodboard_items: {
        POST: (r) => {
          const riga = { id: `nuovo-${++n}`, ...(r.corpo as Riga) };
          stato.elementi.push(riga);
          return [riga];
        },
        PATCH: null,
        DELETE: null,
        ...(o.tabelle?.moodboard_items ?? {}),
      },
      ...Object.fromEntries(Object.entries(o.tabelle ?? {}).filter(([k]) => k !== "moodboard_items")),
    },
  });
  await page.route(/storage\/v1\/object\/moodboard\//, async (route) => {
    const rq = route.request();
    caricate.push({ path: new URL(rq.url()).pathname, tipo: rq.headers()["content-type"] ?? "", byte: rq.postDataBuffer()?.length ?? 0, jpeg: rq.postDataBuffer()?.includes(Buffer.from([0xff, 0xd8, 0xff])) ?? false });
    await route.fulfill({ json: { Key: "ok" } });
  });
  await page.goto(`/gruppo/${ID}/bacheca/${membro}`);
  return { chiamate, stato, caricate };
}
const apriCassetto = (page: Page, nome: string) => page.getByRole("button", { name: `Apri il cassetto ${nome}` }).click();
const elementi = (page: Page) => page.getByRole("button", { name: "Elemento della bacheca: trascina per spostarlo" });

test.describe("la pagina", () => {
  test("la mia bacheca: titolo, sottotitolo e totem", async ({ page, context }) => {
    await apri(page, context);
    await expect(page.getByRole("heading", { name: "La tua bacheca" })).toBeVisible();
    await expect(page.getByText("Toppe, colori, foto e ricami che raccontano il tuo mood. La vede tutto il gruppo.")).toBeVisible();
    await expect(page.getByText("Il tuo totem")).toBeVisible();
    await expect(page.getByText("So cooked").first()).toBeVisible();
  });
  test("la bacheca di un altro: titolo col suo nome, totem suo, in sola lettura", async ({ page, context }) => {
    await apri(page, context, { mia: false });
    await expect(page.getByRole("heading", { name: "La bacheca di Giulia" })).toBeVisible();
    await expect(page.getByText("Il mood di Giulia: cerca qui l'ispirazione per il regalo.")).toBeVisible();
    await expect(page.getByText("Il totem di Giulia")).toBeVisible();
    await expect(page.getByRole("button", { name: /Apri il cassetto/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Togli dalla bacheca" })).toHaveCount(0);
  });
  test("le toppe di un altro si vedono ma non si possono toccare né spostare", async ({ page, context }) => {
    await apri(page, context, { mia: false, elementi: [toppa("e1", "luna"), toppa("e2", "stella", { x: 30, y: 30 })] });
    await expect(page.locator(".tela-aida")).toBeVisible();
    await expect(elementi(page)).toHaveCount(0); // niente "trascina": sono solo da guardare
    await expect(page.getByText("Questa bacheca è ancora vuota.")).toHaveCount(0);
    await expect(page.locator(".tela-aida [aria-hidden], .tela-aida img, .tela-aida svg").first()).toBeAttached();
  });
  test("una bacheca vuota di un altro lo dice", async ({ page, context }) => {
    await apri(page, context, { mia: false });
    await expect(page.getByText("Questa bacheca è ancora vuota.")).toBeVisible();
  });
  test("chi non ha fatto il sondaggio: 'Ancora niente'", async ({ page, context }) => {
    await apri(page, context, { mia: false, risultato: false });
    await expect(page.getByRole("heading", { name: "Ancora niente" })).toBeVisible();
    await expect(page.getByText("Giulia non ha ancora iniziato la sua bacheca.")).toBeVisible();
    await expect(page.locator(".tela-aida")).toHaveCount(0);
  });
  test("chi ha rifiutato il sondaggio: 'Niente bacheca', con rispetto", async ({ page, context }) => {
    await apri(page, context, { mia: false, risultato: false, rifiutato: true });
    await expect(page.getByRole("heading", { name: "Niente bacheca" })).toBeVisible();
    await expect(page.getByText(/Giulia si è rifiutat\* di fare il sondaggio\./)).toBeVisible();
  });
  test("la mia bacheca senza sondaggio fatto: si propone il sondaggio, non la tela", async ({ page, context }) => {
    await apri(page, context, { risultato: false });
    await expect(page.locator(".tela-aida")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Iniziamo|Fai il sondaggio|Un momento/ }).first()).toBeVisible();
  });
  test("un membro che non esiste dà 'non trovato' e non rivela niente", async ({ page, context }) => {
    await entraComeUtente(page, context, { utente: IO, gruppo: { id: ID, name: "Amici di prova", invite_code: "inv" }, mioMembro: "m-io", tabelle: { groups: [{ id: ID, name: "Amici di prova" }], group_members: [{ id: "m-io", group_id: ID, user_id: IO, display_name: "Io", moodboard_items: [{ count: 0 }] }] } });
    await simulaSupabase(page, { rpc: { ho_codice_recupero: true } });
    const r = await page.goto(`/gruppo/${ID}/bacheca/non-esiste`);
    expect(r).not.toBeNull();
    await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /La bacheca di|La tua bacheca/ })).toHaveCount(0);
  });
});

test.describe("la tela: attaccare e togliere toppe", () => {
  test("tela vuota: lo dice, e 'Togli dalla bacheca' è spento", async ({ page, context }) => {
    await apri(page, context);
    await expect(page.getByText("La tela è vuota. Attacca una toppa o ricama qualcosa qui sotto.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Togli dalla bacheca" })).toBeDisabled();
  });
  test("le toppe già sulla tela si vedono e la scritta 'tela vuota' sparisce", async ({ page, context }) => {
    await apri(page, context, { elementi: [toppa("e1", "luna"), toppa("e2", "stella", { x: 30, y: 30 })] });
    await expect(elementi(page)).toHaveCount(2);
    await expect(page.getByText("La tela è vuota.")).toHaveCount(0);
  });
  test("si apre un cassetto e si attacca una toppa: parte la richiesta giusta, compare sulla tela, con la conferma", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await apriCassetto(page, "Simboli");
    await page.getByRole("button", { name: "Attacca alla tela: Luna" }).click();
    await expect(elementi(page)).toHaveCount(1);
    await expect(page.getByText("↑ «Luna» è sulla tela").first()).toBeVisible();
    const corpo = richiesteA(chiamate, "moodboard_items", "POST")[0].corpo as Riga;
    expect(corpo).toMatchObject({ member_id: "m-io", kind: "toppa", content: { toppa: "luna", tipo: "simbolo" }, width: 26 });
    expect(Number(corpo.z)).toBeGreaterThanOrEqual(1);
  });
  test("una toppa attaccata sparisce dal cassetto (ogni toppa una sola volta) e torna se la si toglie", async ({ page, context }) => {
    await apri(page, context);
    await apriCassetto(page, "Simboli");
    const nelCassetto = page.getByRole("button", { name: "Attacca alla tela: Luna" });
    await nelCassetto.click();
    await expect(elementi(page)).toHaveCount(1);
    await expect(nelCassetto).toHaveCount(0);
    await elementi(page).first().click();
    await page.getByRole("button", { name: "Togli dalla bacheca" }).click();
    await expect(elementi(page)).toHaveCount(0);
    await expect(nelCassetto).toHaveCount(1);
  });
  test("una toppa già sulla tela non è nel cassetto", async ({ page, context }) => {
    await apri(page, context, { elementi: [toppa("e1", "luna")] });
    await apriCassetto(page, "Simboli");
    await expect(page.getByRole("button", { name: "Attacca alla tela: Stella nordica" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Attacca alla tela: Luna" })).toHaveCount(0);
  });
  test("toccare una toppa la seleziona e accende 'Togli dalla bacheca'; toccare la tela vuota la deseleziona", async ({ page, context }) => {
    await apri(page, context, { elementi: [toppa("e1", "luna")] });
    const togli = page.getByRole("button", { name: "Togli dalla bacheca" });
    await expect(togli).toBeDisabled();
    await elementi(page).first().click();
    await expect(togli).toBeEnabled();
    await expect(page.getByRole("slider", { name: "Trascina per ingrandire o ruotare" })).toBeVisible();
    await page.locator(".tela-aida").click({ position: { x: 8, y: 8 } });
    await expect(togli).toBeDisabled();
  });
  test("togliere una toppa manda la richiesta giusta e la toglie dalla tela", async ({ page, context }) => {
    const { chiamate } = await apri(page, context, { elementi: [toppa("e1", "luna"), toppa("e2", "stella", { x: 25, y: 25 })] });
    await page.locator("[aria-label='Elemento della bacheca: trascina per spostarlo']").nth(0).click();
    await page.getByRole("button", { name: "Togli dalla bacheca" }).click();
    await expect(elementi(page)).toHaveCount(1);
    await expect.poll(() => richiesteA(chiamate, "moodboard_items", "DELETE").length).toBe(1);
    expect(richiesteA(chiamate, "moodboard_items", "DELETE")[0].url).toMatch(/id=eq\.e[12]/);
  });
  test("se il database rifiuta di attaccare lo dice in modo chiaro e non mette niente sulla tela", async ({ page, context }) => {
    await apri(page, context, { tabelle: { moodboard_items: { POST: { errore: "boom", stato: 500 } } } });
    await apriCassetto(page, "Simboli");
    await page.getByRole("button", { name: "Attacca alla tela: Luna" }).click();
    await expect(page.getByText("Non sono riuscito ad attaccarlo. Riprova.")).toBeVisible();
    await expect(elementi(page)).toHaveCount(0);
  });
  test("le parole si attaccano più larghe dei simboli", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await apriCassetto(page, "Parole");
    const prima = page.getByRole("button", { name: "Attacca alla tela: bello" });
    // il cassetto si muove mentre si apre: tocco solo quando il tasto è fermo, e riprovo se il tocco è andato a vuoto
    await expect(async () => {
      await prima.scrollIntoViewIfNeeded();
      const a = (await prima.boundingBox())!;
      await page.waitForTimeout(250);
      const b = (await prima.boundingBox())!;
      expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y)).toBeLessThan(1);
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      await expect(elementi(page)).toHaveCount(1, { timeout: 2000 });
    }).toPass({ timeout: 20_000 });
    const corpo = richiesteA(chiamate, "moodboard_items", "POST")[0].corpo as { width: number; content: { tipo: string } };
    expect(corpo.content.tipo).toBe("parola");
    expect(corpo.width).toBeGreaterThan(26);
  });
});

test.describe("muovere e ingrandire una toppa", () => {
  test("trascinandola con un dito si sposta e la nuova posizione si salva", async ({ page, context }) => {
    const { chiamate } = await apri(page, context, { elementi: [toppa("e1", "luna", { x: 40, y: 60 })] });
    const el = elementi(page).first();
    const b = (await el.boundingBox())!;
    const x0 = b.x + b.width / 2, y0 = b.y + b.height / 2;
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    await page.mouse.move(x0 + 60, y0 + 30, { steps: 6 });
    await page.mouse.up();
    await expect.poll(() => richiesteA(chiamate, "moodboard_items", "PATCH").length).toBeGreaterThan(0);
    const patch = richiesteA(chiamate, "moodboard_items", "PATCH").at(-1)!;
    const c = patch.corpo as { x: number; y: number };
    expect(c.x).toBeGreaterThan(40);
    expect(c.y).toBeGreaterThan(60);
    expect(patch.url).toContain("id=eq.e1");
    const dopo = (await el.boundingBox())!;
    expect(dopo.x).toBeGreaterThan(b.x + 40);
  });
  test("una toppa non esce mai dalla tela", async ({ page, context }) => {
    const { chiamate } = await apri(page, context, { elementi: [toppa("e1", "luna", { x: 80, y: 90 })] });
    const el = elementi(page).first();
    await el.scrollIntoViewIfNeeded();
    const b = (await el.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + 2000, b.y + 2000, { steps: 4 });
    await page.mouse.up();
    await expect.poll(() => (richiesteA(chiamate, "moodboard_items", "PATCH").at(-1)?.corpo as { x: number } | undefined)?.x ?? 0).toBeGreaterThan(80);
    const c = richiesteA(chiamate, "moodboard_items", "PATCH").at(-1)!.corpo as { x: number; y: number };
    expect(c.x).toBeLessThanOrEqual(100);
    expect(c.y).toBeLessThanOrEqual((100 * 4) / 3);
  });
  test("la maniglia in basso a destra ingrandisce e ruota, ma mai sotto il minimo né oltre il massimo", async ({ page, context }) => {
    const { chiamate } = await apri(page, context, { elementi: [toppa("e1", "luna", { x: 50, y: 60, width: 26 })] });
    await elementi(page).first().click();
    const man = page.getByRole("slider", { name: "Trascina per ingrandire o ruotare" });
    await man.scrollIntoViewIfNeeded();
    const m = (await man.boundingBox())!;
    const mx = m.x + m.width / 2, my = m.y + m.height / 2;
    const el = (await elementi(page).first().boundingBox())!;
    const cx = el.x + el.width / 2, cy = el.y + el.height / 2;
    await page.mouse.move(mx, my);
    await page.mouse.down();
    await page.mouse.move(cx + (mx - cx) * 1.8, cy + (my - cy) * 1.8, { steps: 5 });
    await page.mouse.up();
    await expect.poll(() => (richiesteA(chiamate, "moodboard_items", "PATCH").at(-1)?.corpo as { width: number } | undefined)?.width ?? 0).toBeGreaterThan(26);
    const piu = richiesteA(chiamate, "moodboard_items", "PATCH").at(-1)!.corpo as { width: number };
    expect(piu.width).toBeLessThanOrEqual(90);
  });
  test("una toppa toccata passa davanti alle altre (e lo salva)", async ({ page, context }) => {
    const { chiamate } = await apri(page, context, { elementi: [toppa("e1", "luna", { z: 1, x: 40, y: 60 }), toppa("e2", "stella", { z: 2, x: 70, y: 60 })] });
    await elementi(page).first().click();
    await expect.poll(() => richiesteA(chiamate, "moodboard_items", "PATCH").length).toBeGreaterThan(0);
    const z = (richiesteA(chiamate, "moodboard_items", "PATCH")[0].corpo as { z: number }).z;
    expect(z).toBeGreaterThan(2);
  });
});

test.describe("foto", () => {
  test("il cassetto Foto dice quante ce ne sono (di 2)", async ({ page, context }) => {
    await apri(page, context);
    await apriCassetto(page, "Foto");
    await expect(page.getByText("Foto sulla tela: 0 di 2")).toBeVisible();
    await expect(page.getByText("Scegli una foto")).toBeVisible();
  });
  test("con 2 foto sulla tela non se ne aggiungono altre: lo dice e i comandi sono spenti", async ({ page, context }) => {
    await apri(page, context, { elementi: [foto("f1"), foto("f2")] });
    await apriCassetto(page, "Foto");
    await expect(page.getByText("Hai già 2 foto sulla tela: togline una per metterne un'altra.")).toBeVisible();
    await expect(page.locator("input[type=file]")).toBeDisabled();
    await expect(page.getByRole("button", { name: "Aggiungi l'immagine dal link" })).toBeDisabled();
  });
  test("con più di 2 foto (vecchie) dice quante ne hai e quante tenere", async ({ page, context }) => {
    await apri(page, context, { elementi: [foto("f1"), foto("f2"), foto("f3")] });
    await apriCassetto(page, "Foto");
    await expect(page.getByText("Hai 3 foto sulla tela: ne puoi tenere al massimo 2.")).toBeVisible();
  });
  test("un link che non comincia con https:// è rifiutato con un messaggio chiaro", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await apriCassetto(page, "Foto");
    await page.getByPlaceholder("https://…").fill("www.esempio.it/foto.jpg");
    await page.getByRole("button", { name: "Aggiungi l'immagine dal link" }).click();
    await expect(page.getByText("Incolla un indirizzo che inizia con https://")).toBeVisible();
    expect(richiesteA(chiamate, "moodboard_items", "POST")).toHaveLength(0);
  });
  test("il tasto del link è spento finché il campo è vuoto", async ({ page, context }) => {
    await apri(page, context);
    await apriCassetto(page, "Foto");
    await expect(page.getByRole("button", { name: "Aggiungi l'immagine dal link" })).toBeDisabled();
    await page.getByPlaceholder("https://…").fill("https://x.it/a.jpg");
    await expect(page.getByRole("button", { name: "Aggiungi l'immagine dal link" })).toBeEnabled();
  });
  test("una foto enorme viene ridotta nel telefono prima di caricarla: JPEG sotto i 50 KB", async ({ page, context }) => {
    const { chiamate, caricate } = await apri(page, context);
    // una foto grande e piena di dettagli, fatta nel browser (3000×2000, rumore): pesa diversi MB
    const base64 = await page.evaluate(async () => {
      const c = document.createElement("canvas");
      c.width = 3000;
      c.height = 2000;
      const g = c.getContext("2d")!;
      const d = g.createImageData(3000, 2000);
      for (let i = 0; i < d.data.length; i += 4) {
        d.data[i] = Math.random() * 255;
        d.data[i + 1] = Math.random() * 255;
        d.data[i + 2] = Math.random() * 255;
        d.data[i + 3] = 255;
      }
      g.putImageData(d, 0, 0);
      const blob: Blob = await new Promise((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.95));
      const buf = new Uint8Array(await blob.arrayBuffer());
      let s = "";
      for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192));
      return btoa(s);
    });
    const originale = Buffer.from(base64, "base64");
    expect(originale.length).toBeGreaterThan(1_000_000);
    await apriCassetto(page, "Foto");
    await page.locator("input[type=file]").setInputFiles({ name: "grande.jpg", mimeType: "image/jpeg", buffer: originale });
    await expect(elementi(page)).toHaveCount(1, { timeout: 20_000 });
    expect(caricate).toHaveLength(1);
    expect(caricate[0].tipo).toContain("multipart/form-data");
    expect(caricate[0].jpeg).toBe(true); // comincia davvero come un JPEG
    expect(caricate[0].byte).toBeLessThan(50 * 1024 + 2048); // 50 KB (più un po' di intestazione del modulo di invio)
    expect(caricate[0].path).toMatch(new RegExp(`/${ID}/m-io/[0-9a-f-]{36}\\.jpg$`));
    const corpo = richiesteA(chiamate, "moodboard_items", "POST")[0].corpo as { kind: string; content: { path: string; rapporto: number } };
    expect(corpo.kind).toBe("foto");
    expect(corpo.content.path).toMatch(new RegExp(`^${ID}/m-io/[0-9a-f-]{36}\\.jpg$`));
    expect(corpo.content.rapporto).toBeCloseTo(1.5, 1); // le proporzioni della foto si mantengono
  });
  test("un file che non è una foto dà un messaggio chiaro e non carica niente", async ({ page, context }) => {
    const { chiamate, caricate } = await apri(page, context);
    await apriCassetto(page, "Foto");
    await page.locator("input[type=file]").setInputFiles({ name: "finto.jpg", mimeType: "image/jpeg", buffer: Buffer.from("non sono una foto") });
    await expect(page.getByText("Non riesco a leggere questa foto. Prova con un'altra.")).toBeVisible({ timeout: 15_000 });
    expect(caricate).toHaveLength(0);
    expect(richiesteA(chiamate, "moodboard_items", "POST")).toHaveLength(0);
  });
});

test.describe("ricamo a punto croce", () => {
  const kit = (page: Page) => page.getByRole("button", { name: "Kit da ricamo: tocca per ricamare sulla tela" });
  const tela = (page: Page) => page.getByLabel("Tela da ricamare: disegna col dito");
  const disegna = async (page: Page, da = { x: 0.3, y: 0.3 }, a = { x: 0.6, y: 0.3 }) => {
    const b = (await tela(page).boundingBox())!;
    await page.mouse.move(b.x + b.width * da.x, b.y + b.height * da.y);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * a.x, b.y + b.height * a.y, { steps: 8 });
    await page.mouse.up();
  };

  test("il kit apre la tela da ricamare con i fili, la gomma, il secchiello e 'Fine ricamo'", async ({ page, context }) => {
    await apri(page, context);
    await kit(page).click();
    await expect(tela(page)).toBeVisible();
    await expect(page.getByRole("radiogroup", { name: "Colore del filo" }).getByRole("radio")).toHaveCount(8);
    await expect(page.getByRole("button", { name: "Gomma" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Secchiello: colora tutta la tela" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Fine ricamo" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Annulla l'ultimo tratto" })).toBeDisabled();
  });
  test("disegnando si salvano le crocette (4800 quadretti, con il filo scelto) poco dopo", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await kit(page).click();
    await page.getByRole("radio", { name: "Filo verde" }).click();
    await disegna(page);
    await expect.poll(() => richiesteA(chiamate, "moodboard_items", "POST").length, { timeout: 10_000 }).toBe(1);
    const corpo = richiesteA(chiamate, "moodboard_items", "POST")[0].corpo as { kind: string; content: { celle: string } };
    expect(corpo.kind).toBe("ricamo");
    expect(corpo.content.celle).toHaveLength(60 * 80);
    const punti = corpo.content.celle.replace(/\./g, "");
    expect(punti.length).toBeGreaterThan(10);
    expect(new Set(punti.split(""))).toEqual(new Set(["1"])); // il filo verde è il secondo (indice 1)
  });
  test("'Annulla l'ultimo tratto' toglie quello che hai appena cucito e poi si spegne", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await kit(page).click();
    await disegna(page);
    const annulla = page.getByRole("button", { name: "Annulla l'ultimo tratto" });
    await expect(annulla).toBeEnabled();
    await annulla.click();
    await expect(annulla).toBeDisabled();
    await expect.poll(() => richiesteA(chiamate, "moodboard_items", "POST").length, { timeout: 10_000 }).toBeGreaterThan(0);
    const ultimo = richiesteA(chiamate, "moodboard_items", "POST").at(-1)!.corpo as { content: { celle: string } };
    expect(ultimo.content.celle.replace(/\./g, "")).toBe("");
  });
  test("la gomma si accende e si spegne scegliendo un filo", async ({ page, context }) => {
    await apri(page, context);
    await kit(page).click();
    const gomma = page.getByRole("button", { name: "Gomma" });
    await gomma.click();
    await expect(gomma).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("radio", { name: "Filo rosa" }).click();
    await expect(gomma).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByRole("radio", { name: "Filo rosa" })).toHaveAttribute("aria-checked", "true");
  });
  test("con il secchiello si colora tutta la tela e il colore si salva", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await kit(page).click();
    await page.getByRole("button", { name: "Secchiello: colora tutta la tela" }).click();
    await expect(page.getByText("Colore della tela")).toBeVisible();
    await page.getByRole("radio", { name: "Tela Verde" }).click();
    await expect.poll(() => richiesteA(chiamate, "moodboard_items", "POST").length, { timeout: 10_000 }).toBeGreaterThan(0);
    const c = richiesteA(chiamate, "moodboard_items", "POST").at(-1)!.corpo as { content: { fondo?: string } };
    expect(c.content.fondo).toBe("verde");
  });
  test("'Fine ricamo' torna alla cassettiera e salva subito quello che manca", async ({ page, context }) => {
    const { chiamate } = await apri(page, context);
    await kit(page).click();
    await disegna(page);
    await page.getByRole("button", { name: "Fine ricamo" }).click();
    await expect(tela(page)).toHaveCount(0);
    await expect(kit(page)).toBeVisible();
    await expect.poll(() => richiesteA(chiamate, "moodboard_items", "POST").length).toBe(1);
  });
  test("la tela con già dei punti non dice più 'la tela è vuota'", async ({ page, context }) => {
    await apri(page, context, { elementi: [{ id: "r1", member_id: "m-io", kind: "ricamo", content: { celle: "0".repeat(10) + ".".repeat(4790) }, x: 50, y: 66, width: 100, rotation: 0, z: 0 }] });
    await expect(page.getByText("La tela è vuota.")).toHaveCount(0);
  });
});

test.describe("doppio fondo e toppe del totem", () => {
  test("le toppe del mio totem stanno sotto un doppio fondo: tre tocchi lo aprono e le mostrano", async ({ page, context }) => {
    await apri(page, context, { totem: "IMPEGNO_BASSO_RICEVE_TUTTO" });
    await apriCassetto(page, "Simboli");
    const doppio = page.locator("button[aria-label^=\"C'è un doppio fondo\"]:visible").first();
    await expect(doppio).toBeVisible();
    await expect(page.getByRole("button", { name: "Attacca alla tela: Christmas oreo" })).toHaveCount(0);
    for (let i = 0; i < 3; i++) await page.locator("button[aria-label^=\"C'è un doppio fondo\"]:visible").first().click();
    await expect(page.getByText("✦ Hai scoperto il doppio fondo!! ✦")).toBeVisible();
    await expect(page.getByRole("button", { name: "Attacca alla tela: Christmas oreo" })).toBeVisible();
  });
  test("il doppio fondo scoperto resta scoperto: lo ricorda il telefono", async ({ page, context }) => {
    await apri(page, context, { totem: "IMPEGNO_BASSO_RICEVE_TUTTO" });
    await apriCassetto(page, "Simboli");
    for (let i = 0; i < 3; i++) await page.locator("button[aria-label^=\"C'è un doppio fondo\"]:visible").first().click();
    await expect(page.getByRole("button", { name: "Attacca alla tela: Christmas oreo" })).toBeVisible();
    // il telefono se lo ricorda dopo l'animazione di scoperta
    await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("doppio-fondo:")).length), { timeout: 10_000 }).toBe(1);
    await page.reload();
    await apriCassetto(page, "Simboli");
    await expect(page.getByRole("button", { name: "Attacca alla tela: Christmas oreo" })).toBeVisible();
  });
  test("le toppe di un altro totem non compaiono nel mio cassetto", async ({ page, context }) => {
    await apri(page, context, { totem: "IMPEGNO_ALTO_RICEVE_TUTTO" });
    await apriCassetto(page, "Simboli");
    for (let i = 0; i < 3; i++) await page.locator("button[aria-label^=\"C'è un doppio fondo\"]:visible").first().click();
    await expect(page.getByRole("button", { name: "Attacca alla tela: carry" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Attacca alla tela: Christmas oreo" })).toHaveCount(0);
  });
});

test.describe("sicurezza e stabilità", () => {
  test("la pagina sta nello schermo e non dà errori di codice", async ({ page, context }) => {
    const errori: string[] = [];
    page.on("pageerror", (e) => errori.push(e.message));
    await apri(page, context, { elementi: [toppa("e1", "luna"), toppa("e2", "stella", { x: 30, y: 30 })] });
    await apriCassetto(page, "Simboli");
    await expect(elementi(page)).toHaveCount(2);
    const w = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, finestra: window.innerWidth }));
    expect(w.doc).toBeLessThanOrEqual(w.finestra);
    expect(errori).toEqual([]);
  });
});
