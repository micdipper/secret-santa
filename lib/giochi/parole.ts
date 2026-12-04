// Gioco 12 · PAROLE RICAMATE (PIANO-GIOCHI.md sezione 11)
// Le lettere di una parola di Natale sono state mescolate come fili di un ricamo: tocca le lettere nell'ordine giusto per
// rimettere insieme la parola. Parole sempre più lunghe. 75 secondi; una parola sbagliata costa 3 secondi (niente tentativi
// a caso), "salta" ne costa 5. Più sei veloce, più punti.
import { casuale, limita, stile, type Evento, type Gioco, type Mondo, type Tocco } from "./base.ts";

// ----- costanti (taratura) -----
const DURATA = 75; // s
const MALUS_SBAGLIO = 3; // s
const MALUS_SALTA = 5; // s
const PUNTI_LETTERA = 10;
const PUNTI_VELOCITA = 4; // per ogni secondo sotto i 14 passato sulla parola
const PAUSA_OK = 0.55; // s in cui si vede la parola giusta
const PAUSA_NO = 0.5; // s in cui la parola sbagliata trema

export const PAROLE = [
  "NEVE", "ELFO", "LUCE", "DONO", "PACE", "GELO", "MAGI", "ORSO",
  "BABBO", "RENNA", "CALZA", "FESTA", "SLITTA", "ANGELO", "STELLA", "PUPAZZO",
  "NATALE", "ALBERO", "REGALI", "CAMINO", "BEFANA", "FIOCCO", "BISCOTTO", "VISCHIO",
  "CANDELA", "PRESEPE", "CAMPANA", "PANDORO", "TOMBOLA", "ZENZERO", "CAMPANE", "MAGLIONE",
  "PANETTONE", "GHIRLANDA", "CASTAGNE", "TORRONE", "CIOCCOLATA", "CORNAMUSA",
].filter((p, i, a) => a.indexOf(p) === i && p.length <= 9);

export type Tessera = { ch: string; usata: boolean };
export type StatoParole = {
  caso: () => number;
  t: number;
  fine_t: number;
  parola: string;
  n: number; // lettere
  tessere: Tessera[];
  slot: number[]; // indice della tessera messa in ogni casella (−1 = vuota)
  usate: string[];
  inizio: number; // inizio della parola
  esito: { tipo: "ok" | "no"; t: number } | null;
  punti: number;
  conti: { parole: number; sbagliate: number; saltate: number };
  fine: boolean;
  eventi: Evento[];
};

export function geometria(n: number, m: Mondo) {
  const larghezza = m.w - 32;
  const slotW = Math.min(44, larghezza / n - 4);
  const colonne = Math.min(5, n);
  const righe = Math.ceil(n / colonne);
  const tile = Math.min(58, (larghezza - (colonne - 1) * 8) / colonne);
  const yTessere = m.sopra + (m.h - m.sopra - m.sotto) * 0.42;
  const tw = colonne * tile + (colonne - 1) * 8;
  return {
    larghezza,
    slotW,
    ySlot: m.sopra + 56,
    slotX: (k: number) => m.w / 2 - (n * (slotW + 4) - 4) / 2 + k * (slotW + 4) + slotW / 2,
    tile,
    tessera: (i: number) => {
      const r = Math.floor(i / colonne);
      const inRiga = r === righe - 1 ? n - colonne * (righe - 1) : colonne;
      const c = i % colonne;
      const w = inRiga * tile + (inRiga - 1) * 8;
      return { x: m.w / 2 - w / 2 + c * (tile + 8) + tile / 2, y: yTessere + r * (tile + 8) };
    },
    cancella: { x: m.w / 2 - tw / 2, y: yTessere + righe * (tile + 8) + 12, w: tw / 2 - 6, h: 56 },
    salta: { x: m.w / 2 + 6, y: yTessere + righe * (tile + 8) + 12, w: tw / 2 - 6, h: 56 },
  };
}

function nuovaParola(s: StatoParole) {
  const voluta = Math.min(9, 4 + Math.floor(s.usate.length / 2));
  let candidate = PAROLE.filter((p) => !s.usate.includes(p) && p.length === voluta);
  if (!candidate.length) candidate = PAROLE.filter((p) => !s.usate.includes(p));
  if (!candidate.length) {
    s.usate = [];
    candidate = PAROLE.filter((p) => p.length === voluta);
  }
  s.parola = candidate[Math.floor(s.caso() * candidate.length)];
  s.usate.push(s.parola);
  s.n = s.parola.length;
  let lettere: string[];
  do {
    lettere = s.parola.split("");
    for (let i = lettere.length - 1; i > 0; i--) {
      const j = Math.floor(s.caso() * (i + 1));
      [lettere[i], lettere[j]] = [lettere[j], lettere[i]];
    }
  } while (lettere.join("") === s.parola);
  s.tessere = lettere.map((ch) => ({ ch, usata: false }));
  s.slot = new Array(s.n).fill(-1);
  s.inizio = s.t;
  s.esito = null;
}

const dentro = (x: number, y: number, r: { x: number; y: number; w: number; h: number }) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

export const parole: Gioco<StatoParole> = {
  crea(seme) {
    const s: StatoParole = {
      caso: casuale(seme),
      t: 0,
      fine_t: DURATA,
      parola: "",
      n: 4,
      tessere: [],
      slot: [],
      usate: [],
      inizio: 0,
      esito: null,
      punti: 0,
      conti: { parole: 0, sbagliate: 0, saltate: 0 },
      fine: false,
      eventi: [],
    };
    nuovaParola(s);
    return s;
  },

  aggiorna(s, dt, tocchi: readonly Tocco[], m) {
    if (s.fine) return;
    s.t += dt;
    const g = geometria(s.n, m);

    if (s.esito) {
      const durata = s.esito.tipo === "ok" ? PAUSA_OK : PAUSA_NO;
      if (s.t - s.esito.t >= durata) {
        if (s.esito.tipo === "ok") nuovaParola(s);
        else {
          s.tessere.forEach((x) => (x.usata = false));
          s.slot.fill(-1);
          s.esito = null;
        }
      }
    } else {
      for (const tc of tocchi) {
        if (tc.tipo !== "giu") continue;
        if (dentro(tc.x, tc.y, g.cancella)) {
          // toglie l'ultima lettera messa
          for (let k = s.n - 1; k >= 0; k--) {
            if (s.slot[k] >= 0) {
              s.tessere[s.slot[k]].usata = false;
              s.slot[k] = -1;
              s.eventi.push({ tipo: "toglie" });
              break;
            }
          }
          continue;
        }
        if (dentro(tc.x, tc.y, g.salta)) {
          s.fine_t -= MALUS_SALTA;
          s.conti.saltate++;
          s.eventi.push({ tipo: "salta", x: m.w / 2, y: g.ySlot + 40, testo: `−${MALUS_SALTA} s` });
          nuovaParola(s);
          break;
        }
        const i = s.tessere.findIndex((x, k) => {
          const p = g.tessera(k);
          return !x.usata && Math.abs(tc.x - p.x) <= g.tile / 2 + 3 && Math.abs(tc.y - (p.y + g.tile / 2)) <= g.tile / 2 + 3;
        });
        if (i < 0) continue;
        const k = s.slot.indexOf(-1);
        if (k < 0) continue;
        s.slot[k] = i;
        s.tessere[i].usata = true;
        s.eventi.push({ tipo: "lettera", livello: k });
        if (s.slot.indexOf(-1) < 0) {
          const scritta = s.slot.map((q) => s.tessere[q].ch).join("");
          if (scritta === s.parola || PAROLE.includes(scritta)) {
            const secondi = s.t - s.inizio;
            const p = PUNTI_LETTERA * s.n + Math.round(limita(14 - secondi, 0, 14) * PUNTI_VELOCITA);
            s.punti += p;
            s.conti.parole++;
            s.esito = { tipo: "ok", t: s.t };
            s.eventi.push({ tipo: "giusta", x: m.w / 2, y: g.ySlot + 50, testo: `+${p}` });
          } else {
            s.fine_t -= MALUS_SBAGLIO;
            s.conti.sbagliate++;
            s.esito = { tipo: "no", t: s.t };
            s.eventi.push({ tipo: "sbagliata", x: m.w / 2, y: g.ySlot + 50, testo: `−${MALUS_SBAGLIO} s` });
          }
          break;
        }
      }
    }
    if (s.t >= s.fine_t) {
      s.fine = true;
      s.eventi.push({ tipo: "fine" });
    }
  },

  finito: (s) => s.fine,
  hud: (s) => ({ punteggio: s.punti, tempo: Math.max(0, s.fine_t - s.t), etichetta: `parola ${s.usate.length}` }),
  eventi: (s) => s.eventi,
  stats: (s) => ({ ...s.conti }),

  disegna(ctx, s, m, riduci) {
    ctx.clearRect(-20, -20, m.w + 40, m.h + 40);
    const g = geometria(s.n, m);
    // le caselle della parola, cucite
    const scossa = s.esito?.tipo === "no" && !riduci ? Math.sin((s.t - s.esito.t) * 60) * 6 * (1 - (s.t - s.esito.t) / PAUSA_NO) : 0;
    const buona = s.esito?.tipo === "ok";
    for (let k = 0; k < s.n; k++) {
      const x = g.slotX(k) + scossa;
      ctx.fillStyle = buona ? "#f6c94a" : "#f3e8cf";
      ctx.beginPath();
      ctx.roundRect(x - g.slotW / 2, g.ySlot - g.slotW / 2, g.slotW, g.slotW * 1.2, 8);
      ctx.fill();
      ctx.strokeStyle = "rgba(30,56,38,.4)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.roundRect(x - g.slotW / 2 + 3, g.ySlot - g.slotW / 2 + 3, g.slotW - 6, g.slotW * 1.2 - 6, 5);
      ctx.stroke();
      ctx.setLineDash([]);
      if (s.slot[k] >= 0) {
        ctx.fillStyle = s.esito?.tipo === "no" ? "#e5481e" : "#1e3826";
        ctx.font = `700 ${Math.round(g.slotW * 0.62)}px ${stile.fontTitoli}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(s.tessere[s.slot[k]].ch, x, g.ySlot + g.slotW * 0.1);
      }
    }
    // le tessere con le lettere mescolate
    s.tessere.forEach((t, i) => {
      const p = g.tessera(i);
      const y = p.y + g.tile / 2;
      ctx.globalAlpha = t.usata ? 0.25 : 1;
      ctx.fillStyle = "#e5481e";
      ctx.beginPath();
      ctx.roundRect(p.x - g.tile / 2, y - g.tile / 2 + (t.usata ? 3 : 0), g.tile, g.tile, 12);
      ctx.fill();
      if (!t.usata) {
        ctx.fillStyle = "#a82d10";
        ctx.beginPath();
        ctx.roundRect(p.x - g.tile / 2, y - g.tile / 2 + g.tile - 6, g.tile, 8, 4); // lo spessore: si può toccare
        ctx.fill();
        ctx.fillStyle = "#e5481e";
        ctx.beginPath();
        ctx.roundRect(p.x - g.tile / 2, y - g.tile / 2, g.tile, g.tile - 4, 12);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(251,246,234,.7)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.roundRect(p.x - g.tile / 2 + 5, y - g.tile / 2 + 5, g.tile - 10, g.tile - 14, 8);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#fbf6ea";
      ctx.font = `700 ${Math.round(g.tile * 0.55)}px ${stile.fontTitoli}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(t.ch, p.x, y - 2);
      ctx.globalAlpha = 1;
    });
    // i due tasti: cancella e salta (in rilievo: si toccano)
    for (const [r, testo, colore] of [[g.cancella, "⌫ cancella", "#fbf6ea"], [g.salta, `salta (−${MALUS_SALTA} s)`, "#fbf6ea"]] as const) {
      ctx.fillStyle = "#cdbb94";
      ctx.beginPath();
      ctx.roundRect(r.x, r.y + 4, r.w, r.h, 28);
      ctx.fill();
      ctx.fillStyle = colore;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 28);
      ctx.fill();
      ctx.fillStyle = "#1e3826";
      ctx.font = `700 16px ${stile.fontTitoli}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(testo, r.x + r.w / 2, r.y + r.h / 2);
    }
  },

  effetto(e, fx) {
    if (e.tipo === "lettera") fx.suono("tic");
    else if (e.tipo === "toglie") fx.suono("carta");
    else if (e.tipo === "giusta") {
      fx.scoppio(e.x!, e.y!, ["#f6c94a", "#fbf6ea", "#e5481e"], 24, { velocita: 260 });
      fx.testo(e.x!, e.y! + 20, e.testo!, "#f6c94a", 28);
      fx.suono("record");
    } else if (e.tipo === "sbagliata" || e.tipo === "salta") {
      fx.testo(e.x!, e.y! + 20, e.testo!, "#e5481e", 24);
      fx.suono("sbaglio");
    } else if (e.tipo === "fine") fx.suono("fineGioco");
  },
};
