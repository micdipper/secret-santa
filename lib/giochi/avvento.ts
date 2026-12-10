import { leggi, scrivi } from "../memoria.ts";

// Mini giochi dell'avvento: li avvia l'organizzatore (sezione aperta subito, primo gioco alla mezzanotte), poi uno al giorno per 25 giorni.
// Non dipendono dalla data dello scambio. Nella memoria del telefono: quali regali ho già scartato e se ho già visto il benvenuto.
export const GIORNO = 86_400_000;

// Quanti sono i mini giochi (qui e non in elenco.ts, che si porta dietro i giochi interi).
export const NUMERO_GIOCHI = 25;

// Il vecchio calendario da parete (sala prove) si apre un giorno prima del primo gioco
export const aperturaCalendario = (apreGioco1: number) => apreGioco1 - GIORNO;

export const regaliScartati = (gruppo: string) => leggi<number[]>(`avvento-aperti:${gruppo}`, []);
export const segnaScartato = (gruppo: string, n: number) => scrivi(`avvento-aperti:${gruppo}`, [...new Set([...regaliScartati(gruppo), n])]);
export const benvenutoVisto = (gruppo: string) => leggi<boolean>(`avvento-benvenuto:${gruppo}`, false);
export const segnaBenvenuto = (gruppo: string) => scrivi(`avvento-benvenuto:${gruppo}`, true);
