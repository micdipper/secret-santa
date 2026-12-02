import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { entraComeUtente } from "./accesso";
import { chiamateA, simulaSupabase, type Risposta, type Tabelle } from "./supabase-finto";

// Santa Chat: l'elenco delle conversazioni (pagina "server") e la chat vera (nel telefono). Database e accesso finti.
const ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const IO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ADESSO = () => new Date().toISOString();
const IERI = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
};

type Riga = Record<string, unknown>;
// io, Giulia (che ho pescato) e Marco (il mio Babbo, che io non so): tutti con la busta aperta di base
const membri = (aperte: Record<string, boolean> = {}): Riga[] => [
  { id: "m-io", group_id: ID, display_name: "Marzia Rossi", user_id: IO, envelope_opened_at: aperte["io"] === false ? null : "2026-12-01T10:00:00Z", moodboard_items: [{ count: 0 }] },
  { id: "m-giulia", group_id: ID, display_name: "Giulia Bianchi", user_id: "u-giulia", envelope_opened_at: aperte["giulia"] === false ? null : "2026-12-01T10:00:00Z" },
  { id: "m-marco", group_id: ID, display_name: "Marco Verdi", user_id: "u-marco", envelope_opened_at: aperte["marco"] === false ? null : "2026-12-01T10:00:00Z" },
];
const msg = (id: string, dalBabbo: boolean, testo: string, quando = ADESSO()) => ({ id, dal_babbo: dalBabbo, testo, created_at: quando });

// ------------------------------------------------------------------ elenco delle conversazioni (server)
async function apriElenco(page: Page, context: BrowserContext, o: { stato?: string; aperte?: Record<string, boolean>; abbinamento?: boolean; conteggio?: number } = {}) {
  await entraComeUtente(page, context, {
    utente: IO,
    gruppo: { id: ID, name: "Amici di prova", invite_code: "inv", status: o.stato ?? "estratto" },
    mioMembro: "m-io",
    tabelle: {
      group_members: membri(o.aperte),
      assignments: o.abbinamento === false ? [] : [{ group_id: ID, giver_member_id: "m-io", receiver_member_id: "m-giulia" }],
      profiles: [],
    },
  });
  const chiamate = await simulaSupabase(page, { tabelle: { santa_messages: { HEAD: o.conteggio ?? 0 } } });
  await page.goto(`/gruppo/${ID}/santa-chat`);
  return chiamate;
}

test.describe("elenco: quando la Santa Chat si apre", () => {
  test("prima dell'estrazione è chiusa e lo spiega", async ({ page, context }) => {
    await apriElenco(page, context, { stato: "aperto" });
    await expect(page.getByRole("heading", { name: "Non è ancora il momento" })).toBeVisible();
    await expect(page.getByText("La Santa Chat si apre dopo l'estrazione, quando tutti avranno aperto la propria busta.")).toBeVisible();
    await expect(page.getByRole("link", { name: /Scrivi a|Il tuo Babbo Natale/ })).toHaveCount(0);
  });
  test("dopo l'estrazione, se non hai ancora aperto la tua busta, ti manda ad aprirla", async ({ page, context }) => {
    await apriElenco(page, context, { aperte: { io: false } });
    await expect(page.getByText("Prima apri la tua busta: la Santa Chat si apre quando tutti avranno scoperto a chi fare il regalo.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Apri la busta" })).toHaveAttribute("href", `/gruppo/${ID}/busta`);
  });
  test("se manca una sola busta dice 'Manca solo' con il nome", async ({ page, context }) => {
    await apriElenco(page, context, { aperte: { marco: false } });
    await expect(page.getByText("Si apre quando tutti avranno aperto la busta. Manca solo: Marco.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Apri la busta" })).toHaveCount(0);
  });
  test("se ne mancano di più dice 'Mancano' con i nomi", async ({ page, context }) => {
    await apriElenco(page, context, { aperte: { marco: false, giulia: false } });
    await expect(page.getByText("Si apre quando tutti avranno aperto la busta. Mancano: Giulia, Marco.")).toBeVisible();
  });
  test("quando tutti hanno aperto la busta si vedono le due conversazioni e la regola dei messaggi", async ({ page, context }) => {
    await apriElenco(page, context);
    await expect(page.getByRole("heading", { name: "Santa Chat" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Scrivi a Giulia/ })).toHaveAttribute("href", `/gruppo/${ID}/chat?con=pescato`);
    await expect(page.getByText("Non saprà che sei tu")).toBeVisible();
    await expect(page.getByRole("link", { name: /Il tuo Babbo Natale/ })).toHaveAttribute("href", `/gruppo/${ID}/chat?con=babbo`);
    await expect(page.getByText("Lui sa chi sei, tu no")).toBeVisible();
    await expect(page.getByText("5 messaggi a testa al giorno, 50 caratteri l'uno. I nomi del gruppo diventano asterischi.")).toBeVisible();
  });
  test("non rivela mai il nome del tuo Babbo Natale (nemmeno nel testo della pagina)", async ({ page, context }) => {
    await apriElenco(page, context);
    await expect(page.getByRole("link", { name: /Il tuo Babbo Natale/ })).toBeVisible();
    const testo = await page.locator("main").innerText();
    expect(testo).not.toContain("Marco");
  });
  test("la persona pescata si nomina solo col nome di battesimo", async ({ page, context }) => {
    await apriElenco(page, context);
    await expect(page.getByText("Scrivi a Giulia", { exact: true })).toBeVisible();
    await expect(page.getByText("Bianchi")).toHaveCount(0);
  });
  test("senza abbinamento resta solo la conversazione col tuo Babbo", async ({ page, context }) => {
    await apriElenco(page, context, { abbinamento: false });
    await expect(page.getByRole("link", { name: /Scrivi a/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Il tuo Babbo Natale/ })).toBeVisible();
  });
  test("il pallino dei messaggi nuovi mostra quanti sono", async ({ page, context }) => {
    await apriElenco(page, context, { conteggio: 3 });
    await expect(page.getByRole("link", { name: /Il tuo Babbo Natale/ }).getByText(/Messaggi nuovi:\s*3/)).toBeVisible();
  });
  test("senza messaggi nuovi il pallino non c'è", async ({ page, context }) => {
    await apriElenco(page, context, { conteggio: 0 });
    await expect(page.getByRole("link", { name: /Il tuo Babbo Natale/ })).toBeVisible();
    await expect(page.getByText("Messaggi nuovi:")).toHaveCount(0);
  });
  test("con più di 9 messaggi nuovi il pallino dice 9+", async ({ page, context }) => {
    await apriElenco(page, context, { conteggio: 25 });
    await expect(page.getByText("9+").first()).toBeVisible();
  });
});

// ------------------------------------------------------------------ la chat vera (nel telefono)
type Opzioni = {
  con?: "babbo" | "pescato";
  stato?: string;
  aperte?: Record<string, boolean>;
  abbinamento?: boolean;
  messaggi?: Riga[];
  rpc?: Record<string, Risposta | ((c: unknown) => Risposta)>;
  tabelle?: Tabelle;
};
async function apriChat(page: Page, context: BrowserContext, o: Opzioni = {}) {
  const stato = { messaggi: [...(o.messaggi ?? [])] };
  await entraComeUtente(page, context, { utente: IO, gruppo: { id: ID, name: "Amici di prova", invite_code: "inv", status: o.stato ?? "estratto" }, mioMembro: "m-io", tabelle: { group_members: membri(o.aperte) } });
  const chiamate = await simulaSupabase(page, {
    rpc: {
      invia_santa_message: (c) => {
        const corpo = c as { p_dal_babbo: boolean; p_testo: string };
        const m = msg(`nuovo-${stato.messaggi.length + 1}`, corpo.p_dal_babbo, corpo.p_testo);
        stato.messaggi.push(m);
        return m;
      },
      ...o.rpc,
    },
    tabelle: {
      groups: { GET: [{ name: "Amici di prova", status: o.stato ?? "estratto" }] },
      group_members: { GET: membri(o.aperte) },
      assignments: { GET: o.abbinamento === false ? [] : [{ receiver_member_id: "m-giulia" }] },
      profiles: { GET: [] },
      santa_messages: { GET: () => stato.messaggi },
      ...o.tabelle,
    },
  });
  await page.goto(`/gruppo/${ID}/chat?con=${o.con ?? "babbo"}`);
  return { chiamate, stato };
}
const campo = (page: Page) => page.locator("#messaggio");
// Il fumetto compare subito, ancora "provvisorio" (Invio…): il messaggio è davvero partito quando "Invio…" sparisce.
const confermato = async (page: Page, classe: "babbo" | "pescato", testo: string) => {
  await expect(page.locator(`.fumetto-${classe}`, { hasText: testo })).toHaveCount(1);
  await expect(page.getByText("Invio…")).toHaveCount(0);
};
const scrivi = async (page: Page, testo: string) => {
  await campo(page).fill(testo);
  await campo(page).press("Enter");
};

test.describe("chat: quando non si può entrare", () => {
  test("prima dell'estrazione rimanda alla pagina che spiega", async ({ page, context }) => {
    await apriChat(page, context, { stato: "aperto" });
    await page.waitForURL(new RegExp(`/gruppo/${ID}/santa-chat$`), { timeout: 15_000 });
  });
  test("se manca una busta rimanda alla pagina che spiega (anche scrivendo l'indirizzo a mano)", async ({ page, context }) => {
    await apriChat(page, context, { aperte: { marco: false }, con: "pescato" });
    await page.waitForURL(new RegExp(`/gruppo/${ID}/santa-chat$`), { timeout: 15_000 });
  });
  test("senza abbinamento non si può scrivere alla persona pescata: si torna alla pagina del gruppo", async ({ page, context }) => {
    await apriChat(page, context, { con: "pescato", abbinamento: false });
    await page.waitForURL(new RegExp(`/gruppo/${ID}$`), { timeout: 15_000 });
  });
});

test.describe("chat: le due conversazioni", () => {
  test("con il tuo Babbo: non sa chi è, il testo lo dice e il campo parla al Babbo", async ({ page, context }) => {
    await apriChat(page, context, { con: "babbo" });
    await expect(page.getByText("Con il tuo Babbo Natale. Lui sa chi sei, tu no.")).toBeVisible();
    await expect(page.getByText("Il tuo Babbo Natale non ha ancora scritto. Puoi iniziare tu: leggerà solo lui.")).toBeVisible();
    await expect(campo(page)).toHaveAttribute("placeholder", "Scrivi al tuo Babbo Natale…");
    await expect(page.getByLabel("Messaggio per il tuo Babbo Natale")).toBeVisible();
    await expect(page.getByRole("link", { name: "Torna alla Santa Chat" })).toHaveAttribute("href", `/gruppo/${ID}/santa-chat`);
  });
  test("con la persona pescata: il suo nome intero, 'non sa che sei tu', e il suggerimento per rompere il ghiaccio", async ({ page, context }) => {
    await apriChat(page, context, { con: "pescato" });
    await expect(page.getByText("Con Giulia Bianchi. Non sa che sei tu: occhio a come scrivi!")).toBeVisible();
    await expect(page.getByText("Rompi il ghiaccio con Giulia Bianchi")).toBeVisible();
    await expect(campo(page)).toHaveAttribute("placeholder", "Scrivi a Giulia Bianchi…");
  });
  test("non compare mai il nome del Babbo nella conversazione con il Babbo", async ({ page, context }) => {
    await apriChat(page, context, { con: "babbo", messaggi: [msg("1", true, "ciao dal Babbo")] });
    await expect(page.getByText("ciao dal Babbo")).toBeVisible();
    const testo = await page.locator("main").innerText();
    for (const nome of ["Marco", "Verdi", "Giulia"]) expect(testo).not.toContain(nome);
  });
});

test.describe("chat: come si vedono i messaggi", () => {
  const tutti = [msg("1", true, "Ciao dal Babbo"), msg("2", false, "Ciao Babbo!")];

  test("come chi riceve: i miei a destra in feltro, quelli del Babbo a sinistra in vermiglio", async ({ page, context }) => {
    await apriChat(page, context, { con: "babbo", messaggi: tutti });
    const babbo = page.locator(".fumetto-babbo", { hasText: "Ciao dal Babbo" });
    const mio = page.locator(".fumetto-pescato", { hasText: "Ciao Babbo!" });
    await expect(babbo).toBeVisible();
    const larghezza = page.viewportSize()!.width;
    expect((await babbo.boundingBox())!.x + (await babbo.boundingBox())!.width / 2).toBeLessThan(larghezza / 2 + 40);
    expect((await mio.boundingBox())!.x + (await mio.boundingBox())!.width / 2).toBeGreaterThan(larghezza / 2 - 40);
    expect((await mio.boundingBox())!.x).toBeGreaterThan((await babbo.boundingBox())!.x);
  });
  test("come Babbo: i miei (vermiglio) a destra, quelli della persona pescata (feltro) a sinistra", async ({ page, context }) => {
    await apriChat(page, context, { con: "pescato", messaggi: tutti });
    const mio = page.locator(".fumetto-babbo", { hasText: "Ciao dal Babbo" });
    const suo = page.locator(".fumetto-pescato", { hasText: "Ciao Babbo!" });
    await expect(mio).toBeVisible();
    expect((await mio.boundingBox())!.x).toBeGreaterThan((await suo.boundingBox())!.x);
  });
  test("i colori sono per ruolo, uguali da tutte e due le parti", async ({ page, context }) => {
    await apriChat(page, context, { con: "babbo", messaggi: tutti });
    await expect(page.locator(".fumetto-babbo")).toHaveCount(1);
    await expect(page.locator(".fumetto-pescato")).toHaveCount(1);
    const colore = (sel: string) => page.locator(sel).evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(await colore(".fumetto-babbo")).not.toBe(await colore(".fumetto-pescato"));
  });
  test("le etichette dei giorni: Oggi e Ieri, e 'inviato ✓' solo sull'ultimo messaggio mio", async ({ page, context }) => {
    await apriChat(page, context, { con: "babbo", messaggi: [msg("1", true, "ieri dal Babbo", IERI()), msg("2", false, "ieri io", IERI()), msg("3", false, "oggi io 1"), msg("4", false, "oggi io 2")] });
    await expect(page.getByText("Ieri", { exact: true })).toBeVisible();
    await expect(page.getByText("Oggi", { exact: true })).toBeVisible();
    await expect(page.getByText(/inviato ✓/)).toHaveCount(1);
    await expect(page.locator("li", { hasText: "oggi io 2" }).getByText(/inviato ✓/)).toBeVisible();
  });
  test("ricorda l'ultimo messaggio letto (per il pallino): è l'ora dell'ultimo messaggio", async ({ page, context }) => {
    const ultimo = ADESSO();
    await apriChat(page, context, { con: "babbo", messaggi: [msg("1", true, "ciao", IERI()), msg("2", true, "ancora", ultimo)] });
    await expect(page.getByText("ancora")).toBeVisible();
    await expect.poll(() => page.evaluate(() => localStorage.getItem("santa-chat-letto:m-io:pescato"))).toBe(ultimo);
  });
  test("per il Babbo la chiave dell'ultimo letto è quella della persona pescata, con il suo ruolo", async ({ page, context }) => {
    const ultimo = ADESSO();
    await apriChat(page, context, { con: "pescato", messaggi: [msg("1", false, "ciao", ultimo)] });
    await expect(page.getByText("ciao")).toBeVisible();
    await expect.poll(() => page.evaluate(() => localStorage.getItem("santa-chat-letto:m-giulia:babbo"))).toBe(ultimo);
  });
});

test.describe("chat: scrivere", () => {
  test("Invio manda il messaggio: arriva al database con i dati giusti, compare nella chat e il campo si svuota", async ({ page, context }) => {
    const { chiamate } = await apriChat(page, context, { con: "babbo" });
    await scrivi(page, "Ciao Babbo, che regalo mi fai?");
    await confermato(page, "pescato", "Ciao Babbo, che regalo mi fai?");
    await expect(campo(page)).toHaveValue("");
    expect(chiamateA(chiamate, "invia_santa_message")[0].corpo).toEqual({ p_group: ID, p_dal_babbo: false, p_testo: "Ciao Babbo, che regalo mi fai?" });
    await expect(page.getByText(/inviato ✓/)).toBeVisible();
  });
  test("chi scrive alla persona pescata manda il messaggio come Babbo", async ({ page, context }) => {
    const { chiamate } = await apriChat(page, context, { con: "pescato" });
    await scrivi(page, "Ti piace il cioccolato?");
    await confermato(page, "babbo", "Ti piace il cioccolato?");
    expect(chiamateA(chiamate, "invia_santa_message")[0].corpo).toEqual({ p_group: ID, p_dal_babbo: true, p_testo: "Ti piace il cioccolato?" });
  });
  test("il tasto di invio è spento con il campo vuoto o con soli spazi, acceso con del testo, e funziona col tocco", async ({ page, context }) => {
    const { chiamate } = await apriChat(page, context);
    const invia = page.getByRole("button", { name: "Invia" });
    await expect(invia).toBeDisabled();
    await campo(page).fill("     ");
    await expect(invia).toBeDisabled();
    await campo(page).fill("Ciao");
    await expect(invia).toBeEnabled();
    await invia.click();
    await confermato(page, "pescato", "Ciao");
    expect(chiamateA(chiamate, "invia_santa_message")).toHaveLength(1);
  });
  test("Maiusc+Invio va a capo e non manda", async ({ page, context }) => {
    const { chiamate } = await apriChat(page, context);
    await campo(page).fill("riga uno");
    await campo(page).press("Shift+Enter");
    await campo(page).pressSequentially("riga due");
    await expect(campo(page)).toHaveValue("riga uno\nriga due");
    expect(chiamateA(chiamate, "invia_santa_message")).toHaveLength(0);
  });
  test("un messaggio vuoto con Invio non parte", async ({ page, context }) => {
    const { chiamate } = await apriChat(page, context);
    await campo(page).press("Enter");
    expect(chiamateA(chiamate, "invia_santa_message")).toHaveLength(0);
  });
  test("massimo 50 caratteri: il campo taglia quello che si incolla e il contatore lo dice", async ({ page, context }) => {
    await apriChat(page, context);
    await campo(page).fill("x".repeat(60));
    await expect(campo(page)).toHaveValue("x".repeat(50));
    await expect(page.getByText("50/50")).toBeVisible();
    await campo(page).fill("abc");
    await expect(page.getByText("3/50")).toBeVisible();
  });
  test("il contatore dei messaggi rimasti scende, con 'resta 1 messaggio' al singolare", async ({ page, context }) => {
    await apriChat(page, context);
    await expect(page.getByText("Ti restano 5 messaggi oggi")).toBeVisible();
    await scrivi(page, "uno");
    await expect(page.getByText("Ti restano 4 messaggi oggi")).toBeVisible();
    await apriChat(page, context, { messaggi: [1, 2, 3, 4].map((i) => msg(String(i), false, `m${i}`)) });
    await expect(page.getByText("Ti resta 1 messaggio oggi")).toBeVisible();
  });
  test("la persona vede 'Invio…' finché il database non risponde", async ({ page, context }) => {
    await apriChat(page, context);
    await page.route(/rpc\/invia_santa_message/, async (route) => {
      await new Promise((r) => setTimeout(r, 1200));
      await route.fulfill({ json: msg("lento", false, "lentissimo") });
    });
    await scrivi(page, "lentissimo");
    await expect(page.getByText("Invio…")).toBeVisible();
    await expect(page.getByText("Invio…")).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator(".fumetto-pescato", { hasText: "lentissimo" })).toHaveCount(1);
  });
});

test.describe("chat: il database dice di no", () => {
  test("se rifiuta, mostra il suo messaggio e rimette il testo nel campo per riprovare", async ({ page, context }) => {
    await apriChat(page, context, { rpc: { invia_santa_message: { errore: "Per oggi hai finito i tuoi 5 messaggi: domani ne avrai altri 5" } } });
    await scrivi(page, "provo a scrivere");
    await expect(page.getByText("Per oggi hai finito i tuoi 5 messaggi: domani ne avrai altri 5").first()).toBeVisible();
    await expect(campo(page)).toHaveValue("provo a scrivere");
    await expect(page.locator(".fumetto-pescato", { hasText: "provo a scrivere" })).toHaveCount(0);
  });
  test("senza rete dice di controllare la connessione, senza dettagli tecnici, e non perde il testo", async ({ page, context }) => {
    await apriChat(page, context);
    await page.route(/rpc\/invia_santa_message/, (route) => route.abort());
    await scrivi(page, "ci sei?");
    await expect(page.getByText("Messaggio non inviato: controlla la connessione e riprova.")).toBeVisible();
    await expect(campo(page)).toHaveValue("ci sei?");
    await expect(page.getByText(/Failed to fetch/)).toHaveCount(0);
  });
  test("se i nomi sono stati coperti da asterischi lo dice e mostra il testo coperto", async ({ page, context }) => {
    await apriChat(page, context, { rpc: { invia_santa_message: (c) => msg("c1", false, (c as { p_testo: string }).p_testo.replace("Giulia", "******")) } });
    await scrivi(page, "sei Giulia?");
    await expect(page.getByText("Alcuni nomi sono diventati asterischi, per evitare spoiler.")).toBeVisible();
    await expect(page.locator(".fumetto-pescato", { hasText: "sei ******?" })).toHaveCount(1);
    await expect(page.getByText("sei Giulia?")).toHaveCount(0);
  });
  test("un messaggio senza nomi non mostra nessun avviso", async ({ page, context }) => {
    await apriChat(page, context);
    await scrivi(page, "ciao a tutti");
    await expect(page.locator(".fumetto-pescato", { hasText: "ciao a tutti" })).toHaveCount(1);
    await expect(page.getByText("asterischi")).toHaveCount(0);
  });
});

test.describe("chat: il limite di 5 messaggi al giorno", () => {
  const miei = (n: number, quando = ADESSO()) => Array.from({ length: n }, (_, i) => msg(`m${i}`, false, `mio ${i + 1}`, quando));

  test("con 5 messaggi miei oggi il campo si spegne e lo dice", async ({ page, context }) => {
    await apriChat(page, context, { messaggi: miei(5) });
    await expect(campo(page)).toBeDisabled();
    await expect(campo(page)).toHaveAttribute("placeholder", "Per oggi hai finito: a domani!");
    await expect(page.getByText("Per oggi hai finito i tuoi 5 messaggi: domani ne avrai altri 5.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Invia" })).toBeDisabled();
  });
  test("i messaggi di ieri non contano", async ({ page, context }) => {
    await apriChat(page, context, { messaggi: miei(5, IERI()) });
    await expect(campo(page)).toBeEnabled();
    await expect(page.getByText("Ti restano 5 messaggi oggi")).toBeVisible();
  });
  test("contano solo i miei: quelli dell'altro non mi tolgono messaggi", async ({ page, context }) => {
    await apriChat(page, context, { con: "babbo", messaggi: Array.from({ length: 5 }, (_, i) => msg(`b${i}`, true, `babbo ${i + 1}`)) });
    await expect(campo(page)).toBeEnabled();
    await expect(page.getByText("Ti restano 5 messaggi oggi")).toBeVisible();
  });
  test("il limite vale per ruolo: da Babbo 5 miei dal Babbo bloccano, ma 5 messaggi 'da pescato' non contano", async ({ page, context }) => {
    await apriChat(page, context, { con: "pescato", messaggi: [...miei(5).map((m) => ({ ...m, dal_babbo: false })), msg("x", true, "uno da Babbo")] });
    await expect(page.getByText("Ti restano 4 messaggi oggi")).toBeVisible();
  });
});

test.describe("chat: messaggi nuovi e premi", () => {
  test("tornando sull'app (il telefono riapre la pagina) i messaggi nuovi compaiono senza ricaricare", async ({ page, context }) => {
    const { stato } = await apriChat(page, context, { con: "babbo", messaggi: [msg("1", true, "primo")] });
    await expect(page.getByText("primo")).toBeVisible();
    stato.messaggi.push(msg("2", true, "arrivato mentre ero via"));
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(page.getByText("arrivato mentre ero via")).toBeVisible();
    await expect(page.getByText("primo")).toBeVisible();
  });
  test("il primo messaggio fa controllare i premi (il Taglio Super), una volta sola", async ({ page, context }) => {
    await page.addInitScript(() => {
      (window as unknown as { controlli: number }).controlli = 0;
      window.addEventListener("controlla-premi", () => ((window as unknown as { controlli: number }).controlli += 1));
    });
    await apriChat(page, context);
    await scrivi(page, "primo");
    await confermato(page, "pescato", "primo");
    await scrivi(page, "secondo");
    await confermato(page, "pescato", "secondo");
    const controlli = () => page.evaluate(() => (window as unknown as { controlli: number }).controlli);
    await expect.poll(controlli).toBe(1); // dopo il primo messaggio confermato, e mai di più dopo il secondo
  });
  test("se il primo messaggio non parte, i premi non vengono controllati", async ({ page, context }) => {
    await page.addInitScript(() => {
      (window as unknown as { controlli: number }).controlli = 0;
      window.addEventListener("controlla-premi", () => ((window as unknown as { controlli: number }).controlli += 1));
    });
    await apriChat(page, context, { rpc: { invia_santa_message: { errore: "no" } } });
    await scrivi(page, "primo");
    await expect(page.getByText("no", { exact: true }).first()).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { controlli: number }).controlli)).toBe(0);
  });
});
