import type { Page, Route } from "@playwright/test";

// Un finto Supabase per i test end-to-end: ogni richiesta al database o all'accesso riceve una risposta fissa,
// così i test sono sempre uguali e non creano mai accessi o dati veri.

export type Chiamata = { url: string; corpo: unknown; metodo: string };
/** Risposta di una funzione del database: un valore, oppure un errore con messaggio (come lo darebbe Supabase). */
export type Errore = { errore: string; stato?: number; codice?: string };
export type Risposta = object | string | number | boolean | null | undefined; // (un Errore è un oggetto)

const eErrore = (r: unknown): r is Errore => typeof r === "object" && r !== null && "errore" in r;

export const SESSIONE = (id: string) => ({
  access_token: "token-finto",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: "refresh-finto",
  user: { id, aud: "authenticated", role: "authenticated", email: `${id}@users.secretsanta.local`, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
});

// Per provare i test su una macchina lenta (come il Mac su GitHub): RALLENTA_MS=300 rallenta ogni risposta del database finto.
// I test che "vanno" solo quando tutto è velocissimo (aspettano un fumetto provvisorio, leggono un contatore troppo presto…) si rompono subito.
const lento = () => (process.env.RALLENTA_MS ? new Promise((r) => setTimeout(r, Number(process.env.RALLENTA_MS))) : undefined);

export const POSTI_OK = { posti_liberi: 500, persone_per_gruppo: 50, accessi_pieni: false };

export type Richiesta = { url: string; corpo: unknown; metodo: string };
export type PerMetodo = Partial<Record<"GET" | "POST" | "PATCH" | "DELETE" | "HEAD", Risposta | ((r: Richiesta) => Risposta)>>;

export type Tabelle = Record<string, PerMetodo>;

export async function simulaSupabase(
  page: Page,
  opzioni: {
    rpc?: Record<string, Risposta | ((corpo: unknown) => Risposta)>;
    /** Tabelle lette o scritte direttamente (PostgREST): una risposta per metodo. Se la pagina chiede UN solo risultato (single/maybeSingle) si dà il primo. */
    tabelle?: Tabelle;
    accesso?: (route: Route) => Promise<void>;
  } = {},
) {
  const chiamate: Chiamata[] = [];
  // tutto ciò che va a Supabase e non è previsto riceve una risposta vuota: nessuna rete vera
  await page.route(/\/(rest|auth|storage)\/v1\//, async (route) => {
    await lento();
    chiamate.push({ url: route.request().url(), corpo: route.request().postData(), metodo: route.request().method() });
    await route.fulfill({ status: 200, json: [] });
  });
  for (const [nome, risposta] of Object.entries(opzioni.rpc ?? {})) {
    await page.route(new RegExp(`rest/v1/rpc/${nome}`), async (route) => {
      await lento();
      const corpo = route.request().postDataJSON();
      chiamate.push({ url: route.request().url(), corpo, metodo: route.request().method() });
      const r = typeof risposta === "function" ? (risposta as (c: unknown) => Risposta)(corpo) : risposta;
      if (eErrore(r)) await route.fulfill({ status: r.stato ?? 400, json: { message: r.errore } });
      else await route.fulfill({ json: r as object });
    });
  }
  for (const [tabella, metodi] of Object.entries(opzioni.tabelle ?? {})) {
    await page.route(new RegExp(`rest/v1/${tabella}(\\?|$)`), async (route) => {
      await lento();
      const rq = route.request();
      const richiesta: Richiesta = { url: rq.url(), corpo: rq.postData() ? rq.postDataJSON() : null, metodo: rq.method() };
      chiamate.push(richiesta);
      const definita = metodi[rq.method() as keyof PerMetodo];
      const r = typeof definita === "function" ? (definita as (x: Richiesta) => Risposta)(richiesta) : definita;
      // richieste di solo conteggio (HEAD): la risposta è il numero, che il database scrive nell'intestazione content-range
      if (rq.method() === "HEAD") return route.fulfill({ status: 200, headers: { "content-range": `*/${Number(r ?? 0)}`, "access-control-expose-headers": "content-range" } });
      if (eErrore(r)) return route.fulfill({ status: r.stato ?? 400, json: { message: r.errore, ...(r.codice ? { code: r.codice } : {}) } });
      if (r === undefined) return route.fulfill({ status: rq.method() === "GET" ? 200 : 204, json: rq.method() === "GET" ? [] : undefined });
      const unico = (rq.headers()["accept"] ?? "").includes("vnd.pgrst.object");
      await route.fulfill({ status: rq.method() === "POST" ? 201 : 200, json: unico && Array.isArray(r) ? (r[0] ?? null) : (r as object) });
    });
  }
  if (opzioni.accesso) {
    const rispondi = opzioni.accesso;
    await page.route(/auth\/v1\//, async (route) => {
      await lento();
      chiamate.push({ url: route.request().url(), corpo: route.request().postData(), metodo: route.request().method() });
      await rispondi(route);
    });
  }
  return chiamate;
}

/** Le richieste fatte a una funzione del database (nome senza il percorso). */
export const chiamateA = (chiamate: Chiamata[], funzione: string) => chiamate.filter((c) => c.url.includes(`/rpc/${funzione}`));
export const richiesteAccesso = (chiamate: Chiamata[]) => chiamate.filter((c) => c.url.includes("/auth/v1/"));

/** Le richieste fatte a una tabella con un certo metodo (es. tutte le POST su group_members). */
export const richiesteA = (chiamate: Chiamata[], tabella: string, metodo: "GET" | "POST" | "PATCH" | "DELETE" | "HEAD") =>
  chiamate.filter((c) => c.metodo === metodo && new RegExp(`/rest/v1/${tabella}(\\?|$)`).test(c.url));
