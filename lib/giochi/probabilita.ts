// "Come ottenere i doni": le probabilità dei doni dell'albero che si ricevono dai mini giochi, in base alla posizione.
// Devono coincidere con private.estrai_premio (database): c'è un test che le confronta con migliaia di estrazioni vere.
import { GIOCHI, GIOCHI_NUOVI } from "@/lib/giochi/elenco";

export type RigaPremio = { perc: number; testo: string; tipo: "palline" | "luce" | "tinsel" | "filo" };
export type PremioPosizione = { posizione: string; righe: RigaPremio[]; bonus: number };

export const PREMI_POSIZIONE: PremioPosizione[] = [
  {
    posizione: "1° posto",
    bonus: 3,
    righe: [
      { perc: 40, tipo: "palline", testo: "2 palline diverse tra loro (decorate 95 volte su 100). 15 volte su 100 una delle due è speciale: olografica, brina, neon o fiocco di neve." },
      { perc: 30, tipo: "luce", testo: "1 luce: verde o rossa 3 volte su 10, oro o bianca 7 volte su 10." },
      { perc: 30, tipo: "tinsel", testo: "1 tinsel: rosso o verde 3 volte su 10, argento o oro 7 volte su 10." },
    ],
  },
  {
    posizione: "2° posto",
    bonus: 2,
    righe: [
      { perc: 65, tipo: "palline", testo: "2 palline (decorate 88 volte su 100, uguali tra loro 5 volte su 100)." },
      { perc: 22, tipo: "filo", testo: "1 luce o 1 tinsel, verde o rosso." },
      { perc: 13, tipo: "filo", testo: "1 luce o 1 tinsel, oro o argento (bianco per le luci)." },
    ],
  },
  {
    posizione: "3° posto",
    bonus: 1,
    righe: [
      { perc: 80, tipo: "palline", testo: "2 palline (decorate 80 volte su 100, uguali tra loro 15 volte su 100)." },
      { perc: 14, tipo: "filo", testo: "1 luce o 1 tinsel, verde o rosso." },
      { perc: 6, tipo: "filo", testo: "1 luce o 1 tinsel, oro o argento (bianco per le luci)." },
    ],
  },
  {
    posizione: "Dal 4° posto in poi",
    bonus: 0,
    righe: [{ perc: 100, tipo: "palline", testo: "1 pallina (decorata 70 volte su 100, liscia 30)." }],
  },
];

// I doni del personaggio e della bacheca, in ordine alfabetico: così non si capisce da quale gioco arriva ognuno
export const NOMI_DONI_PERSONAGGIO = [...GIOCHI, ...GIOCHI_NUOVI].map((g) => g.nomePremio).sort((a, b) => a.localeCompare(b, "it"));
