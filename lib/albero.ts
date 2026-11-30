// Regole e colori dell'albero del gruppo, uguali per il disegno 2D, il 3D e (poi) il server.

export type Taglia = { nome: string; palline: number; luci: number; tinsel: number; piani: number };

// Gli slot seguono le annaffiate ricevute (10 annaffiate = 1 posto pallina), non le persone del gruppo.
// Oltre POSTI_MAX l'albero non cresce più (decisione da confermare con Marzia: 30 persone attive).
export const POSTI_MAX = 60;
export const TAGLIE = {
  minuscolo: { nome: "Minuscolo", palline: 6, luci: 2, tinsel: 2, piani: 3 },
  piccolo: { nome: "Piccolo", palline: 10, luci: 2, tinsel: 2, piani: 4 },
  medio: { nome: "Medio", palline: 20, luci: 2, tinsel: 2, piani: 5 },
  grande: { nome: "Grande", palline: 40, luci: 4, tinsel: 4, piani: 7 },
  enorme: { nome: "Massimo", palline: POSTI_MAX, luci: 4, tinsel: 4, piani: 8 },
} satisfies Record<string, Taglia>;

export const COLORI_PALLINE = { vermiglio: "#e5481e", senape: "#e9a81c", rosa: "#f4a9c4", crema: "#f3e8cf", azzurro: "#7fb8d8" } as const;
export const COLORI_LUCI = { verde: "#5fd16a", rosso: "#ff4b3a", oro: "#ffcf4a", bianco: "#fffbe8" } as const;
export const COLORI_TINSEL = { rosso: "#d8341a", verde: "#2f9e44", argento: "#cfd6dc", oro: "#e8b92e" } as const;
export type ColorePallina = keyof typeof COLORI_PALLINE;
export type ColoreLuce = keyof typeof COLORI_LUCI;
export type ColoreTinsel = keyof typeof COLORI_TINSEL;
export type FormaPallina = "tonda" | "goccia" | "stella" | "cuore" | "campana";
export type Pallina = { forma: FormaPallina; colore: ColorePallina | "olo" | "luminosa" };
export const FORME: FormaPallina[] = ["tonda", "goccia", "stella", "cuore", "campana"];
