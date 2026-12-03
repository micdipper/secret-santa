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
// PALLINE (decise da Marzia il 4/12): 60 standard = 4 forme × 3 finiture × 5 motivi, più 4 speciali. Ogni giocatore parte con 2
// standard a caso; ogni minigioco dà una pallina (o più, sul podio). Tabella dei doni e percentuali: PIANO-ALBERO.md.
export const FINITURE = {
  rosso: { nome: "rossa e crema", base: STOFFE.vermiglio.fondo, accento: STOFFE.crema.fondo },
  "bosco-oro": { nome: "verde e oro", base: STOFFE.verde.fondo, accento: "#e4b43a" },
  "panna-oro": { nome: "crema e oro", base: STOFFE.crema.fondo, accento: "#e4b43a" },
} as const;
export type FinituraPallina = keyof typeof FINITURE;
export const FINITURE_ID = Object.keys(FINITURE) as FinituraPallina[];
// la maggior parte delle palline è a prevalenza rossa (poi verde e oro, poi crema e oro): peso di ogni finitura nelle estrazioni
export const PESO_FINITURE: Record<FinituraPallina, number> = { rosso: 3, "bosco-oro": 1.5, "panna-oro": 1 };
export type SpecialePallina = "olo" | "brina" | "neon";
export type MotivoPallina = "tinta" | "rete" | "stelline" | "squame" | "quadri";
export const MOTIVI: MotivoPallina[] = ["tinta", "rete", "stelline", "squame", "quadri"];
export const NOMI_MOTIVO: Record<MotivoPallina, string> = { tinta: "liscia", rete: "a rete", stelline: "a stelline", squame: "a squame", quadri: "a quadri" };
export const COLORI_LUCI = { verde: "#5fd16a", rosso: STOFFE.vermiglio.fondo, oro: STOFFE.senape.fondo, bianco: "#fffbe8" } as const;
export const COLORI_TINSEL = { rosso: STOFFE.vermiglio.fondo, verde: "#2f9e44", argento: "#cfd6dc", oro: STOFFE.senape.fondo } as const;
export type ColoreLuce = keyof typeof COLORI_LUCI;
export type ColoreTinsel = keyof typeof COLORI_TINSEL;
// Forme: rotonda, goccia, ghiacciolo, pigna; il fiocco di neve è una forma speciale, senza finitura né motivo.
// Speciali: olografica (solo rotonda), brina (solo goccia), neon (solo pigna), fiocco.
export type FormaPallina = "tonda" | "goccia" | "ghiacciolo" | "pigna" | "fiocco";
export const FORME: FormaPallina[] = ["tonda", "goccia", "ghiacciolo", "pigna"];
export type Pallina = { forma: FormaPallina; colore: FinituraPallina | SpecialePallina; motivo?: MotivoPallina };
export const eSpeciale = (p: Pallina) => p.forma === "fiocco" || p.colore === "olo" || p.colore === "brina" || p.colore === "neon";
export const SPECIALI: Pallina[] = [{ forma: "tonda", colore: "olo" }, { forma: "goccia", colore: "brina" }, { forma: "pigna", colore: "neon" }, { forma: "fiocco", colore: "brina" }];
// Una pallina per la sala prove, ben assortita (la i-esima): standard con più rosso, ogni tanto una speciale.
export function pallinaDiProva(i: number): Pallina {
  if (i % 12 === 11) return SPECIALI[Math.floor(i / 12) % 4];
  const fin: FinituraPallina[] = ["rosso", "rosso", "bosco-oro", "rosso", "panna-oro", "rosso", "bosco-oro", "rosso"];
  return { forma: FORME[(i * 3 + Math.floor(i / 4)) % 4], colore: fin[(i * 5 + Math.floor(i / 8)) % 8], motivo: MOTIVI[(i * 2 + Math.floor(i / 5)) % 5] };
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
export type MotivoCarta = "tinta" | "pois" | "zucchero" | "tartan" | "maglia" | "velluto";
export const MOTIVI_CARTA: { id: MotivoCarta; nome: string }[] = [
  { id: "tinta", nome: "Tinta unita" },
  { id: "pois", nome: "Pois" },
  { id: "zucchero", nome: "Bastoncino" },
  { id: "tartan", nome: "Tartan" },
  { id: "maglia", nome: "Maglia" },
  { id: "velluto", nome: "Velluto" },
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
// il tartan ha le bande verdi: su una carta verde o blu notte starebbe male, lì le bande diventano vermiglio
export const bandeTartan = (carta: keyof typeof CARTE) => (carta === "verde" || carta === "notte" ? STOFFE.vermiglio.fondo : STOFFE.verde.fondo);
