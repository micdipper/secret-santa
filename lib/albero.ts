import { STOFFE, type Stoffa } from "@/lib/parole";
// Regole e colori dell'albero del gruppo, uguali per il disegno, la sala prove e (poi) il server.
// L'albero è IDENTICO per tutti i gruppi: cambia solo quanto vale ogni annaffiata e quante decorazioni
// ha a disposizione ogni persona, così un gruppo piccolo non ha un albero più povero di uno grande.

export const POSTI = 60; // palline
export const LUCI = 4;
export const TINSEL = 4;
export const PIANI = 7;
export const GIORNI_CRESCITA = 10;
export const ANNAFFIATE_AL_GIORNO = 2;
export const MAX_PERSONE = 50; // come il tetto del gruppo

// Quanto fa crescere un'annaffiata (frazione dell'albero, 0..1): 10 giorni di annaffiate di TUTTE le persone
// del gruppo (all'ora dello sblocco) = albero finito. Le bonus del podio valgono la metà.
export function valoreAnnaffiata(persone: number) {
  return 1 / (Math.max(1, persone) * ANNAFFIATE_AL_GIORNO * GIORNI_CRESCITA);
}
// Quante palline può appendere ogni persona: abbastanza da coprire tutto l'albero, mai meno di 2.
export function pallinePerPersona(persone: number) {
  return Math.max(2, Math.ceil(POSTI / Math.max(1, persone)));
}
// Luci e tinsel: 1 a testa; nei gruppi di 1-3 persone di più, per coprire i 4 posti.
export function filiPerPersona(persone: number) {
  return Math.max(1, Math.ceil(LUCI / Math.max(1, persone)));
}

// I colori vengono dalla palette del sito (le stoffe della bacheca, lib/parole.ts): un solo rosso (vermiglio), un solo
// celeste (ghiaccio). Le palline usano vermiglio, verde e crema, più oro e argento (metallizzati).
//
// PALLINE: poche forme, pochi motivi, tante combinazioni. Ogni pallina è una forma + una finitura (coppia base/accento,
// con prevalenza dell'uno o dell'altro: rosso con motivi crema, crema con motivi rossi…) + un motivo. Le speciali (olografica,
// brina, neon) non hanno motivo. Ogni minigioco dà a ogni giocatore una pallina diversa (a caso), con qualche doppione.
export const FINITURE = {
  rosso: { nome: "rossa e crema", base: STOFFE.vermiglio.fondo, accento: STOFFE.crema.fondo },
  panna: { nome: "crema e rossa", base: STOFFE.crema.fondo, accento: STOFFE.vermiglio.fondo },
  bosco: { nome: "verde e crema", base: STOFFE.verde.fondo, accento: STOFFE.crema.fondo },
  neve: { nome: "crema e verde", base: STOFFE.crema.fondo, accento: STOFFE.verde.fondo },
  "rosso-oro": { nome: "rossa e oro", base: STOFFE.vermiglio.fondo, accento: "#e4b43a" },
  "bosco-oro": { nome: "verde e oro", base: STOFFE.verde.fondo, accento: "#e4b43a" },
  "panna-oro": { nome: "crema e oro", base: STOFFE.crema.fondo, accento: "#e4b43a" },
  oro: { nome: "dorata", base: "#e4b43a", accento: STOFFE.vermiglio.fondo },
  argento: { nome: "argentata", base: "#cfd6dc", accento: STOFFE.vermiglio.fondo },
  "argento-verde": { nome: "argentata e verde", base: "#cfd6dc", accento: STOFFE.verde.fondo },
} as const;
export type FinituraPallina = keyof typeof FINITURE;
export const FINITURE_ID = Object.keys(FINITURE) as FinituraPallina[];
export type SpecialePallina = "olo" | "brina" | "neon";
export type MotivoPallina = "tinta" | "pois" | "righe" | "spirale" | "rete" | "stelline" | "squame" | "quadri";
export const MOTIVI: MotivoPallina[] = ["tinta", "pois", "righe", "spirale", "rete", "stelline", "squame", "quadri"];
export const NOMI_MOTIVO: Record<MotivoPallina, string> = { tinta: "liscia", pois: "a pois", righe: "a righe", spirale: "a spirale", rete: "a rete", stelline: "a stelline", squame: "a squame", quadri: "a quadri" };
export const COLORI_LUCI = { verde: "#5fd16a", rosso: STOFFE.vermiglio.fondo, oro: STOFFE.senape.fondo, bianco: "#fffbe8" } as const;
export const COLORI_TINSEL = { rosso: STOFFE.vermiglio.fondo, verde: "#2f9e44", argento: "#cfd6dc", oro: STOFFE.senape.fondo } as const;
export type ColoreLuce = keyof typeof COLORI_LUCI;
export type ColoreTinsel = keyof typeof COLORI_TINSEL;
// Forme (per ora): rotonda, goccia, ghiacciolo, pigna. Il fiocco di neve è speciale e ha solo il colore brina.
export type FormaPallina = "tonda" | "goccia" | "ghiacciolo" | "pigna" | "fiocco";
export const FORME: FormaPallina[] = ["tonda", "goccia", "ghiacciolo", "pigna"];
export type Pallina = { forma: FormaPallina; colore: FinituraPallina | SpecialePallina; motivo?: MotivoPallina };
export const eSpeciale = (p: Pallina) => p.colore === "olo" || p.colore === "brina" || p.colore === "neon";
// Una pallina per la sala prove, ben assortita (la i-esima): per lo più normali, ogni tanto una speciale.
export function pallinaDiProva(i: number): Pallina {
  if (i % 11 === 10) return { forma: "fiocco", colore: "brina" };
  if (i % 11 === 7) return { forma: FORME[i % 4], colore: "olo" };
  if (i % 11 === 8) return { forma: FORME[(i + 1) % 4], colore: "brina" };
  if (i % 11 === 9) return { forma: FORME[(i + 2) % 4], colore: "neon" };
  return { forma: FORME[(i * 3 + Math.floor(i / 4)) % 4], colore: FINITURE_ID[(i * 7 + Math.floor(i / 10)) % 10], motivo: MOTIVI[(i * 5 + Math.floor(i / 3)) % 8] };
}

// Lettere e regali (le lettere sono incastrate tra i rami, i regali stanno sotto l'albero: tutti con una toppa col
// nome di chi li riceve, nello stile delle toppe-parola della bacheca)

export type Lettera = { id: string; per: string; mia?: boolean; perMe?: boolean };
// La carta: sei colori della palette (nell'ordine: vermiglio, blu notte, abete, senape, rosa, crema).
export const CARTE = { vermiglio: STOFFE.vermiglio.fondo, notte: STOFFE.notte.fondo, verde: STOFFE.verde.fondo, senape: STOFFE.senape.fondo, rosa: STOFFE.rosa.fondo, crema: STOFFE.crema.fondo } as const;
// I fiocchi: le tinte scelte insieme alla carta (stanno bene con tutte)
export const FIOCCHI = { oro: "#e4b43a", argento: "#cfd6dc", vermiglio: "#c9341a", crema: "#fff6df", abete: "#245a31", rosa: "#ee86ab" } as const;
// colore dei disegni sulla carta (pois, bastoncino, maglia): chiaro, ma sulla carta crema diventa vermiglio, altrimenti non si vedrebbe
export const inchiostroCarta = (carta: keyof typeof CARTE) => (carta === "crema" ? STOFFE.vermiglio.fondo : "#f3e8cf");
// le stoffe tra cui si sceglie la toppa col nome (le stesse della bacheca)
export const STOFFE_REGALO: Stoffa[] = ["crema", "vermiglio", "verde", "senape", "rosa", "notte"];
// le texture della carta: quelle dei cassetti della bacheca
export type MotivoCarta = "tinta" | "pois" | "zucchero" | "vichy" | "tartan" | "maglia";
export const MOTIVI_CARTA: { id: MotivoCarta; nome: string }[] = [
  { id: "tinta", nome: "Tinta unita" },
  { id: "pois", nome: "Pois" },
  { id: "zucchero", nome: "Bastoncino" },
  { id: "vichy", nome: "Vichy" },
  { id: "tartan", nome: "Tartan" },
  { id: "maglia", nome: "Maglia" },
];
export const COLONNE_PUNTI = 40; // il punto croce sulla carta: una griglia 40 × 24 (quadretti piccoli)
export const RIGHE_PUNTI = 24;
export type Regalo = {
  id: string;
  per: string; // nome di chi lo riceve (scritto sulla toppa)
  mio?: boolean; // l'ho fatto io
  perMe?: boolean; // è per me: solo io posso aprirlo
  carta: keyof typeof CARTE;
  motivo: MotivoCarta;
  fiocco: keyof typeof FIOCCHI;
  etichetta: Stoffa;
  firma?: string; // se vuota il regalo è anonimo
  punti?: string; // il ricamo a punto croce sulla carta (un carattere per quadretto: 0-7 = filo, "." = vuoto)
};
