// La stella luminosa: testi della scena, fasi e geometria (tutto qui, così si prova senza il browser).
export type Stella = { pronta: boolean; member_id: string | null; somma: number | null; scena_secondi: number | null; messa: boolean; sblocca_tra: number | null };

export const TESTO_STELLA = "La stella va a chi ha giocato ogni giorno, senza saltarne nemmeno uno, e ha creduto in ogni gioco fino all'ultimo.";
export const TESTO_SUSPANCE = "E questa persona è…";
export const annuncioStella = (nome: string) => `${nome} deve portare la stella fino in cima`;

export type FaseStella = "nascosta" | "intro" | "annuncio" | "volo" | "posata";

// Secondi tra i testi sul verde: dalla frase a «E questa persona è…», e da lì al nome
export const PAUSA_FRASE = 5;
export const PAUSA_SUSPANCE = 3;

/**
 * In che fase parte chi apre la pagina. Nessuno deve aspettare gli altri: l'introduzione la vede ognuno, una volta, la prima
 * volta che apre l'albero a giochi finiti (`introVista` = già vista su questo telefono); poi la stella aspetta in basso.
 */
export function faseIniziale(s: Stella | null, introVista: boolean): FaseStella {
  if (!s || !s.pronta) return "nascosta";
  if (s.messa) return "posata";
  return introVista ? "annuncio" : "intro";
}
/** Quanto è piccola la stella mentre si trascina: grande lontano dalla cima, grande quanto quella sull'albero all'arrivo. 0 = partenza, 1 = arrivo. */
export function avanzamento(distanza: number, distanzaPartenza: number): number {
  if (distanzaPartenza <= 0) return 1;
  return Math.max(0, Math.min(1, 1 - distanza / distanzaPartenza));
}
export const misuraStella = (grande: number, piccola: number, progresso: number) => grande + (piccola - grande) * progresso;
/** Si lascia andare vicino alla cima: la stella si appende, altrimenti torna dov'era. */
export const abbastanzaVicino = (distanza: number) => distanza <= 80;

// ---- Conto alla rovescia: la stella si mette in cima dal giorno dopo l'ultimo gioco, dalle 18 (ora italiana) ----
const due = (n: number) => String(n).padStart(2, "0");
/** «05:12:03» (con i secondi, per la scena). */
export function contoAllaRovescia(secondi: number): string {
  const t = Math.max(0, Math.floor(secondi));
  return `${due(Math.floor(t / 3600))}:${due(Math.floor((t % 3600) / 60))}:${due(t % 60)}`;
}
/** «5 h 12 min» o «12 min» (senza secondi, per la scheda: così non si ridisegna ogni secondo). Arrotonda per eccesso ai minuti. */
export function contoBreve(secondi: number): string {
  const min = Math.max(0, Math.ceil(secondi / 60));
  const g = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  if (g > 0) return `${g} g ${h} h`;
  if (h > 0) return `${h} h ${m} min`;
  return `${Math.max(1, m)} min`;
}
const giornoRoma = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Europe/Rome" });
/** «oggi alle 18», «domani alle 18» o «il 12 dicembre alle 18», secondo l'ora italiana. */
export function quandoStella(sblocco: Date, adesso: Date): string {
  const g = giornoRoma(sblocco);
  if (g === giornoRoma(adesso)) return "oggi alle 18";
  if (g === giornoRoma(new Date(adesso.getTime() + 86400000))) return "domani alle 18";
  return `il ${sblocco.toLocaleDateString("it-IT", { timeZone: "Europe/Rome", day: "numeric", month: "long" })} alle 18`;
}
export const attesaStella = (nome: string, quando: string) => `${nome} potrà mettere la stella ${quando}`;

