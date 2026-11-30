import type { Page, Route } from "@playwright/test";

// Un finto Supabase per i test end-to-end: ogni richiesta al database o all'accesso riceve una risposta fissa,
// così i test sono sempre uguali e non creano mai accessi o dati veri.

export type Chiamata = { url: string; corpo: unknown };
/** Risposta di una funzione del database: un valore, oppure un errore con messaggio (come lo darebbe Supabase). */
export type Errore = { errore: string; stato?: number };
export type Risposta = unknown | Errore;

const eErrore = (r: unknown): r is Errore => typeof r === "object" && r !== null && "errore" in r;

export const SESSIONE = (id: string) => ({
  access_token: "token-finto",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: "refresh-finto",
  user: { id, aud: "authenticated", role: "authenticated", email: `${id}@users.secretsanta.local`, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
});

export const POSTI_OK = { posti_liberi: 500, persone_per_gruppo: 50, accessi_pieni: false };

export async function simulaSupabase(
  page: Page,
  opzioni: { rpc?: Record<string, Risposta | ((corpo: unknown) => Risposta)>; accesso?: (route: Route) => Promise<void> } = {},
) {
  const chiamate: Chiamata[] = [];
  // tutto ciò che va a Supabase e non è previsto riceve una risposta vuota: nessuna rete vera
  await page.route(/supabase\.co/, async (route) => {
    chiamate.push({ url: route.request().url(), corpo: route.request().postData() });
    await route.fulfill({ status: 200, json: [] });
  });
  for (const [nome, risposta] of Object.entries(opzioni.rpc ?? {})) {
    await page.route(new RegExp(`rest/v1/rpc/${nome}`), async (route) => {
      const corpo = route.request().postDataJSON();
      chiamate.push({ url: route.request().url(), corpo });
      const r = typeof risposta === "function" ? (risposta as (c: unknown) => Risposta)(corpo) : risposta;
      if (eErrore(r)) await route.fulfill({ status: r.stato ?? 400, json: { message: r.errore } });
      else await route.fulfill({ json: r as object });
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

/** Le richieste fatte a una funzione del database (nome senza il percorso). */
export const chiamateA = (chiamate: Chiamata[], funzione: string) => chiamate.filter((c) => c.url.includes(`/rpc/${funzione}`));
export const richiesteAccesso = (chiamate: Chiamata[]) => chiamate.filter((c) => c.url.includes("/auth/v1/"));
