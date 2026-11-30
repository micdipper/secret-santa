import { expect, test, type Page, type Route } from "@playwright/test";

// La pagina dell'invito è la porta d'ingresso di tutti gli amici. Il database (Supabase) è finto: risposte fisse,
// così il test è sempre uguale e non crea mai accessi veri.
const CODICE = "codice-di-prova";
const GRUPPO = "11111111-1111-4111-8111-111111111111";

type Riga = { member_id: string; display_name: string; claimed: boolean; login_email: string | null };
const RIGHE: Riga[] = [
  { member_id: "m1", display_name: "Giulia", claimed: true, login_email: "giulia@users.secretsanta.local" },
  { member_id: "m2", display_name: "Marco", claimed: false, login_email: null },
  { member_id: "m3", display_name: "Sara", claimed: false, login_email: null },
];
const lobby = (righe: Riga[], stato = "aperto") =>
  righe.map((r) => ({ group_id: GRUPPO, group_name: "Amici di prova", group_status: stato, exchange_date: null, look: null, ...r }));

type Chiamata = { url: string; corpo: unknown };
async function preparaSupabase(page: Page, opzioni: { righe: Riga[]; stato?: string; accesso?: (r: Route) => Promise<void>; rpc?: Record<string, (corpo: unknown) => unknown> }) {
  const chiamate: Chiamata[] = [];
  // tutto ciò che va a Supabase e non è previsto riceve una risposta vuota: nessuna rete vera
  await page.route(/supabase\.co/, async (route) => {
    chiamate.push({ url: route.request().url(), corpo: route.request().postData() });
    await route.fulfill({ status: 200, json: [] });
  });
  await page.route(/rest\/v1\/rpc\/get_lobby/, async (route) => {
    chiamate.push({ url: route.request().url(), corpo: route.request().postDataJSON() });
    await route.fulfill({ json: lobby(opzioni.righe, opzioni.stato) });
  });
  for (const [nome, risposta] of Object.entries(opzioni.rpc ?? {})) {
    await page.route(new RegExp(`rest/v1/rpc/${nome}`), async (route) => {
      const corpo = route.request().postDataJSON();
      chiamate.push({ url: route.request().url(), corpo });
      await route.fulfill({ json: risposta(corpo) as object });
    });
  }
  if (opzioni.accesso) {
    const rispondi = opzioni.accesso;
    await page.route(/auth\/v1\//, async (route) => {
      chiamate.push({ url: route.request().url(), corpo: route.request().postData() });
      await rispondi(route);
    });
  }
  return chiamate;
}

const SESSIONE = (id: string) => ({
  access_token: "token-finto",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: "refresh-finto",
  user: { id, aud: "authenticated", role: "authenticated", email: `${id}@users.secretsanta.local`, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
});

test("un invito che non esiste dice 'Invito non valido'", async ({ page }) => {
  await preparaSupabase(page, { righe: [] });
  await page.goto(`/invito/${CODICE}`);
  await expect(page.getByRole("heading", { name: "Invito non valido" })).toBeVisible();
});

test("la lista mostra il nome del gruppo e tutti i nomi, e chiede il codice giusto al database", async ({ page }) => {
  const chiamate = await preparaSupabase(page, { righe: RIGHE });
  await page.goto(`/invito/${CODICE}`);
  await expect(page.getByRole("heading", { name: "Amici di prova" })).toBeVisible();
  for (const r of RIGHE) await expect(page.getByRole("button", { name: r.display_name })).toBeVisible();
  const richiestaLobby = chiamate.find((c) => c.url.includes("get_lobby"));
  expect(richiestaLobby?.corpo).toEqual({ p_invite_code: CODICE });
});

test("i nomi sono tasti grandi abbastanza per il dito (≥ 44px)", async ({ page }) => {
  await preparaSupabase(page, { righe: RIGHE });
  await page.goto(`/invito/${CODICE}`);
  for (const r of RIGHE) expect((await page.getByRole("button", { name: r.display_name }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("dopo l'estrazione si può toccare solo un nome già preso (per rientrare): gli altri sono spenti", async ({ page }) => {
  await preparaSupabase(page, { righe: RIGHE, stato: "estratto" });
  await page.goto(`/invito/${CODICE}`);
  await expect(page.getByRole("button", { name: "Giulia" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Marco" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Sara" })).toBeDisabled();
  await expect(page.getByText("L'estrazione è già stata fatta")).toBeVisible();
});

test("toccare un nome libero chiede di scegliere una password; 'Non sono…' torna alla lista", async ({ page }) => {
  await preparaSupabase(page, { righe: RIGHE });
  await page.goto(`/invito/${CODICE}`);
  await page.getByRole("button", { name: "Marco" }).click();
  await expect(page.getByRole("heading", { name: "Ciao, Marco!" })).toBeVisible();
  await expect(page.getByLabel("Scegli una password")).toBeVisible();
  await page.getByRole("button", { name: "Non sono Marco" }).click();
  await expect(page.getByRole("heading", { name: "Chi sei?" })).toBeVisible();
});

test("password di 7 caratteri: messaggio chiaro e nessuna richiesta di accesso", async ({ page }) => {
  const chiamate = await preparaSupabase(page, { righe: RIGHE });
  await page.goto(`/invito/${CODICE}`);
  await page.getByRole("button", { name: "Marco" }).click();
  await page.getByLabel("Scegli una password").fill("1234567");
  await page.getByRole("button", { name: "Entra" }).click();
  await expect(page.getByText("La password deve avere almeno 8 caratteri.")).toBeVisible();
  expect(chiamate.filter((c) => c.url.includes("/auth/v1/") || c.url.includes("claim_member"))).toEqual([]);
});

test("password di oltre 72 byte: messaggio chiaro e nessuna richiesta", async ({ page }) => {
  const chiamate = await preparaSupabase(page, { righe: RIGHE });
  await page.goto(`/invito/${CODICE}`);
  await page.getByRole("button", { name: "Marco" }).click();
  await page.getByLabel("Scegli una password").fill("x".repeat(73));
  await page.getByRole("button", { name: "Entra" }).click();
  await expect(page.getByText("troppo lunga")).toBeVisible();
  expect(chiamate.filter((c) => c.url.includes("/auth/v1/"))).toEqual([]);
});

test("un nome già preso chiede 'La tua password' (non 'scegli')", async ({ page }) => {
  await preparaSupabase(page, { righe: RIGHE });
  await page.goto(`/invito/${CODICE}`);
  await page.getByRole("button", { name: "Giulia" }).click();
  await expect(page.getByRole("heading", { name: "Bentornato, Giulia" })).toBeVisible();
  await expect(page.getByLabel("La tua password", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ho dimenticato la password" })).toBeVisible();
});

test("password dimenticata: senza codice o con password corta dà un messaggio chiaro, senza chiamare il database", async ({ page }) => {
  const chiamate = await preparaSupabase(page, { righe: RIGHE });
  await page.goto(`/invito/${CODICE}`);
  await page.getByRole("button", { name: "Giulia" }).click();
  await page.getByRole("button", { name: "Ho dimenticato la password" }).click();
  await expect(page.getByRole("heading", { name: "Nuova password" })).toBeVisible();
  await expect(page.getByLabel("Codice di recupero")).toBeVisible();
  await page.getByLabel("Nuova password").fill("password-lunga-ok");
  await page.getByRole("button", { name: "Cambia password ed entra" }).click();
  await expect(page.getByText("Scrivi il tuo codice di recupero.")).toBeVisible();
  await page.getByLabel("Codice di recupero").fill("AAAA-BBBB-CCCC-DDDD");
  await page.getByLabel("Nuova password").fill("corta");
  await page.getByRole("button", { name: "Cambia password ed entra" }).click();
  await expect(page.getByText("almeno 8 caratteri")).toBeVisible();
  expect(chiamate.filter((c) => c.url.includes("recupera_con_codice"))).toEqual([]);
  await page.getByRole("button", { name: "Ricordo la password" }).click();
  await expect(page.getByRole("heading", { name: "Bentornato, Giulia" })).toBeVisible();
});

test("codice di recupero sbagliato: 'Il codice non è giusto', nessun accesso, si resta nell'invito", async ({ page }) => {
  const chiamate = await preparaSupabase(page, { righe: RIGHE, rpc: { recupera_con_codice: () => [{ esito: "sbagliato", login_email: null, group_id: null }] } });
  await page.goto(`/invito/${CODICE}`);
  await page.getByRole("button", { name: "Giulia" }).click();
  await page.getByRole("button", { name: "Ho dimenticato la password" }).click();
  await page.getByLabel("Codice di recupero").fill("AAAA-BBBB-CCCC-DDDD");
  await page.getByLabel("Nuova password").fill("password-lunga-ok");
  await page.getByRole("button", { name: "Cambia password ed entra" }).click();
  await expect(page.getByText("Il codice non è giusto. Controllalo e riprova.")).toBeVisible();
  expect(page.url()).toContain("/invito/");
  expect(chiamate.filter((c) => c.url.includes("/auth/v1/"))).toEqual([]);
  expect(chiamate.find((c) => c.url.includes("recupera_con_codice"))?.corpo).toEqual({ p_member_id: "m1", p_codice: "AAAA-BBBB-CCCC-DDDD", p_password: "password-lunga-ok" });
});

test("senza codice di recupero creato: dice di scrivere a chi gestisce il sito", async ({ page }) => {
  await preparaSupabase(page, { righe: RIGHE, rpc: { recupera_con_codice: () => [{ esito: "senza_codice", login_email: null, group_id: null }] } });
  await page.goto(`/invito/${CODICE}`);
  await page.getByRole("button", { name: "Giulia" }).click();
  await page.getByRole("button", { name: "Ho dimenticato la password" }).click();
  await page.getByLabel("Codice di recupero").fill("AAAA-BBBB-CCCC-DDDD");
  await page.getByLabel("Nuova password").fill("password-lunga-ok");
  await page.getByRole("button", { name: "Cambia password ed entra" }).click();
  await expect(page.getByText("non è mai stato creato un codice di recupero")).toBeVisible();
});

test("codice di recupero giusto: cambia la password, entra e porta alla pagina per creare il codice nuovo", async ({ page }) => {
  await preparaSupabase(page, {
    righe: RIGHE,
    rpc: { recupera_con_codice: () => [{ esito: "ok", login_email: "giulia@users.secretsanta.local", group_id: GRUPPO }] },
    accesso: (route) => route.fulfill({ status: 200, json: SESSIONE("44444444-4444-4444-8444-444444444444") }),
  });
  await page.goto(`/invito/${CODICE}`);
  await page.getByRole("button", { name: "Giulia" }).click();
  await page.getByRole("button", { name: "Ho dimenticato la password" }).click();
  await page.getByLabel("Codice di recupero").fill("AAAA-BBBB-CCCC-DDDD");
  await page.getByLabel("Nuova password").fill("password-lunga-ok");
  await page.getByRole("button", { name: "Cambia password ed entra" }).click();
  await page.waitForURL(new RegExp(`/gruppo/${GRUPPO}/sicurezza\\?nuovo=1`), { timeout: 15_000 });
});

test("password sbagliata per un nome già preso: messaggio con il rimando a 'Ho dimenticato la password'", async ({ page }) => {
  await preparaSupabase(page, {
    righe: RIGHE,
    accesso: (route) => route.fulfill({ status: 400, json: { error: "invalid_grant", error_description: "Invalid login credentials", code: "invalid_credentials" } }),
  });
  await page.goto(`/invito/${CODICE}`);
  await page.getByRole("button", { name: "Giulia" }).click();
  await page.getByLabel("La tua password", { exact: true }).fill("password-sbagliata");
  await page.getByRole("button", { name: "Entra" }).click();
  await expect(page.getByText("Password sbagliata")).toBeVisible();
  await expect(page.getByText("Ho dimenticato la password", { exact: false }).first()).toBeVisible();
  expect(page.url()).toContain("/invito/");
});

test("password vuota per un nome già preso: 'Scrivi la tua password.'", async ({ page }) => {
  await preparaSupabase(page, { righe: RIGHE });
  await page.goto(`/invito/${CODICE}`);
  await page.getByRole("button", { name: "Giulia" }).click();
  await page.getByRole("button", { name: "Entra" }).click();
  await expect(page.getByText("Scrivi la tua password.")).toBeVisible();
});

test("ingresso riuscito di un nome libero: crea l'accesso, prende il nome e porta alla pagina del codice di recupero", async ({ page }) => {
  const chiamate = await preparaSupabase(page, {
    righe: RIGHE,
    rpc: { claim_member: () => null, posti_sito: () => ({ posti_liberi: 500, persone_per_gruppo: 50, accessi_pieni: false }) },
    accesso: (route) => route.fulfill({ status: 200, json: SESSIONE("22222222-2222-4222-8222-222222222222") }),
  });
  await page.goto(`/invito/${CODICE}`);
  await page.getByRole("button", { name: "Marco" }).click();
  await page.getByLabel("Scegli una password").fill("password-lunga-ok");
  await page.getByRole("button", { name: "Entra" }).click();
  await page.waitForURL(new RegExp(`/gruppo/${GRUPPO}/sicurezza\\?nuovo=1`), { timeout: 15_000 });
  const claim = chiamate.find((c) => c.url.includes("claim_member"));
  expect(claim?.corpo).toMatchObject({ p_invite_code: CODICE, p_member_id: "m2" });
  const signup = chiamate.find((c) => c.url.includes("/auth/v1/signup"));
  expect(JSON.parse(String(signup?.corpo))).toMatchObject({ password: "password-lunga-ok" });
  // l'email dell'accesso è finta e generata dal sito, mai scritta dalla persona
  expect(JSON.parse(String(signup?.corpo)).email).toMatch(/^[0-9a-f-]{36}@users\.secretsanta\.local$/);
});

test("se il nome è stato preso un attimo prima, l'errore del database è mostrato e non si va avanti", async ({ page }) => {
  await page.route(/rest\/v1\/rpc\/claim_member/, (route) =>
    route.fulfill({ status: 400, json: { message: "Questo nome è già stato preso. Se è il tuo, chiedi all'organizzatore di liberarlo." } }),
  );
  await preparaSupabase(page, {
    righe: RIGHE,
    rpc: { posti_sito: () => ({ posti_liberi: 500, persone_per_gruppo: 50, accessi_pieni: false }) },
    accesso: (route) => route.fulfill({ status: 200, json: SESSIONE("33333333-3333-4333-8333-333333333333") }),
  });
  await page.route(/rest\/v1\/rpc\/claim_member/, (route) =>
    route.fulfill({ status: 400, json: { message: "Questo nome è già stato preso. Se è il tuo, chiedi all'organizzatore di liberarlo." } }),
  );
  await page.goto(`/invito/${CODICE}`);
  await page.getByRole("button", { name: "Marco" }).click();
  await page.getByLabel("Scegli una password").fill("password-lunga-ok");
  await page.getByRole("button", { name: "Entra" }).click();
  await expect(page.getByText("Questo nome è già stato preso")).toBeVisible();
  expect(page.url()).toContain("/invito/");
});

test("se il sito è al completo per gli accessi lo dice e non crea nessun accesso", async ({ page }) => {
  const chiamate = await preparaSupabase(page, {
    righe: RIGHE,
    rpc: { posti_sito: () => ({ posti_liberi: 500, persone_per_gruppo: 50, accessi_pieni: true }) },
  });
  await page.goto(`/invito/${CODICE}`);
  await page.getByRole("button", { name: "Marco" }).click();
  await page.getByLabel("Scegli una password").fill("password-lunga-ok");
  await page.getByRole("button", { name: "Entra" }).click();
  await expect(page.getByText("Siamo al completo")).toBeVisible();
  expect(chiamate.filter((c) => c.url.includes("/auth/v1/signup"))).toEqual([]);
});
