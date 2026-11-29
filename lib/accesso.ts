// Accesso senza email: ogni persona ha un'email finta generata dal sito
// e una password scelta da lei (almeno 8 caratteri, nessun altro vincolo).
// Nessuna email viene mai inviata.

export const LUNGHEZZA_MINIMA_PASSWORD = 8;
export const BYTE_MASSIMI_PASSWORD = 72; // oltre, il sistema di accesso rifiuta la password

export function nuovaEmailFinta() {
  return `${crypto.randomUUID()}@users.secretsanta.local`;
}

// Messaggio da mostrare se la password scelta non va bene, vuoto se va bene.
export function erroreNuovaPassword(password: string) {
  if (password.length < LUNGHEZZA_MINIMA_PASSWORD) return `La password deve avere almeno ${LUNGHEZZA_MINIMA_PASSWORD} caratteri.`;
  if (new TextEncoder().encode(password).length > BYTE_MASSIMI_PASSWORD) return `La password è troppo lunga (al massimo ${BYTE_MASSIMI_PASSWORD} caratteri).`;
  return "";
}

