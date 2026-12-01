// Gioco 13 · IL GOMITOLO (PIANO-GIOCHI.md sezione 11)
// Un gomitolo rotola in un labirinto fino al cesto dei ricami. Il dito lo tira (come un filo): lui ti segue, ma i muri lo
// fermano e le punte degli aghi lo pungono (spinta indietro e filo tagliato). Il filo però SI RITIRA di continuo, anche
// quando il gomitolo sta fermo: se la coda del filo arriva al gomitolo, hai perso. Ogni casella nuova allunga il filo.
// Labirinti sempre più grandi e più pieni di aghi (e il filo si ritira sempre più in fretta).
// La logica lavora in "caselle" (1 casella = 1 unità).
import { casuale, limita, stile, type Evento, type Gioco, type Mondo, type Tocco } from "./base.ts";

// ----- costanti (taratura) -----
const FILO_MAX = 8; // caselle di filo al massimo
const RITIRO = (livello: number, t: number) => 1.7 + 0.2 * livello + 0.02 * t; // caselle al secondo che il filo si ritira: cresce con i labirinti e col tempo, così la partita finisce sempre (verso i 3 minuti il filo scappa più in fretta di quanto il gomitolo possa correre)
const FILO_PER_CASELLA = 1.8; // caselle di filo che regala una casella nuova del labirinto
const GRAZIA = 1.2; // s all'inizio di ogni labirinto senza ritiro
const PENA_AGO = 2.2; // caselle di filo tagliate da una puntura
const BARRA = 24; // px in alto per la barra del filo
const LIVELLI: [number, number, number][] = [[5, 7, 2], [6, 8, 4], [7, 10, 6], [8, 12, 8]]; // [colonne, righe, aghi]
const SPESSORE = 0.14; // spessore dei muri
const RAGGIO = 0.2; // il gomitolo
const RAGGIO_AGO = 0.07;
const LATO_AGO = 0.27; // distanza dell'ago dal centro della casella: sta su un lato del corridoio, dall'altra parte si passa (con poco spazio: bisogna mirare)
const TIRO = 16; // quanto forte il dito tira il gomitolo (1/s²)
const ATTRITO = 3.2;
const ATTRITO_LIBERO = 7; // senza dito: si ferma presto
const VMAX = 6; // caselle al secondo
const RIMBALZO = 0.25;
const SPINTA_AGO = 4; // caselle/s di spinta all'indietro
const PAUSA_AGO = 0.7; // s prima che lo stesso ago punga ancora
const PUNTI = 100; // + 30 per livello
const PUNTI_FILO = 12; // per ogni casella di filo che resta al cesto
const SOTTOPASSI = 3;

type Rett = [number, number, number, number]; // x0, y0, x1, y1
export type StatoGomitolo = {
  caso: () => number;
  t: number;
  filo: number; // caselle di filo che restano
  visitate: Set<number>; // caselle già visitate in questo labirinto
  livello: number;
  cols: number;
  righe: number;
  muri: boolean[][]; // per ogni casella [N, E, S, W]: c'è un muro?
  rett: Rett[];
  aghi: { x: number; y: number; ultimo: number }[];
  p: { x: number; y: number };
  v: { x: number; y: number };
  dito: { id: number; x: number; y: number } | null; // in caselle
  toccato: boolean; // il dito ha già toccato lo schermo (serve al suggerimento)
  scia: [number, number][];
  nato: number;
  punti: number;
  conti: { labirinti: number; punture: number };
  fine: boolean;
  eventi: Evento[];
};

export function geometria(cols: number, righe: number, m: Mondo) {
  const lato = Math.min((m.w - 24) / cols, (m.h - m.sopra - m.sotto - 16 - BARRA) / righe);
  const x0 = (m.w - lato * cols) / 2;
  const y0 = m.sopra + 8 + BARRA + (m.h - m.sopra - m.sotto - 16 - BARRA - lato * righe) / 2;
  return { lato, x0, y0, sx: (x: number) => x0 + x * lato, sy: (y: number) => y0 + y * lato, cx: (px: number) => (px - x0) / lato, cy: (py: number) => (py - y0) / lato };
}

// Labirinto "perfetto" (una sola strada tra due caselle) con la ricerca in profondità
function generaLabirinto(s: StatoGomitolo) {
  const [cols, righe, nAghi] = LIVELLI[Math.min(s.livello, LIVELLI.length - 1)];
  s.cols = cols;
  s.righe = righe;
  s.muri = Array.from({ length: cols * righe }, () => [true, true, true, true]);
  const visto = new Set<number>([0]);
  const pila = [0];
  const DXY = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  while (pila.length) {
    const cur = pila[pila.length - 1];
    const [c, r] = [cur % cols, Math.floor(cur / cols)];
    const liberi = DXY.map((d, i) => ({ i, nc: c + d[0], nr: r + d[1] })).filter((x) => x.nc >= 0 && x.nc < cols && x.nr >= 0 && x.nr < righe && !visto.has(x.nr * cols + x.nc));
    if (!liberi.length) {
      pila.pop();
      continue;
    }
    const x = liberi[Math.floor(s.caso() * liberi.length)];
    s.muri[cur][x.i] = false;
    s.muri[x.nr * cols + x.nc][(x.i + 2) % 4] = false;
    visto.add(x.nr * cols + x.nc);
    pila.push(x.nr * cols + x.nc);
  }
  // i muri come rettangoli (ogni lato una volta sola)
  const t = SPESSORE / 2;
  s.rett = [];
  for (let c = 0; c < cols; c++) for (let r = 0; r < righe; r++) {
    const m = s.muri[r * cols + c];
    if (m[0]) s.rett.push([c - t, r - t, c + 1 + t, r + t]);
    if (m[3]) s.rett.push([c - t, r - t, c + t, r + 1 + t]);
    if (c === cols - 1 && m[1]) s.rett.push([c + 1 - t, r - t, c + 1 + t, r + 1 + t]);
    if (r === righe - 1 && m[2]) s.rett.push([c - t, r + 1 - t, c + 1 + t, r + 1 + t]);
  }
  // gli aghi: sempre piantati contro un muro, così nel corridoio resta uno spazio libero per passare.
  // Metà sulla strada giusta (solo nei tratti dritti, dove c'è posto), metà nelle strade sbagliate (trappole per chi sbaglia).
  s.aghi = [];
  const arrivo = cols * righe - 1;
  const giusta = new Set(stradaDi(s.muri, cols, righe));
  const dritta = (c: number) => (!s.muri[c][0] && !s.muri[c][2] && s.muri[c][1] && s.muri[c][3] ? "v" : !s.muri[c][1] && !s.muri[c][3] && s.muri[c][0] && s.muri[c][2] ? "o" : "");
  const sulPercorso = [...giusta].filter((c) => c !== 0 && c !== arrivo && c !== 1 && dritta(c));
  const fuori = Array.from({ length: cols * righe }, (_, i) => i).filter((c) => !giusta.has(c));
  const metti = (cella: number, lato: number) => {
    const [dx, dy] = DXY[lato];
    s.aghi.push({ x: (cella % cols) + 0.5 + dx * LATO_AGO, y: Math.floor(cella / cols) + 0.5 + dy * LATO_AGO, ultimo: -10 });
  };
  const scegli = <T,>(a: T[]) => a.splice(Math.floor(s.caso() * a.length), 1)[0];
  for (let k = 0; k < nAghi; k++) {
    const dalPercorso = k % 2 === 0 && sulPercorso.length > 0;
    if (dalPercorso) {
      const c = scegli(sulPercorso);
      const v = dritta(c) === "v";
      metti(c, v ? (s.caso() < 0.5 ? 1 : 3) : s.caso() < 0.5 ? 0 : 2); // il lato è perpendicolare alla corsa
    } else if (fuori.length > 0) {
      const c = scegli(fuori);
      const lati = [0, 1, 2, 3].filter((l) => s.muri[c][l]);
      metti(c, lati.length ? lati[Math.floor(s.caso() * lati.length)] : 0);
    }
  }
  s.filo = FILO_MAX;
  s.visitate = new Set([0]);
  s.p = { x: 0.5, y: 0.5 };
  s.v = { x: 0, y: 0 };
  s.scia = [];
  s.nato = s.t;
}

// La strada dal via al cesto: elenco di caselle (serve per mettere gli aghi e per il bot)
export const strada = (s: StatoGomitolo) => stradaDi(s.muri, s.cols, s.righe);
function stradaDi(muri: boolean[][], cols: number, righe: number): number[] {
  const arrivo = cols * righe - 1;
  const prima = new Map<number, number>([[0, -1]]);
  const coda = [0];
  while (coda.length) {
    const cur = coda.shift()!;
    if (cur === arrivo) break;
    const [c, r] = [cur % cols, Math.floor(cur / cols)];
    for (let i = 0; i < 4; i++) {
      if (muri[cur][i]) continue;
      const n = (r + [-1, 0, 1, 0][i]) * cols + c + [0, 1, 0, -1][i];
      if (!prima.has(n)) {
        prima.set(n, cur);
        coda.push(n);
      }
    }
  }
  const out: number[] = [];
  for (let c = arrivo; c !== -1; c = prima.get(c)!) out.unshift(c);
  return out;
}

export const gomitolo: Gioco<StatoGomitolo> = {
  crea(seme) {
    const s: StatoGomitolo = {
      caso: casuale(seme),
      t: 0,
      filo: FILO_MAX,
      visitate: new Set(),
      livello: 0,
      cols: 5,
      righe: 7,
      muri: [],
      rett: [],
      aghi: [],
      p: { x: 0.5, y: 0.5 },
      v: { x: 0, y: 0 },
      dito: null,
      toccato: false,
      scia: [],
      nato: 0,
      punti: 0,
      conti: { labirinti: 0, punture: 0 },
      fine: false,
      eventi: [],
    };
    generaLabirinto(s);
    return s;
  },

  aggiorna(s, dt, tocchi: readonly Tocco[], m) {
    if (s.fine) return;
    s.t += dt;
    const g = geometria(s.cols, s.righe, m);
    for (const tc of tocchi) {
      if (tc.tipo === "giu") s.toccato = true;
      if (tc.tipo === "giu" || (tc.tipo === "muovi" && s.dito?.id === tc.id)) s.dito = { id: tc.id, x: g.cx(tc.x), y: g.cy(tc.y) };
      else if (tc.tipo === "su" && s.dito?.id === tc.id) s.dito = null;
    }
    const h = dt / SOTTOPASSI;
    for (let k = 0; k < SOTTOPASSI; k++) {
      // il filo tira il gomitolo verso il dito
      if (s.dito) {
        let ax = (s.dito.x - s.p.x) * TIRO;
        let ay = (s.dito.y - s.p.y) * TIRO;
        const a = Math.hypot(ax, ay);
        if (a > 30) {
          ax *= 30 / a;
          ay *= 30 / a;
        }
        s.v.x += (ax - ATTRITO * s.v.x) * h;
        s.v.y += (ay - ATTRITO * s.v.y) * h;
      } else {
        s.v.x -= ATTRITO_LIBERO * s.v.x * h;
        s.v.y -= ATTRITO_LIBERO * s.v.y * h;
      }
      const vel = Math.hypot(s.v.x, s.v.y);
      if (vel > VMAX) {
        s.v.x *= VMAX / vel;
        s.v.y *= VMAX / vel;
      }
      s.p.x += s.v.x * h;
      s.p.y += s.v.y * h;
      // i muri
      for (const [x0, y0, x1, y1] of s.rett) {
        if (s.p.x < x0 - RAGGIO || s.p.x > x1 + RAGGIO || s.p.y < y0 - RAGGIO || s.p.y > y1 + RAGGIO) continue;
        const qx = limita(s.p.x, x0, x1);
        const qy = limita(s.p.y, y0, y1);
        let dx = s.p.x - qx;
        let dy = s.p.y - qy;
        let d = Math.hypot(dx, dy);
        if (d >= RAGGIO) continue;
        if (d < 1e-6) {
          // il centro è dentro il muro: si esce dal lato più vicino
          const l = [s.p.x - x0, x1 - s.p.x, s.p.y - y0, y1 - s.p.y];
          const i = l.indexOf(Math.min(...l));
          [dx, dy] = [[-1, 0], [1, 0], [0, -1], [0, 1]][i];
          d = 0;
        } else {
          dx /= d;
          dy /= d;
        }
        s.p.x = qx + dx * RAGGIO;
        s.p.y = qy + dy * RAGGIO;
        const vn = s.v.x * dx + s.v.y * dy;
        if (vn < 0) {
          s.v.x -= (1 + RIMBALZO) * vn * dx;
          s.v.y -= (1 + RIMBALZO) * vn * dy;
        }
      }
    }
    // gli aghi
    for (const a of s.aghi) {
      if (s.t - a.ultimo < PAUSA_AGO) continue;
      const d = Math.hypot(s.p.x - a.x, s.p.y - a.y);
      if (d < RAGGIO + RAGGIO_AGO) {
        a.ultimo = s.t;
        s.filo -= PENA_AGO;
        s.conti.punture++;
        const nx = (s.p.x - a.x) / (d || 1);
        const ny = (s.p.y - a.y) / (d || 1);
        s.v.x = nx * SPINTA_AGO;
        s.v.y = ny * SPINTA_AGO;
        s.eventi.push({ tipo: "punta", x: g.sx(s.p.x), y: g.sy(s.p.y), testo: "filo tagliato!" });
      }
    }
    // la scia di filo (la parte che si vede è lunga quanto il filo che resta)
    const ultimo = s.scia[s.scia.length - 1];
    if (!ultimo || Math.hypot(ultimo[0] - s.p.x, ultimo[1] - s.p.y) > 0.12) {
      s.scia.push([s.p.x, s.p.y]);
      if (s.scia.length > 120) s.scia.shift();
    }
    // una casella nuova allunga il filo; intanto si ritira sempre, anche a gomitolo fermo
    const cella = Math.min(s.righe - 1, Math.floor(s.p.y)) * s.cols + Math.min(s.cols - 1, Math.floor(s.p.x));
    if (!s.visitate.has(cella)) {
      s.visitate.add(cella);
      s.filo = Math.min(FILO_MAX, s.filo + FILO_PER_CASELLA);
    }
    if (s.t - s.nato > GRAZIA) s.filo -= RITIRO(s.livello, s.t) * dt;
    // il cesto
    if (Math.hypot(s.p.x - (s.cols - 0.5), s.p.y - (s.righe - 0.5)) < 0.4) {
      const p = PUNTI + 30 * s.livello + Math.round(Math.max(0, s.filo) * PUNTI_FILO);
      s.punti += p;
      s.conti.labirinti++;
      s.eventi.push({ tipo: "cesto", x: m.w / 2, y: m.h / 2, testo: `+${p}` });
      s.livello++;
      generaLabirinto(s);
    }
    if (s.filo <= 0) {
      s.fine = true;
      s.eventi.push({ tipo: "finito", x: g.sx(s.p.x), y: g.sy(s.p.y), testo: "il filo è finito!" });
      s.eventi.push({ tipo: "fine" });
    }
  },

  finito: (s) => s.fine,
  hud: (s) => ({ punteggio: s.punti }),
  eventi: (s) => s.eventi,
  stats: (s) => ({ ...s.conti }),

  disegna(ctx, s, m, riduci) {
    ctx.clearRect(-20, -20, m.w + 40, m.h + 40);
    const g = geometria(s.cols, s.righe, m);
    const entra = riduci ? 1 : limita((s.t - s.nato) / 0.35, 0, 1);
    ctx.globalAlpha = entra;
    // la stoffa
    ctx.fillStyle = "rgba(243,232,207,.12)";
    ctx.beginPath();
    ctx.roundRect(g.x0 - 6, g.y0 - 6, g.lato * s.cols + 12, g.lato * s.righe + 12, 14);
    ctx.fill();
    // i muri: feltro crema con cucitura
    ctx.fillStyle = "#e9dcb8";
    for (const [x0, y0, x1, y1] of s.rett) {
      ctx.beginPath();
      ctx.roundRect(g.sx(x0), g.sy(y0), (x1 - x0) * g.lato, (y1 - y0) * g.lato, SPESSORE * g.lato * 0.5);
      ctx.fill();
    }
    // il cesto (arrivo)
    const cx = g.sx(s.cols - 0.5);
    const cy = g.sy(s.righe - 0.5);
    ctx.fillStyle = "#8a5a33";
    ctx.beginPath();
    ctx.roundRect(cx - g.lato * 0.34, cy - g.lato * 0.28, g.lato * 0.68, g.lato * 0.56, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(30,56,38,.7)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#f6c94a";
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = (i % 2 ? 0.07 : 0.17) * g.lato;
      ctx[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    // gli aghi: punta in su con la cruna
    for (const a of s.aghi) {
      const x = g.sx(a.x);
      const y = g.sy(a.y);
      const r = g.lato * 0.11;
      ctx.fillStyle = "#cfd6dc";
      ctx.strokeStyle = "rgba(30,56,38,.8)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e5481e";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    // il filo: solo la parte che resta (dal gomitolo all'indietro, lunga quanto il filo); quando è poco diventa più acceso
    const poco = s.filo < 2.5;
    if (s.scia.length > 1) {
      const punti: [number, number][] = [[s.p.x, s.p.y]];
      let resta = Math.max(0, s.filo);
      for (let i = s.scia.length - 1; i >= 0 && resta > 0; i--) {
        const [px0, py0] = punti[punti.length - 1];
        const seg = Math.hypot(s.scia[i][0] - px0, s.scia[i][1] - py0);
        if (seg <= resta) {
          punti.push(s.scia[i]);
          resta -= seg;
        } else {
          punti.push([px0 + ((s.scia[i][0] - px0) * resta) / seg, py0 + ((s.scia[i][1] - py0) * resta) / seg]);
          resta = 0;
        }
      }
      ctx.strokeStyle = poco && !riduci ? `rgba(255,${120 + 80 * Math.sin(s.t * 10)},40,.95)` : "rgba(229,72,30,.8)";
      ctx.lineWidth = Math.max(2.5, g.lato * 0.08);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      punti.forEach(([x, y], i) => ctx[i ? "lineTo" : "moveTo"](g.sx(x), g.sy(y)));
      ctx.stroke();
    }
    // la barra del filo, in alto: quanto ne resta
    const bx = 16;
    const bw = m.w - 32;
    const by = m.sopra + 6;
    ctx.fillStyle = "rgba(251,246,234,.2)";
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 10, 5);
    ctx.fill();
    ctx.fillStyle = poco ? "#e5481e" : "#f6c94a";
    ctx.beginPath();
    ctx.roundRect(bx, by, Math.max(10, bw * limita(s.filo / FILO_MAX, 0, 1)), 10, 5);
    ctx.fill();
    // il dito (il filo che tira)
    if (s.dito) {
      ctx.strokeStyle = "rgba(251,246,234,.5)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(g.sx(s.p.x), g.sy(s.p.y));
      ctx.lineTo(g.sx(s.dito.x), g.sy(s.dito.y));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // il gomitolo
    const px = g.sx(s.p.x);
    const py = g.sy(s.p.y);
    const r = RAGGIO * g.lato;
    const gr = ctx.createRadialGradient(px - r * 0.3, py - r * 0.3, r * 0.1, px, py, r);
    gr.addColorStop(0, "#f06a3c");
    gr.addColorStop(1, "#a82d10");
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(251,246,234,.55)";
    ctx.lineWidth = 1.5;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.ellipse(px, py, r * 0.95, r * (0.3 + 0.25 * Math.abs(k)), k * 0.7 + s.p.x * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (!s.toccato && s.livello === 0) {
      // il suggerimento, su due righe, dentro lo schermo (sparisce al primo tocco)
      ctx.fillStyle = "rgba(251,246,234,.95)";
      ctx.strokeStyle = "rgba(30,56,38,.9)";
      ctx.lineWidth = 5;
      ctx.lineJoin = "round";
      ctx.font = `700 19px ${stile.fontTitoli}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const ly = g.y0 + g.lato * s.righe * 0.5;
      for (const [riga, dy] of [["tieni il dito premuto:", -30], ["il gomitolo ti segue,", -2], ["ma il filo si ritira!", 26]] as const) {
        ctx.strokeText(riga, m.w / 2, ly + dy);
        ctx.fillText(riga, m.w / 2, ly + dy);
      }
    }
  },

  effetto(e, fx) {
    if (e.tipo === "punta") {
      fx.trema(6);
      fx.testo(e.x!, e.y! - 16, e.testo!, "#e5481e", 20);
      fx.suono("sbaglio");
    } else if (e.tipo === "finito") {
      fx.trema(8);
      fx.testo(e.x!, e.y! - 20, e.testo!, "#e5481e", 24);
      fx.suono("urto");
    } else if (e.tipo === "cesto") {
      fx.scoppio(e.x!, e.y!, ["#f6c94a", "#fbf6ea", "#e5481e"], 36, { velocita: 300 });
      fx.testo(e.x!, e.y! - 20, e.testo!, "#f6c94a", 30);
      fx.suono("record");
    } else if (e.tipo === "fine") fx.suono("fineGioco");
  },
};
