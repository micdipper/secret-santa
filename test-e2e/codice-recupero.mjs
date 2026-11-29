// Prova del promemoria e della pagina del codice di recupero (regressione del 29/11: dopo aver creato il codice
// il pop-up tornava a chiederlo, e creandone un altro si perdeva il primo).
//   NODE_USE_ENV_PROXY=1 node test-e2e/codice-recupero.mjs [sito]
// Crea un gruppo "PROVA CODICE" sul database vero: poi cancellarlo con i suoi accessi (chiedendo prima a Marzia).
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { createClient } = require("@supabase/supabase-js");
const { chromium, devices } = require("playwright");
const SITO = process.argv[2] ?? "http://localhost:3123";
const PWD = "provaprova123";
let falliti = 0;
const ok = (c, m) => { console.log((c ? "OK   " : "FAIL ") + m); if (!c) falliti++; };
const browser = await chromium.launch();
const telefono = async () => (await browser.newContext({ ...devices["iPhone 13"] })).newPage();
const mostrato = (p) => p.getByText("Crea il tuo codice di recupero").isVisible();

// 1. L'organizzatrice crea il gruppo, salva il codice e torna alla pagina del gruppo
const org = await telefono();
await org.goto(`${SITO}/nuovo`);
await org.fill("#nome", "PROVA CODICE");
await org.fill("#mio-nome", "Ada Prova");
for (const n of ["Bea Prova", "Cesare Prova"]) { await org.fill("#nuovo-nome", n); await org.getByRole("button", { name: "Aggiungi la persona" }).click(); }
await org.fill("#password", PWD);
await org.getByRole("button", { name: "Crea il gruppo" }).click();
await org.waitForURL(/sicurezza/, { timeout: 30000 });
const gid = org.url().match(/gruppo\/([^/]+)/)[1];
console.log("GRUPPO", gid);
await org.getByRole("button", { name: "Mostra il mio codice" }).click();
const loc = org.locator('[aria-label="Il tuo codice di recupero"]');
await loc.waitFor();
const codice = (await loc.innerText()).trim();
await org.getByRole("checkbox").check();
await org.getByRole("button", { name: "Continua" }).click();
await org.waitForURL(/sondaggio/, { timeout: 30000 });
await org.getByRole("button", { name: "Salva il sondaggio" }).click();
await org.waitForURL(/organizza/, { timeout: 30000 });
const invito = await org.evaluate(() => JSON.parse(localStorage.getItem("portachiavi") ?? "[]")[0]?.invito);
await org.getByRole("link", { name: /Torna/ }).first().click();
await org.waitForURL(/\/gruppo\/[^/]+$/);
await org.waitForTimeout(3000);
ok(!(await mostrato(org)), "dopo aver creato il codice il pop-up non ricompare");

// 2. Tornando alla pagina del codice non se ne crea un altro da solo: si può continuare o rifarlo apposta
await org.goto(`${SITO}/gruppo/${gid}/sicurezza?nuovo=1&avanti=${encodeURIComponent(`/gruppo/${gid}`)}`);
await org.getByRole("button", { name: "Crea un nuovo codice" }).waitFor();
ok(await org.getByText("Hai già un codice").isVisible(), "tornando alla pagina del codice avvisa che ce n'è già uno");
ok((await org.locator('[aria-label="Il tuo codice di recupero"]').count()) === 0, "e non ne mostra né ne crea uno nuovo da solo");
await org.getByRole("button", { name: "Continua" }).click();
await org.waitForURL(/\/gruppo\/[^/]+$/);
await org.waitForTimeout(2500);
ok(!(await mostrato(org)), "'Continua' porta al gruppo e il pop-up non c'è");

// 3. Chi il codice non ce l'ha (qui Bea, entrata senza passare dalla pagina) lo vede ancora, e "Più tardi" lo chiude
const c = createClient("https://gesihnbtflnpjxwmpxkd.supabase.co", "sb_publishable_y9_c_tHshgvA87UzUna-4Q_VsjBJaOh", { auth: { persistSession: false } });
await c.auth.signUp({ email: `${crypto.randomUUID()}@users.secretsanta.local`, password: PWD });
const { data: lobby } = await c.rpc("get_lobby", { p_invite_code: invito });
const bea = lobby.find((m) => m.display_name === "Bea Prova");
ok(!(await c.rpc("claim_member", { p_invite_code: invito, p_member_id: bea.member_id, p_avatar: null })).error, "Bea entra nel gruppo senza codice");
const tel = await telefono();
await tel.goto(`${SITO}/invito/${invito}`);
await tel.getByRole("button", { name: /Bea Prova/ }).click();
await tel.locator("#password").fill(PWD);
await tel.getByRole("button", { name: "Entra" }).click();
await tel.waitForURL(/\/gruppo\/[^/]+$/, { timeout: 30000 });
await tel.getByText("Crea il tuo codice di recupero").waitFor({ timeout: 15000 }).catch(() => {});
ok(await mostrato(tel), "chi non ha il codice vede il promemoria");
await tel.getByRole("button", { name: "Più tardi" }).click();
await tel.waitForTimeout(800);
ok(!(await mostrato(tel)), "'Più tardi' lo chiude");
await tel.reload();
await tel.waitForTimeout(3000);
ok(!(await mostrato(tel)), "e per oggi non ricompare");

// 4. Password dimenticata da un telefono nuovo: codice sbagliato → errore; giusto (scritto in minuscolo) → entra e ne riceve uno nuovo
const nuovo = await telefono();
await nuovo.goto(`${SITO}/invito/${invito}`);
await nuovo.getByRole("button", { name: /Ada Prova/ }).click();
await nuovo.getByRole("button", { name: "Ho dimenticato la password" }).click();
await nuovo.locator("#codice-recupero").fill(codice);
await nuovo.locator("#password").fill("è".repeat(37)); // 37 lettere ma 74 byte: troppo lunga per il sistema di accesso
await nuovo.getByRole("button", { name: "Cambia password ed entra" }).click();
await nuovo.getByText("La password è troppo lunga").waitFor({ timeout: 15000 });
ok(true, "una password oltre i 72 byte è rifiutata con un messaggio chiaro (e il codice non viene usato)");
await nuovo.locator("#codice-recupero").fill("AAAA-AAAA-AAAA-AAAA");
await nuovo.locator("#password").fill("nuovapassword9");
await nuovo.getByRole("button", { name: "Cambia password ed entra" }).click();
await nuovo.getByText("Il codice non è giusto").waitFor({ timeout: 15000 });
ok(true, "un codice sbagliato dà il messaggio d'errore e non fa entrare");
await nuovo.locator("#codice-recupero").fill(codice.toLowerCase().replaceAll("-", " "));
await nuovo.getByRole("button", { name: "Cambia password ed entra" }).click();
await nuovo.waitForURL(/sicurezza\?nuovo=1/, { timeout: 30000 });
await nuovo.getByRole("button", { name: "Mostra il mio codice" }).click();
const loc2 = nuovo.locator('[aria-label="Il tuo codice di recupero"]');
await loc2.waitFor();
ok((await loc2.innerText()).trim() !== codice, "dopo il recupero compare un codice nuovo, diverso dal primo");
await nuovo.getByRole("checkbox").check();
await nuovo.getByRole("button", { name: "Continua" }).click();
await nuovo.waitForURL(/\/gruppo\/[^/]+$/, { timeout: 30000 });
ok(true, "e si arriva alla pagina del gruppo con la nuova password");

await browser.close();
console.log(falliti ? `${falliti} controlli falliti` : "tutto ok");
process.exitCode = falliti ? 1 : 0;
