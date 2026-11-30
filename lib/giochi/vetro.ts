// Gioco 3 · IL VETRO APPANNATO (PIANO-GIOCHI.md sezione 11)
// Gioco calmo: la finestra è tutta appannata e dietro ci sono tanti oggetti di Natale. Strofina col dito per
// scoprirli, poi tocca quello richiesto. Il panno è limitato (vince chi strofina poco e nel punto giusto) e il
// vetro riappanna piano. 8 oggetti da trovare, 3 cuori: un panno finito senza aver trovato l'oggetto toglie un cuore.
import { casuale, limita, stile, type Evento, type Gioco, type Mondo, type Tocco } from "./base.ts";

// ----- costanti (taratura) -----
const GW = 20; // celle di appannato in larghezza
const GH = 32; // ... e in altezza
const GIRI = 8;
const VITE = 3;
const OGGETTI = [6, 6, 7, 7, 8, 8, 8, 8]; // quanti oggetti nascosti per ogni giro
const PANNO = 100;
const SPESA_VETRO = [0.3, 0.28, 0.26, 0.24, 0.22, 0.2, 0.18, 0.16]; // per giro: il panno basta per pulire questa parte del vetro (se si strofina sempre su celle nuove); cala ogni giro
const RAGGIO = 0.085; // raggio del panno, in larghezze della finestra
const FORZA = 0.25; // quanto appanna in meno un passaggio
const RIAPPANNA = [0.16, 0.2, 0.24, 0.28, 0.32, 0.36, 0.4, 0.44]; // per giro, al secondo: il vetro riappanna sempre più in fretta
const VISIBILE = 0.25; // sotto questo appannamento l'oggetto si vede e si può toccare
const SBAGLIO_PANNO = 25;
const PUNTI = 40; // + il panno che resta (0-100) + 3 per ogni secondo avanzato (così i pareggi sono rari)
const TEMPO_GIRO = [10, 9.3, 8.6, 8, 7.4, 6.9, 6.4, 6]; // s per trovare l'oggetto: il tempo scade = giro perso
const PUNTI_SECONDO = 5;
const PAUSA = 1.2; // s tra un giro e l'altro
const TOCCO_MAX = 0.35; // s e
const TOCCO_SPOSTA = 12; // px: un tocco, non una strofinata
const TETTO = 200; // s: fine comunque

export const NOMI = ["la stella", "la campana", "la calza", "il bastoncino", "il regalo", "l'albero", "il pupazzo", "il cuore"];

export type Oggetto = { tipo: number; u: number; v: number; preso: boolean };
export type StatoVetro = {
  caso: () => number;
  t: number;
  giro: number;
  fase: "gioco" | "esito";
  fase_t: number;
  riuscito: boolean;
  nato: number; // inizio del giro
  nebbia: number[]; // 0 = pulito, 1 = appannato
  oggetti: Oggetto[];
  bersaglio: number; // indice dell'oggetto richiesto
  panno: number;
  dito: { id: number; x: number; y: number; x0: number; y0: number; t0: number; mosso: number } | null;
  vite: number;
  punti: number;
  conti: { trovati: number; falliti: number; sbagli: number };
  fine: boolean;
  eventi: Evento[];
  versione: number; // cambia a ogni modifica della nebbia (il disegno la usa per aggiornare l'immagine)
};

// La finestra sullo schermo (anche per il bot): rettangolo di vetro
export function geometria(m: Mondo) {
  const x = 16;
  const y = m.sopra + 72;
  const w = m.w - 32;
  const h = Math.max(160, m.h - m.sopra - m.sotto - 72 - 52);
  const raggio = RAGGIO * w;
  return { x, y, w, h, raggio, pos: (o: { u: number; v: number }) => ({ x: x + o.u * w, y: y + o.v * h }) };
}

function nuovoGiro(s: StatoVetro) {
  const n = OGGETTI[Math.min(s.giro, OGGETTI.length - 1)];
  s.nebbia = new Array(GW * GH).fill(1);
  s.versione++;
  s.panno = PANNO;
  s.fase = "gioco";
  s.nato = s.t;
  s.dito = null;
  // tipi diversi, in posti sparsi (non troppo vicini, in unità della finestra: larghezza 1, altezza ~1.6)
  const tipi = NOMI.map((_, i) => i);
  for (let i = tipi.length - 1; i > 0; i--) {
    const j = Math.floor(s.caso() * (i + 1));
    [tipi[i], tipi[j]] = [tipi[j], tipi[i]];
  }
  s.oggetti = [];
  for (let k = 0; k < n; k++) {
    let meglio: Oggetto | null = null;
    let distanza = -1;
    for (let prova = 0; prova < 60; prova++) {
      const o: Oggetto = { tipo: tipi[k], u: 0.16 + s.caso() * 0.68, v: 0.1 + s.caso() * 0.8, preso: false };
      const d = Math.min(9, ...s.oggetti.map((p) => Math.hypot(o.u - p.u, (o.v - p.v) * 1.6)));
      if (d > distanza) {
        distanza = d;
        meglio = o;
      }
      if (d > 0.3) break;
    }
    s.oggetti.push(meglio!);
  }
  s.bersaglio = Math.floor(s.caso() * n);
}

// Quanto è appannato il vetro in un punto (u, v)
export const appannato = (s: StatoVetro, u: number, v: number) => s.nebbia[Math.min(GH - 1, Math.floor(v * GH)) * GW + Math.min(GW - 1, Math.floor(u * GW))];

const tempoGiro = (s: StatoVetro) => Math.max(0, TEMPO_GIRO[Math.min(s.giro, TEMPO_GIRO.length - 1)] - (s.t - s.nato));

// Un passaggio del panno in (px, py): toglie appannato e consuma panno
function stampa(s: StatoVetro, g: ReturnType<typeof geometria>, px: number, py: number) {
  const cw = g.w / GW;
  const ch = g.h / GH;
  const j0 = Math.max(0, Math.floor((py - g.raggio - g.y) / ch));
  const j1 = Math.min(GH - 1, Math.floor((py + g.raggio - g.y) / ch));
  const i0 = Math.max(0, Math.floor((px - g.raggio - g.x) / cw));
  const i1 = Math.min(GW - 1, Math.floor((px + g.raggio - g.x) / cw));
  let tolto = 0;
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(g.x + (i + 0.5) * cw - px, g.y + (j + 0.5) * ch - py) / g.raggio;
      if (d >= 1) continue;
      const k = j * GW + i;
      const dopo = Math.max(0, s.nebbia[k] - FORZA * (1 - d * d));
      tolto += s.nebbia[k] - dopo;
      s.nebbia[k] = dopo;
    }
  }
  if (tolto > 0) {
    s.panno = Math.max(0, s.panno - (tolto * PANNO) / (GW * GH * SPESA_VETRO[Math.min(s.giro, SPESA_VETRO.length - 1)]));
    s.versione++;
  }
}

export const vetro: Gioco<StatoVetro> = {
  crea(seme) {
    const s: StatoVetro = {
      caso: casuale(seme),
      t: 0,
      giro: 0,
      fase: "gioco",
      fase_t: 0,
      riuscito: false,
      nato: 0,
      nebbia: [],
      oggetti: [],
      bersaglio: 0,
      panno: PANNO,
      dito: null,
      vite: VITE,
      punti: 0,
      conti: { trovati: 0, falliti: 0, sbagli: 0 },
      fine: false,
      eventi: [],
      versione: 0,
    };
    nuovoGiro(s);
    return s;
  },

  aggiorna(s, dt, tocchi: readonly Tocco[], m) {
    if (s.fine) return;
    s.t += dt;
    const g = geometria(m);

    if (s.fase === "esito") {
      // dopo un panno finito il vetro si pulisce da solo attorno all'oggetto, per mostrare dov'era
      if (!s.riuscito) {
        const o = s.oggetti[s.bersaglio];
        const p = g.pos(o);
        stampa(s, { ...g, raggio: g.raggio * 1.6 }, p.x, p.y);
        s.panno = 0;
      }
      if (s.t - s.fase_t >= PAUSA) {
        s.giro++;
        if (s.giro >= GIRI || s.vite <= 0) {
          s.fine = true;
          s.eventi.push({ tipo: "fine" });
        } else nuovoGiro(s);
      }
      if (s.t >= TETTO) s.fine = true;
      return;
    }

    for (const tc of tocchi) {
      if (tc.tipo === "giu" && !s.dito) {
        s.dito = { id: tc.id, x: tc.x, y: tc.y, x0: tc.x, y0: tc.y, t0: s.t, mosso: 0 };
        if (s.panno > 0) stampa(s, g, tc.x, tc.y);
      } else if (tc.tipo === "muovi" && s.dito?.id === tc.id) {
        const d = s.dito;
        const lungo = Math.hypot(tc.x - d.x, tc.y - d.y);
        d.mosso = Math.max(d.mosso, Math.hypot(tc.x - d.x0, tc.y - d.y0));
        // si stampa lungo il segmento, un passaggio ogni terzo di raggio
        const passi = Math.max(1, Math.ceil(lungo / (g.raggio / 3)));
        for (let k = 1; k <= passi && s.panno > 0; k++) stampa(s, g, d.x + ((tc.x - d.x) * k) / passi, d.y + ((tc.y - d.y) * k) / passi);
        d.x = tc.x;
        d.y = tc.y;
      } else if (tc.tipo === "su" && s.dito?.id === tc.id) {
        const d = s.dito;
        s.dito = null;
        if (d.mosso < TOCCO_SPOSTA && s.t - d.t0 <= TOCCO_MAX) scegli(s, g, d.x0, d.y0);
      }
    }
    if (s.fase !== "gioco") return;

    // il vetro riappanna piano
    for (let k = 0; k < s.nebbia.length; k++) if (s.nebbia[k] < 1) s.nebbia[k] = Math.min(1, s.nebbia[k] + RIAPPANNA[Math.min(s.giro, RIAPPANNA.length - 1)] * dt);
    s.versione++;

    if ((s.panno <= 0 && !s.dito) || tempoGiro(s) <= 0) {
      // panno finito: giro perso
      s.vite--;
      s.conti.falliti++;
      s.riuscito = false;
      s.fase = "esito";
      s.fase_t = s.t;
      s.eventi.push({ tipo: "perso" });
    }
    if (s.t >= TETTO) s.fine = true;
  },

  finito: (s) => s.fine,
  hud: (s) => ({ punteggio: s.punti, tempo: s.fase === "gioco" ? tempoGiro(s) : 0, vite: s.vite, viteMax: VITE, etichetta: `${Math.min(GIRI, s.giro + 1)}/${GIRI}` }),
  eventi: (s) => s.eventi,
  stats: (s) => ({ ...s.conti }),

  disegna(ctx, s, m, riduci) {
    ctx.clearRect(-20, -20, m.w + 40, m.h + 40);
    const g = geometria(m);

    // la richiesta, in alto: etichetta di stoffa con l'oggetto
    const o = s.oggetti[s.bersaglio];
    ctx.fillStyle = "#f3e8cf";
    ctx.beginPath();
    ctx.roundRect(16, m.sopra + 8, m.w - 32, 52, 16);
    ctx.fill();
    ctx.strokeStyle = "rgba(30,56,38,.35)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.roundRect(21, m.sopra + 13, m.w - 42, 42, 12);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#1e3826";
    ctx.font = `700 20px ${stile.fontTitoli}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`Trova ${NOMI[o.tipo]}`, 70, m.sopra + 35);
    disegnaOggetto(ctx, o.tipo, 42, m.sopra + 35, 15);

    // la finestra: cornice di legno e cielo di sera
    ctx.fillStyle = "#8a5a33";
    ctx.beginPath();
    ctx.roundRect(g.x - 8, g.y - 8, g.w + 16, g.h + 16, 18);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(g.x, g.y, g.w, g.h, 12);
    ctx.clip();
    const cielo = ctx.createLinearGradient(0, g.y, 0, g.y + g.h);
    cielo.addColorStop(0, "#27456b");
    cielo.addColorStop(1, "#1a2f4d");
    ctx.fillStyle = cielo;
    ctx.fillRect(g.x, g.y, g.w, g.h);
    // gli oggetti, attaccati al vetro: entrano piano all'inizio del giro
    const entra = riduci ? 1 : limita((s.t - s.nato) / 0.5, 0, 1);
    s.oggetti.forEach((ob) => {
      const p = g.pos(ob);
      ctx.globalAlpha = entra;
      const r = g.w * 0.085 * (s.fase === "esito" && ob === o && s.riuscito ? 1 + 0.15 * limita((s.t - s.fase_t) / 0.3, 0, 1) : 1);
      disegnaOggetto(ctx, ob.tipo, p.x, p.y, r);
    });
    ctx.globalAlpha = 1;
    // l'appannato: immagine piccola ingrandita con i bordi morbidi
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(immagineNebbia(s), g.x, g.y, g.w, g.h);
    // il vetro: un riflesso leggero
    ctx.strokeStyle = "rgba(251,246,234,.5)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(g.x + 14, g.y + 20);
    ctx.lineTo(g.x + 14, g.y + g.h * 0.3);
    ctx.stroke();
    ctx.restore();

    // il panno: barra in basso (quando è poco diventa rossa)
    const by = g.y + g.h + 24;
    ctx.fillStyle = "rgba(251,246,234,.25)";
    ctx.beginPath();
    ctx.roundRect(16, by, m.w - 32, 14, 7);
    ctx.fill();
    ctx.fillStyle = s.panno < 25 ? "#e5481e" : "#f6c94a";
    ctx.beginPath();
    ctx.roundRect(16, by, Math.max(14, (m.w - 32) * (s.panno / PANNO)), 14, 7);
    ctx.fill();
    ctx.fillStyle = "rgba(251,246,234,.75)";
    ctx.font = `700 13px ${stile.fontTitoli}`;
    ctx.textAlign = "left";
    ctx.fillText("panno", 20, by - 8);
  },

  effetto(e, fx) {
    if (e.tipo === "trovato") {
      fx.scoppio(e.x!, e.y!, ["#f6c94a", "#fbf6ea", "#3f8f5a"], 22, { velocita: 220 });
      fx.testo(e.x!, e.y! - 30, e.testo!, "#f6c94a", 28);
      fx.suono("record");
    } else if (e.tipo === "sbaglio") {
      fx.testo(e.x!, e.y! - 24, e.testo!, "#e5481e", 20);
      fx.suono("sbaglio");
    } else if (e.tipo === "perso") fx.suono("sbaglio");
    else if (e.tipo === "fine") fx.suono("fineGioco");
  },
};

function scegli(s: StatoVetro, g: ReturnType<typeof geometria>, x: number, y: number) {
  const k = s.oggetti.findIndex((o) => {
    const p = g.pos(o);
    return Math.hypot(p.x - x, p.y - y) <= g.w * 0.085 + 10 && appannato(s, o.u, o.v) < VISIBILE;
  });
  if (k < 0) return;
  const o = s.oggetti[k];
  const p = g.pos(o);
  if (k === s.bersaglio) {
    const punti = PUNTI + Math.round(s.panno) + Math.round(tempoGiro(s) * PUNTI_SECONDO);
    s.punti += punti;
    s.conti.trovati++;
    s.riuscito = true;
    s.fase = "esito";
    s.fase_t = s.t;
    s.eventi.push({ tipo: "trovato", x: p.x, y: p.y, testo: `+${punti}` });
  } else if (!o.preso) {
    o.preso = true;
    s.panno = Math.max(0, s.panno - SBAGLIO_PANNO);
    s.conti.sbagli++;
    s.eventi.push({ tipo: "sbaglio", x: p.x, y: p.y, testo: "no, quello no" });
  }
}

// ---------- disegno ----------
const immagini = new WeakMap<StatoVetro, { canvas: HTMLCanvasElement; versione: number }>();
function immagineNebbia(s: StatoVetro) {
  let c = immagini.get(s);
  if (!c) {
    const canvas = document.createElement("canvas");
    canvas.width = GW;
    canvas.height = GH;
    c = { canvas, versione: -1 };
    immagini.set(s, c);
  }
  if (c.versione !== s.versione) {
    const cx = c.canvas.getContext("2d")!;
    const dati = cx.createImageData(GW, GH);
    for (let k = 0; k < s.nebbia.length; k++) {
      dati.data[k * 4] = 226;
      dati.data[k * 4 + 1] = 235;
      dati.data[k * 4 + 2] = 243;
      dati.data[k * 4 + 3] = Math.round(s.nebbia[k] * 255);
    }
    cx.putImageData(dati, 0, 0);
    c.versione = s.versione;
  }
  return c.canvas;
}

function disegnaOggetto(ctx: CanvasRenderingContext2D, tipo: number, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = Math.max(1.5, r * 0.08);
  ctx.strokeStyle = "rgba(30,56,38,.7)";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (tipo === 0) {
    // stella
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? r * 0.45 : r;
      ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = "#f6c94a";
    ctx.fill();
    ctx.stroke();
  } else if (tipo === 1) {
    // campana
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, -r * 0.8);
    ctx.quadraticCurveTo(-r * 0.2, -r * 0.95, 0, -r * 0.95);
    ctx.quadraticCurveTo(r * 0.2, -r * 0.95, r * 0.2, -r * 0.8);
    ctx.quadraticCurveTo(r * 0.9, -r * 0.3, r * 0.95, r * 0.5);
    ctx.lineTo(-r * 0.95, r * 0.5);
    ctx.quadraticCurveTo(-r * 0.9, -r * 0.3, -r * 0.2, -r * 0.8);
    ctx.fillStyle = "#e9a81c";
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, r * 0.68, r * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = "#c28a10";
    ctx.fill();
    ctx.stroke();
  } else if (tipo === 2) {
    // calza
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.8);
    ctx.lineTo(r * 0.35, -r * 0.8);
    ctx.lineTo(r * 0.35, r * 0.1);
    ctx.quadraticCurveTo(r * 0.95, r * 0.15, r * 0.95, r * 0.6);
    ctx.quadraticCurveTo(r * 0.9, r * 0.95, r * 0.45, r * 0.95);
    ctx.lineTo(-r * 0.2, r * 0.95);
    ctx.quadraticCurveTo(-r * 0.45, r * 0.9, -r * 0.45, r * 0.55);
    ctx.closePath();
    ctx.fillStyle = "#e5481e";
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fbf6ea";
    ctx.beginPath();
    ctx.roundRect(-r * 0.55, -r * 0.95, r * 1, r * 0.4, r * 0.1);
    ctx.fill();
    ctx.stroke();
  } else if (tipo === 3) {
    // bastoncino
    ctx.lineWidth = r * 0.34;
    ctx.strokeStyle = "#fbf6ea";
    ctx.beginPath();
    ctx.moveTo(r * 0.4, r * 0.95);
    ctx.lineTo(r * 0.4, -r * 0.3);
    ctx.arc(0, -r * 0.3, r * 0.4, 0, -Math.PI, true);
    ctx.stroke();
    ctx.strokeStyle = "#e5481e";
    ctx.lineWidth = r * 0.34;
    ctx.setLineDash([r * 0.22, r * 0.38]);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (tipo === 4) {
    // regalo
    ctx.fillStyle = "#3f8f5a";
    ctx.beginPath();
    ctx.roundRect(-r * 0.85, -r * 0.55, r * 1.7, r * 1.4, r * 0.1);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e5481e";
    ctx.fillRect(-r * 0.15, -r * 0.55, r * 0.3, r * 1.4);
    ctx.fillRect(-r * 0.85, r * 0.05, r * 1.7, r * 0.3);
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, -r * 0.7, r * 0.3, r * 0.17, -0.4, 0, Math.PI * 2);
    ctx.ellipse(r * 0.3, -r * 0.7, r * 0.3, r * 0.17, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (tipo === 5) {
    // albero
    ctx.fillStyle = "#1e5b3a";
    for (const [y, w] of [[-0.2, 0.55], [0.2, 0.75], [0.6, 0.95]]) {
      ctx.beginPath();
      ctx.moveTo(0, r * (y - 0.75));
      ctx.lineTo(r * w, r * y + r * 0.2);
      ctx.lineTo(-r * w, r * y + r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = "#8a5a33";
    ctx.fillRect(-r * 0.12, r * 0.8, r * 0.24, r * 0.2);
    ctx.fillStyle = "#f6c94a";
    ctx.beginPath();
    ctx.arc(0, -r * 0.8, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (tipo === 6) {
    // pupazzo
    ctx.fillStyle = "#fbf6ea";
    ctx.beginPath();
    ctx.arc(0, r * 0.45, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -r * 0.25, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1e3826";
    ctx.fillRect(-r * 0.3, -r * 0.9, r * 0.6, r * 0.4);
    ctx.fillRect(-r * 0.45, -r * 0.55, r * 0.9, r * 0.12);
    ctx.fillStyle = "#e9781c";
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.25);
    ctx.lineTo(r * 0.45, -r * 0.18);
    ctx.lineTo(0, -r * 0.1);
    ctx.fill();
  } else {
    // cuore
    ctx.beginPath();
    ctx.moveTo(0, r * 0.85);
    ctx.bezierCurveTo(-r * 1.2, r * 0.1, -r * 0.7, -r * 0.8, 0, -r * 0.3);
    ctx.bezierCurveTo(r * 0.7, -r * 0.8, r * 1.2, r * 0.1, 0, r * 0.85);
    ctx.fillStyle = "#c0392b";
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
