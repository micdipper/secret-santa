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

// Dieci colori e nove forme: 90 palline diverse, più due speciali (olografica e illuminata, solo al 1°).
export const COLORI_PALLINE = {
  vermiglio: "#e5481e",
  senape: "#e9a81c",
  rosa: "#f4a9c4",
  crema: "#f3e8cf",
  azzurro: "#7fb8d8",
  lilla: "#b79be0",
  turchese: "#3fb7c4",
  corallo: "#ff8a6b",
  argento: "#cfd6dc",
  oro: "#e4b43a",
} as const;
export const COLORI_LUCI = { verde: "#5fd16a", rosso: "#ff4b3a", oro: "#ffcf4a", bianco: "#fffbe8" } as const;
export const COLORI_TINSEL = { rosso: "#d8341a", verde: "#2f9e44", argento: "#cfd6dc", oro: "#e8b92e" } as const;
export type ColorePallina = keyof typeof COLORI_PALLINE;
export type ColoreLuce = keyof typeof COLORI_LUCI;
export type ColoreTinsel = keyof typeof COLORI_TINSEL;
export type FormaPallina = "tonda" | "goccia" | "stella" | "cuore" | "campana" | "rombo" | "fiocco" | "ghiacciolo" | "pigna";
export type Pallina = { forma: FormaPallina; colore: ColorePallina | "olo" | "luminosa" };
export const FORME: FormaPallina[] = ["tonda", "goccia", "stella", "cuore", "campana", "rombo", "fiocco", "ghiacciolo", "pigna"];
export const COLORI: ColorePallina[] = Object.keys(COLORI_PALLINE) as ColorePallina[];

// Lettere e regali (le lettere sono incastrate tra i rami, i regali stanno sotto l'albero: tutti con una toppa col
// nome di chi li riceve, nello stile delle toppe-parola della bacheca)
import type { Stoffa } from "@/lib/parole";
export type Lettera = { id: string; per: string; mia?: boolean; perMe?: boolean };
export const CARTE = { vermiglio: "#e5481e", abete: "#2f6b3d", senape: "#e9a81c", rosa: "#f4a9c4", crema: "#f3e8cf", azzurro: "#7fb8d8", lilla: "#b79be0", kraft: "#cdb48a" } as const;
export const FIOCCHI = { oro: "#e4b43a", argento: "#cfd6dc", vermiglio: "#c9341a", crema: "#fff6df", abete: "#245a31", rosa: "#ee86ab" } as const;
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
