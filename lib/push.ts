// Pezzi puri delle notifiche push (si provano con i test unitari).

/** La chiave pubblica VAPID arriva in base64 "url-safe"; il browser la vuole come Uint8Array. */
export function chiaveVapid(base64: string): Uint8Array<ArrayBuffer> {
  const pulita = base64.trim().replace(/-/g, "+").replace(/_/g, "/");
  const piena = pulita + "=".repeat((4 - (pulita.length % 4)) % 4);
  const testo = atob(piena);
  const byte = new Uint8Array(new ArrayBuffer(testo.length));
  for (let i = 0; i < testo.length; i++) byte[i] = testo.charCodeAt(i);
  return byte;
}

export type PreferenzePush = { chat: boolean; novita: boolean; giochi: boolean; albero: boolean };
export const TIPI_PUSH: { chiave: keyof PreferenzePush; titolo: string; nota: string }[] = [
  { chiave: "chat", titolo: "Santa Chat", nota: "Quando ti scrive il tuo Babbo o chi hai pescato." },
  { chiave: "novita", titolo: "Novità", nota: "Quando qualcuno scrive un post o risponde a un post, e quando il sito si aggiorna." },
  { chiave: "giochi", titolo: "Mini giochi", nota: "Quando ne inizia uno e nelle ultime ore." },
  { chiave: "albero", titolo: "Albero", nota: "Il promemoria per innaffiarlo." },
];

/** Dove può funzionare: iPhone solo con il sito aggiunto alla Home (iOS 16.4 o più). */
export type StatoPush = "ok" | "non-supportato" | "serve-home" | "negato";
export function statoPush(o: { haPush: boolean; ios: boolean; installata: boolean; permesso: string }): StatoPush {
  if (o.ios && !o.installata) return "serve-home";
  if (!o.haPush) return "non-supportato";
  if (o.permesso === "denied") return "negato";
  return "ok";
}

/** L'indirizzo dentro la notifica deve restare sul sito (mai indirizzi esterni). */
export function urlInterno(url: string): string {
  return /^\/(?!\/)/.test(url) ? url : "/";
}

/** Come si manda una notifica: valida 12 ore e con urgenza ALTA. Con l'urgenza normale Android (risparmio batteria, Doze)
 *  la trattiene finché non si riapre il browser; con quella alta arriva subito anche a telefono fermo. */
export const OPZIONI_INVIO = { TTL: 60 * 60 * 12, urgency: "high" } as const;
