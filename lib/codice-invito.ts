// «Entra in un gruppo» (home): dal testo incollato si ricava il codice d'invito.
// Va bene il link intero (anche dentro un messaggio), «…/invito/CODICE», oppure il solo codice.
export function estraiCodiceInvito(testo: string): string | null {
  const t = testo.trim();
  const dalLink = t.match(/\/invito\/([A-Za-z0-9_-]{4,64})/);
  if (dalLink) return dalLink[1];
  return /^[A-Za-z0-9_-]{4,64}$/.test(t) ? t : null;
}
