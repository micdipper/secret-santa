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

// I colori vengono TUTTI dalla palette del sito (le stoffe della bacheca, lib/parole.ts): un solo rosso (vermiglio), un solo
// celeste (ghiaccio). Regola unica per le varianti: «sbiadito» = il colore della palette mescolato al 50% col bianco
// (così un fiocco chiaro sta bene su una carta dello stesso colore, e le palline hanno qualche tinta in più).
const mescola = (hex: string, con: number, quanto: number) => {
  const c = (i: number) => Math.round(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * (1 - quanto) + con * quanto);
  return `#${[0, 1, 2].map((i) => c(i).toString(16).padStart(2, "0")).join("")}`;
};
export const sbiadito = (hex: string) => mescola(hex, 255, 0.5);

// Dieci colori e nove forme: 90 palline diverse, più due speciali (olografica e illuminata, solo al 1°).
export const COLORI_PALLINE = {
  vermiglio: STOFFE.vermiglio.fondo,
  senape: STOFFE.senape.fondo,
  rosa: STOFFE.rosa.fondo,
  crema: STOFFE.crema.fondo,
  ghiaccio: STOFFE.ghiaccio.fondo,
  kraft: STOFFE.kraft.fondo,
  bordeaux: STOFFE.bordeaux.fondo,
  notte: STOFFE.notte.fondo,
  corallo: sbiadito(STOFFE.vermiglio.fondo),
  burro: sbiadito(STOFFE.senape.fondo),
} as const;
export const COLORI_LUCI = { verde: "#5fd16a", rosso: STOFFE.vermiglio.fondo, oro: STOFFE.senape.fondo, bianco: "#fffbe8" } as const;
export const COLORI_TINSEL = { rosso: STOFFE.vermiglio.fondo, verde: "#2f9e44", argento: "#cfd6dc", oro: STOFFE.senape.fondo } as const;
export type ColorePallina = keyof typeof COLORI_PALLINE;
export type ColoreLuce = keyof typeof COLORI_LUCI;
export type ColoreTinsel = keyof typeof COLORI_TINSEL;
export type FormaPallina = "tonda" | "goccia" | "stella" | "cuore" | "campana" | "rombo" | "fiocco" | "ghiacciolo" | "pigna";
export type Pallina = { forma: FormaPallina; colore: ColorePallina | "olo" | "luminosa" };
export const FORME: FormaPallina[] = ["tonda", "goccia", "stella", "cuore", "campana", "rombo", "fiocco", "ghiacciolo", "pigna"];
export const COLORI: ColorePallina[] = Object.keys(COLORI_PALLINE) as ColorePallina[];

// Lettere e regali (le lettere sono incastrate tra i rami, i regali stanno sotto l'albero: tutti con una toppa col
// nome di chi li riceve, nello stile delle toppe-parola della bacheca)

export type Lettera = { id: string; per: string; mia?: boolean; perMe?: boolean };
// La carta: sei colori della palette. Il fiocco ha lo stesso colore, sbiadito (mai colore su colore).
export const CARTE = { vermiglio: STOFFE.vermiglio.fondo, verde: STOFFE.verde.fondo, senape: STOFFE.senape.fondo, rosa: STOFFE.rosa.fondo, notte: STOFFE.notte.fondo, crema: STOFFE.crema.fondo } as const;
export const FIOCCHI = { vermiglio: sbiadito(CARTE.vermiglio), verde: sbiadito(CARTE.verde), senape: sbiadito(CARTE.senape), rosa: sbiadito(CARTE.rosa), notte: sbiadito(CARTE.notte), crema: sbiadito(CARTE.crema) } as const;
// le stoffe tra cui si sceglie la toppa col nome (le stesse della bacheca)
export const STOFFE_REGALO: Stoffa[] = ["crema", "vermiglio", "verde", "senape", "rosa", "notte"];
// le texture della carta: quelle dei cassetti della bacheca
export type MotivoCarta = "tinta" | "pois" | "zucchero" | "vichy" | "tartan" | "maglia" | "velluto";
export const MOTIVI_CARTA: { id: MotivoCarta; nome: string }[] = [
  { id: "tinta", nome: "Tinta unita" },
  { id: "pois", nome: "Pois" },
  { id: "zucchero", nome: "Bastoncino" },
  { id: "vichy", nome: "Vichy" },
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
