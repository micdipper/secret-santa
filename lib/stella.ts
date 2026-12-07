// La stella luminosa: testi della scena, fasi e geometria (tutto qui, così si prova senza il browser).
export type Stella = { pronta: boolean; member_id: string | null; somma: number | null; scena_secondi: number | null; messa: boolean };

export const TESTO_STELLA = "La stella va a chi ha giocato ogni giorno, senza saltarne nemmeno uno, e ha creduto in ogni gioco fino all'ultimo.";
export const TESTO_SUSPANCE = "E questa persona è…";
export const annuncioStella = (nome: string) => `${nome} deve portare la stella fino in cima`;

// Da quanti secondi dall'inizio la scena si considera già vista: chi arriva dopo salta direttamente alla stella da portare in cima
export const SECONDI_INTRO = 16;
export type FaseStella = "nascosta" | "sala" | "intro" | "annuncio" | "volo" | "posata";

/** In che fase parte chi apre la pagina, secondo quello che dice il database. */
export function faseIniziale(s: Stella | null, tuttiQui: boolean): FaseStella {
  if (!s || !s.pronta) return "nascosta";
  if (s.messa) return "posata";
  if (s.scena_secondi === null) return tuttiQui ? "intro" : "sala";
  return s.scena_secondi < SECONDI_INTRO ? "intro" : "annuncio";
}

/** Quanto è piccola la stella mentre si trascina: grande lontano dalla cima, grande quanto quella sull'albero all'arrivo. 0 = partenza, 1 = arrivo. */
export function avanzamento(distanza: number, distanzaPartenza: number): number {
  if (distanzaPartenza <= 0) return 1;
  return Math.max(0, Math.min(1, 1 - distanza / distanzaPartenza));
}
export const misuraStella = (grande: number, piccola: number, progresso: number) => grande + (piccola - grande) * progresso;
/** Si lascia andare vicino alla cima: la stella si appende, altrimenti torna dov'era. */
export const abbastanzaVicino = (distanza: number) => distanza <= 80;

/** Tutti quelli del gruppo sono sull'albero? (gruppo vuoto = no) */
export const tuttiSullAlbero = (gruppo: string[], presenti: string[]) => gruppo.length > 0 && gruppo.every((id) => presenti.includes(id));
