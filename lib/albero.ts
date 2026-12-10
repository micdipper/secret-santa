import { STOFFE, type Stoffa } from "@/lib/parole";
// Regole e colori dell'albero del gruppo, uguali per il disegno, la sala prove e (poi) il server.
// L'albero è IDENTICO per tutti i gruppi: cambia solo quanto vale ogni annaffiata e quante decorazioni
// ha a disposizione ogni persona, così un gruppo piccolo non ha un albero più povero di uno grande.

export const POSTI = 60; // palline
export const LUCI = 6; // fili di luci sull'albero
export const TINSEL = 4; // fili di tinsel sull'albero (4 dall'8/12: prima 6)
export const PIANI = 7;
export const GIORNI_CRESCITA = 10;
export const ANNAFFIATE_AL_GIORNO = 2;
export const MAX_PERSONE = 50; // come il tetto del gruppo

// Quanti piani ha l'albero (0 = piantina … 7 = finito) dato lo stato del database
export function pianiDa(albero: { sbloccato: boolean; crescita: number }) {
  return albero.sbloccato ? Math.max(0, Math.min(PIANI, Math.floor(albero.crescita * PIANI + 1e-9))) : 0;
}
// Quanto fa crescere un'annaffiata (frazione dell'albero, 0..1): 10 giorni di annaffiate di TUTTE le persone
// del gruppo (all'ora dello sblocco) = albero finito. Le bonus del podio valgono la metà.
export function valoreAnnaffiata(persone: number) {
  return 1 / (Math.max(1, persone) * ANNAFFIATE_AL_GIORNO * GIORNI_CRESCITA);
}
// Quante palline può appendere ogni persona: abbastanza da coprire tutto l'albero, mai meno di 2.
export function pallinePerPersona(persone: number) {
  return Math.max(2, Math.ceil(POSTI / Math.max(1, persone)));
}
// Luci e tinsel che ognuno può appendere (sull'albero ce ne stanno 6 luci + 4 tinsel). Gruppi piccoli: di più, per coprire i posti;
// fino a 5 persone 2 luci e 2 tinsel; da 6 a 20 persone 2 luci e 1 tinsel; oltre (fino a 50) 1 luce e 1 tinsel.
export function luciPerPersona(persone: number) {
  return persone <= 1 ? LUCI : persone === 2 ? LUCI / 2 : persone <= 20 ? 2 : 1;
}
export function tinselPerPersona(persone: number) {
  return persone <= 1 ? TINSEL : persone === 2 ? TINSEL / 2 : persone <= 5 ? 2 : 1;
}

// I colori vengono dalla palette del sito (le stoffe della bacheca, lib/parole.ts): un solo rosso (vermiglio), un solo
// celeste (ghiaccio). Le palline usano vermiglio, verde e crema, più oro e argento (metallizzati).
//
// PALLINE (inventario deciso da Marzia, 4/12; senza blu e viola dal 5/12): 50 pezzi.
//  · 16 LISCE: 4 colori (vermiglio, verde, oro, crema) × 4 forme, nessuna decorazione;
//  · 30 DECORATE: [colore base + colore del motivo] in 3 coppie (vermiglio+crema, verde+oro, crema+oro).
//    Rotonda e goccia: rete, stelline, squame (3 × 3 = 9 l'una); ghiacciolo e pigna: solo rete e squame (2 × 3 = 6 l'una);
//  · 4 SPECIALI: olografica (solo rotonda), brina (solo goccia), neon (solo pigna), fiocco di neve (forma speciale).
// Ognuno parte con 2 standard a caso; ogni minigioco dà una pallina (più sul podio). Tabella dei doni: PIANO-ALBERO.md.
export const FINITURE = {
  // lisce
  vermiglio: { nome: "rossa", base: STOFFE.vermiglio.fondo, accento: null },
  verde: { nome: "verde", base: STOFFE.verde.fondo, accento: null },
  oro: { nome: "dorata", base: "#e4b43a", accento: null },
  crema: { nome: "crema", base: STOFFE.crema.fondo, accento: null },
  // decorate (base + colore del motivo)
  "vermiglio-crema": { nome: "rossa e crema", base: STOFFE.vermiglio.fondo, accento: STOFFE.crema.fondo },
  "verde-oro": { nome: "verde e oro", base: STOFFE.verde.fondo, accento: "#e4b43a" },
  "crema-oro": { nome: "crema e oro", base: STOFFE.crema.fondo, accento: "#e4b43a" },
} as const;
export type FinituraPallina = keyof typeof FINITURE;
export const LISCE: FinituraPallina[] = ["vermiglio", "verde", "oro", "crema"];
export const COPPIE: FinituraPallina[] = ["vermiglio-crema", "verde-oro", "crema-oro"];
export type SpecialePallina = "olo" | "brina" | "neon";
export type MotivoPallina = "tinta" | "rete" | "stelline" | "squame";
export const MOTIVI: MotivoPallina[] = ["tinta", "rete", "stelline", "squame"];
export const NOMI_MOTIVO: Record<MotivoPallina, string> = { tinta: "liscia", rete: "a rete", stelline: "a stelline", squame: "a squame" };
export const COLORI_LUCI = { verde: "#5fd16a", rosso: STOFFE.vermiglio.fondo, oro: STOFFE.senape.fondo, bianco: "#fffbe8", arcobaleno: "#fffbe8" } as const;
// Le luci ARCOBALENO (speciali: si vincono con la decima vittoria nei minigiochi): una lampadina dopo l'altra, nei colori della palette del sito
export const COLORI_ARCOBALENO = [STOFFE.vermiglio.fondo, STOFFE.senape.fondo, "#5fd16a", STOFFE.ghiaccio.fondo, STOFFE.rosa.fondo] as const;
export const coloreLampadina = (colore: ColoreLuce, i: number): string => (colore === "arcobaleno" ? COLORI_ARCOBALENO[i % COLORI_ARCOBALENO.length] : COLORI_LUCI[colore]);
// Lampeggio vivace e alternato (un ciclo ogni 1,5 secondi; prima 3,6): le lampadine pari e dispari (e i fili) si accendono a turno. Ritorna 0..1; `fermo` = sempre accese.
export const PERIODO_LUCI = 1500; // millisecondi per un lampeggio completo
export function luminosita(ms: number, lampadina: number, filo: number, fermo = false): number {
  if (fermo) return 1;
  const fase = (ms / PERIODO_LUCI) * Math.PI * 2 + (lampadina % 2) * Math.PI + (filo % 3) * 1.1;
  return 0.5 + 0.5 * Math.sin(fase);
}
export const COLORI_TINSEL = { rosso: STOFFE.vermiglio.fondo, verde: "#2f9e44", argento: "#cfd6dc", oro: STOFFE.senape.fondo } as const;
export type ColoreLuce = keyof typeof COLORI_LUCI;
export type ColoreTinsel = keyof typeof COLORI_TINSEL;
// Forme: rotonda, goccia, ghiacciolo, pigna; il fiocco di neve è una forma speciale, senza finitura né motivo.
export type FormaPallina = "tonda" | "goccia" | "ghiacciolo" | "pigna" | "fiocco";
export const FORME: FormaPallina[] = ["tonda", "goccia", "ghiacciolo", "pigna"];
export type Pallina = { forma: FormaPallina; colore: FinituraPallina | SpecialePallina; motivo?: MotivoPallina };
export const eSpeciale = (p: Pallina) => p.forma === "fiocco" || p.colore === "olo" || p.colore === "brina" || p.colore === "neon";
export const SPECIALI: Pallina[] = [{ forma: "tonda", colore: "olo" }, { forma: "goccia", colore: "brina" }, { forma: "pigna", colore: "neon" }, { forma: "fiocco", colore: "brina" }];
// i motivi ammessi per forma (le stelline solo su rotonda e goccia)
export const MOTIVI_PER_FORMA: Record<string, MotivoPallina[]> = { tonda: ["rete", "stelline", "squame"], goccia: ["rete", "stelline", "squame"], ghiacciolo: ["rete", "squame"], pigna: ["rete", "squame"] };
// L'intero catalogo standard: 16 lisce + 30 decorate = 46
export const CATALOGO_STANDARD: Pallina[] = [
  ...FORME.flatMap((forma) => LISCE.map((colore): Pallina => ({ forma, colore, motivo: "tinta" }))),
  ...FORME.flatMap((forma) => MOTIVI_PER_FORMA[forma].flatMap((motivo) => COPPIE.map((colore): Pallina => ({ forma, colore, motivo })))),
];
// tutte e 50 (46 standard + 4 speciali)
export const TUTTE_LE_PALLINE: Pallina[] = [...CATALOGO_STANDARD, ...SPECIALI];
export const chiavePallina = (p: Pallina) => `${p.forma}|${p.colore}|${p.motivo ?? ""}`;
// Una pallina per la sala prove, ben assortita (la i-esima): ogni 12ª una speciale, le altre dal catalogo (tutte diverse).
export function pallinaDiProva(i: number): Pallina {
  if (i % 12 === 11) return SPECIALI[Math.floor(i / 12) % 4];
  return CATALOGO_STANDARD[(i * 5 + 1) % CATALOGO_STANDARD.length];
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
// le bande del tartan: scure e della tinta della carta, come fa il velluto, sulla carta verde e blu notte; altrimenti verde scuro
export const bandeTartan = (carta: keyof typeof CARTE) => (carta === "verde" || carta === "notte" ? { colore: "#000", opacita: 0.3 } : { colore: STOFFE.verde.fondo, opacita: 0.55 });
