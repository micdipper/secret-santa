// La stella luminosa: testi della scena, fasi e geometria (tutto qui, così si prova senza il browser).
export type Stella = { pronta: boolean; member_id: string | null; somma: number | null; scena_secondi: number | null; messa: boolean };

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
