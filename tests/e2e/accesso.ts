import { randomUUID } from "node:crypto";
import type { BrowserContext, Page } from "@playwright/test";

// Entrare in una pagina del gruppo "da collegati" senza fare nessun accesso vero.
// 1) il browser ha il cookie di sessione, come dopo un accesso (il sito legge quello);
// 2) il finto Supabase locale (stub-supabase.mjs) dice al SERVER di Next chi è e cosa vede nel layout del gruppo.

const STUB = "http://localhost:54399";
const SITO = "http://localhost:3100";
const base64url = (x: unknown) => Buffer.from(JSON.stringify(x)).toString("base64url");

export type GruppoFinto = { id: string; name: string; invite_code: string; status?: string };
type Righe = Record<string, unknown>[];

/**
 * Collega il browser come `utente` e dice al finto Supabase locale cosa legge il SERVER di Next per lui.
 * Di base: il gruppo e il mio posto (come serve al layout del gruppo). Le pagine che il server disegna con altri dati
 * (es. la lista dei membri) li ricevono da `tabelle`, che sostituisce la tabella con lo stesso nome.
 */
/** Un gettone d'accesso finto, diverso per ogni test (così i test in parallelo non si confondono). */
export function nuovoGettone(utente: string) {
  const adesso = Math.floor(Date.now() / 1000);
  return `${base64url({ alg: "HS256", typ: "JWT" })}.${base64url({ sub: utente, aud: "authenticated", role: "authenticated", iat: adesso, exp: adesso + 36000, jti: randomUUID() })}.firma-finta`;
}

export async function entraComeUtente(
  page: Page,
  context: BrowserContext,
  opzioni: { utente: string; gruppo: GruppoFinto; mioMembro?: string; fine?: unknown; tabelle?: Record<string, Righe>; rpc?: Record<string, unknown>; banner?: boolean },
) {
  // il tasto "Attiva le notifiche" in alto non serve alle altre prove: senza PushManager non compare
  // (le prove delle notifiche mettono un telefono finto e dicono `banner: true`)
  if (!opzioni.banner) {
    await page.addInitScript(() => {
      if (!(window as unknown as Record<string, unknown>).__pushFinto) delete (window as unknown as Record<string, unknown>).PushManager;
    });
  }
  const gettone = nuovoGettone(opzioni.utente);
  const sessione = {
    access_token: gettone,
    token_type: "bearer",
    expires_in: 36000,
    expires_at: Math.floor(Date.now() / 1000) + 36000,
    refresh_token: "refresh-finto",
    user: { id: opzioni.utente, aud: "authenticated", role: "authenticated", email: `${opzioni.utente}@users.secretsanta.local`, app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" },
  };
  await context.addCookies([{ name: "sb-localhost-auth-token", value: `base64-${base64url(sessione)}`, url: SITO }]);
  const visto = {
    tabelle: {
      groups: [{ status: "aperto", ...opzioni.gruppo }],
      group_members: [
        { id: opzioni.mioMembro ?? "membro-io", group_id: opzioni.gruppo.id, user_id: opzioni.utente, display_name: "Io", envelope_opened_at: null, moodboard_items: [{ count: 0 }] },
      ],
      ...opzioni.tabelle,
    },
    rpc: { fine_gruppo: opzioni.fine ?? null, ...opzioni.rpc },
  };
  const r = await page.request.put(`${STUB}/__stub/${encodeURIComponent(gettone)}`, { data: visto });
  if (!r.ok()) throw new Error("il finto Supabase non risponde");
  return gettone;
}
