// Gioco 4 · BISCOTTI ALLO ZENZERO (PIANO-GIOCHI.md sezione 11)
// Ripassa il contorno del biscotto con la glassa: parti dal pallino, segui la linea col dito senza uscire.
// 4 biscotti sempre più difficili (cuore, omino di zenzero, stella, albero), ognuno con il suo tempo.
// Punti = quanto hai coperto e quanto sei stato preciso; se finisci in tempo, anche un bonus.
import { casuale, limita, type Evento, type Gioco, type Mondo, type Tocco } from "./base.ts";

// ----- costanti (taratura) -----
const N = 360; // punti lungo il contorno
const TEMPI = [15, 21, 21, 25]; // s per biscotto
const MOLT = [1, 1.2, 1.4, 1.6]; // punti per biscotto, in più per i più difficili
const TOLLERANZA = 0.055; // in "raggi" del biscotto: oltre questa distanza dalla linea si sbava
const FINESTRA = 10; // punti del contorno "avanti" in cui il dito può trovare la linea
const INDIETRO = 3; // ... e indietro
const PUNTI = 300;
const PUNTI_TEMPO = 4; // per ogni secondo che avanza
const PAUSA = 1.3; // s tra un biscotto e l'altro
const SBAVATURE = 220; // quante macchie ricordare (per il disegno: le più vecchie vengono rimpiazzate)
const MAX_FUORI = 0.4; // lunghezza (in raggi) che si può sbavare: oltre, la glassa è rovinata e il biscotto finisce
const CANCELLA = 90; // punti di glassa che spariscono per ogni raggio di sbavatura (si rifà il pezzo)
const PESO_FUORI = 20; // nella precisione, un pezzo fuori vale come tanti pezzi sulla linea

export type StatoBiscotti = {
  caso: () => number;
  t: number;
  i: number; // biscotto in corso (0-3)
  punti_linea: [number, number][]; // il contorno, in unità (−1..1)
  p: number; // fino a dove si è coperto (indice)
  su: number; // lunghezza (unità) fatta sulla linea
  fuori: number; // lunghezza fatta fuori
  dito: { id: number; x: number; y: number } | null;
  sbavature: [number, number][]; // macchie fuori dalla linea (in unità)
  nato: number;
  fase: "gioco" | "esito";
  fase_t: number;
  punti: number;
  ultimo: number; // punti dell'ultimo biscotto
  conti: { fatti: number; completi: number };
  fine: boolean;
  eventi: Evento[];
};

// ---------- le forme ----------
type Pt = [number, number];
function catmullChiuso(p: Pt[]): Pt[] {
  const out: Pt[] = [];
  const n = p.length;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [p[(i - 1 + n) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]];
    for (let k = 0; k < 10; k++) {
      const t = k / 10;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return out;
}

// N punti a distanza uguale lungo una linea chiusa, centrati e scalati per stare in −1..1; il primo è in alto
function risistema(linea: Pt[]): Pt[] {
  const chiusa = [...linea, linea[0]];
  const xs = linea.map((q) => q[0]);
  const ys = linea.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const sc = 2 / Math.max(x1 - x0, y1 - y0);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const q = chiusa.map(([x, y]) => [(x - cx) * sc, (y - cy) * sc] as Pt);
  const lung = [0];
  for (let i = 1; i < q.length; i++) lung.push(lung[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
  const tot = lung[lung.length - 1];
  const out: Pt[] = [];
  let k = 1;
  for (let i = 0; i < N; i++) {
    const d = (tot * i) / N;
    while (k < lung.length - 1 && lung[k] < d) k++;
    const f = (d - lung[k - 1]) / (lung[k] - lung[k - 1] || 1);
    out.push([q[k - 1][0] + (q[k][0] - q[k - 1][0]) * f, q[k - 1][1] + (q[k][1] - q[k - 1][1]) * f]);
  }
  out.push(out[0]); // chiuso: l'ultimo punto torna al pallino di partenza
  return out;
}

export function forma(i: number): Pt[] {
  if (i === 0) {
    // cuore
    const c: Pt[] = [];
    for (let k = 0; k < 240; k++) {
      const t = (k / 240) * Math.PI * 2;
      c.push([16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]);
    }
    // parte dalla punta in alto al centro (t = 0 è già la tacca in alto), verso destra
    return risistema(c);
  }
  if (i === 1) {
    // omino di zenzero (metà destra dall'alto al cavallo, poi lo specchio)
    const destra: Pt[] = [
      [0, -1], [0.26, -0.94], [0.4, -0.76], [0.37, -0.55], [0.22, -0.42],
      [0.55, -0.42], [0.92, -0.4], [1.02, -0.22], [0.88, -0.07], [0.52, -0.1],
      [0.5, 0.2], [0.68, 0.55], [0.62, 0.82], [0.4, 0.86], [0.16, 0.52], [0, 0.34],
    ];
    const sinistra = destra.slice(1, -1).reverse().map(([x, y]) => [-x, y] as Pt);
    return risistema(catmullChiuso([...destra, ...sinistra]));
  }
  if (i === 2) {
    // stella a cinque punte
    const c: Pt[] = [];
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
      const r = k % 2 ? 0.45 : 1;
      c.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return risistema(c);
  }
  // albero
  return risistema([
    [0, -1], [0.45, -0.45], [0.22, -0.45], [0.6, 0], [0.3, 0], [0.78, 0.55], [0.14, 0.55], [0.14, 0.85],
    [-0.14, 0.85], [-0.14, 0.55], [-0.78, 0.55], [-0.3, 0], [-0.6, 0], [-0.22, -0.45], [-0.45, -0.45],
  ]);
}

// Dove sta il biscotto sullo schermo
export function geometria(m: Mondo) {
  const raggio = Math.min((m.w - 56) / 2, (m.h - m.sopra - m.sotto - 40) / 2.2, 190);
  const cx = m.w / 2;
  const cy = m.sopra + 16 + (m.h - m.sopra - m.sotto - 16) / 2;
  return { raggio, cx, cy, pos: (q: Pt) => ({ x: cx + q[0] * raggio, y: cy + q[1] * raggio }), tol: TOLLERANZA * raggio };
}

function nuovoBiscotto(s: StatoBiscotti) {
  s.punti_linea = forma(s.i);
  s.p = 0;
  s.su = 0;
  s.fuori = 0;
  s.dito = null;
  s.sbavature = [];
  s.nato = s.t;
  s.fase = "gioco";
}

const tempoRimasto = (s: StatoBiscotti) => Math.max(0, TEMPI[s.i] - (s.t - s.nato));

// Un punto toccato: sulla linea (avanza) o fuori (sbava)
function tocca(s: StatoBiscotti, g: ReturnType<typeof geometria>, x: number, y: number, daPrima: { x: number; y: number } | null) {
  const L = s.punti_linea;
  const pf = Math.floor(s.p);
  const j0 = Math.max(0, pf - INDIETRO);
  const j1 = Math.min(N, pf + FINESTRA);
  let meglio = -1;
  let d2 = Infinity;
  for (let j = j0; j <= j1; j++) {
    const p = g.pos(L[j]);
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < d2) {
      d2 = d;
      meglio = j;
    }
  }
  const unita = daPrima ? Math.hypot(x - daPrima.x, y - daPrima.y) / g.raggio : 0;
  if (Math.sqrt(d2) <= g.tol) {
    if (meglio > s.p) s.p = meglio;
    s.su += unita;
  } else {
    s.fuori += unita;
    s.p = Math.max(0, s.p - unita * CANCELLA); // sbavare cancella un po' di glassa già fatta
    if (daPrima) {
      if (s.sbavature.length >= SBAVATURE) s.sbavature.shift();
      s.sbavature.push([(x - g.cx) / g.raggio, (y - g.cy) / g.raggio]);
    }
  }
}

// Punti del biscotto per la glassa fatta finora: crescono sempre più in fretta man mano che ci si avvicina alla fine
// (c alla 2,5: a metà contorno 18%, a tre quarti 49%, al 90% 77%), e contano la precisione (q alla 1,5)
function puntiGlassa(s: StatoBiscotti) {
  const c = Math.floor(s.p) / N;
  const q = s.su / (s.su + s.fuori * PESO_FUORI || 1);
  return Math.round(PUNTI * MOLT[s.i] * c ** 2.5 * q ** 1.5);
}

function chiudi(s: StatoBiscotti, completo: boolean, m: Mondo, rovinato = false) {
  let p = puntiGlassa(s);
  if (completo) p += Math.round(tempoRimasto(s) * PUNTI_TEMPO * MOLT[s.i]);
  s.punti += p;
  s.ultimo = p;
  s.conti.fatti++;
  if (completo) s.conti.completi++;
  s.fase = "esito";
  s.fase_t = s.t;
  s.dito = null;
  s.eventi.push({ tipo: completo ? "completo" : rovinato ? "rovinato" : "tempo", x: m.w / 2, y: m.h / 2, testo: `+${p}`, livello: 0 });
}

export const biscotti: Gioco<StatoBiscotti> = {
  crea(seme) {
    const s: StatoBiscotti = {
      caso: casuale(seme),
      t: 0,
      i: 0,
      punti_linea: [],
      p: 0,
      su: 0,
      fuori: 0,
      dito: null,
      sbavature: [],
      nato: 0,
      fase: "gioco",
      fase_t: 0,
      punti: 0,
      ultimo: 0,
      conti: { fatti: 0, completi: 0 },
      fine: false,
      eventi: [],
    };
    nuovoBiscotto(s);
    return s;
  },

  aggiorna(s, dt, tocchi: readonly Tocco[], m) {
    if (s.fine) return;
    s.t += dt;
    const g = geometria(m);
    if (s.fase === "esito") {
      if (s.t - s.fase_t >= PAUSA) {
        s.i++;
        if (s.i >= TEMPI.length) {
          s.fine = true;
          s.eventi.push({ tipo: "fine" });
        } else nuovoBiscotto(s);
      }
      return;
    }
    for (const tc of tocchi) {
      if (tc.tipo === "giu" && !s.dito) {
        s.dito = { id: tc.id, x: tc.x, y: tc.y };
        tocca(s, g, tc.x, tc.y, null);
      } else if (tc.tipo === "muovi" && s.dito?.id === tc.id) {
        // si controlla ogni pezzetto del movimento (un dito veloce salta molti punti)
        const lungo = Math.hypot(tc.x - s.dito.x, tc.y - s.dito.y);
        const passi = Math.max(1, Math.ceil(lungo / (g.tol * 0.6)));
        let prec = { x: s.dito.x, y: s.dito.y };
        for (let k = 1; k <= passi; k++) {
          const x = s.dito.x + ((tc.x - s.dito.x) * k) / passi;
          const y = s.dito.y + ((tc.y - s.dito.y) * k) / passi;
          tocca(s, g, x, y, prec);
          prec = { x, y };
        }
        s.dito.x = tc.x;
        s.dito.y = tc.y;
      } else if (tc.tipo === "su" && s.dito?.id === tc.id) s.dito = null;
    }
    if (s.p >= N - 1) chiudi(s, true, m);
    else if (s.fuori > MAX_FUORI) chiudi(s, false, m, true);
    else if (tempoRimasto(s) <= 0) chiudi(s, false, m);
  },

  finito: (s) => s.fine,
  hud: (s) => ({ punteggio: s.punti + (s.fase === "gioco" ? puntiGlassa(s) : 0), tempo: s.fase === "gioco" ? tempoRimasto(s) : 0, etichetta: `${Math.min(TEMPI.length, s.i + 1)}/${TEMPI.length}` }),
  eventi: (s) => s.eventi,
  stats: (s) => ({ ...s.conti }),

  disegna(ctx, s, m, riduci) {
    ctx.clearRect(-20, -20, m.w + 40, m.h + 40);
    const g = geometria(m);
    const L = s.punti_linea;
    const entra = riduci ? 1 : limita((s.t - s.nato) / 0.4, 0, 1);
    const traccia = (da: number, a: number) => {
      ctx.beginPath();
      for (let j = da; j <= a; j++) {
        const p = g.pos(L[j]);
        ctx[j === da ? "moveTo" : "lineTo"](p.x, p.y);
      }
    };
    ctx.save();
    ctx.globalAlpha = entra;
    // il biscotto: pasta dorata con il bordo cotto
    traccia(0, N);
    ctx.closePath();
    ctx.fillStyle = "#c98a46";
    ctx.fill();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#a96b2c";
    ctx.stroke();
    // puntini di zenzero
    ctx.fillStyle = "rgba(120,70,20,.25)";
    for (let k = 0; k < 14; k++) {
      const a = k * 2.399;
      const r = 0.12 + ((k * 37) % 50) / 100;
      ctx.beginPath();
      ctx.arc(g.cx + Math.cos(a) * r * g.raggio * 0.6, g.cy + Math.sin(a) * r * g.raggio * 0.6, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // la linea da ripassare (tratteggio chiaro)
    traccia(0, N);
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(251,246,234,.65)";
    ctx.stroke();
    ctx.setLineDash([]);
    // le sbavature
    ctx.fillStyle = "rgba(251,246,234,.45)";
    for (const [x, y] of s.sbavature) {
      ctx.beginPath();
      ctx.arc(g.cx + x * g.raggio, g.cy + y * g.raggio, g.tol * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    // la glassa già fatta
    if (s.p > 0) {
      traccia(0, Math.floor(s.p));
      ctx.lineWidth = Math.max(6, g.tol * 0.8);
      ctx.strokeStyle = "#fbf6ea";
      ctx.stroke();
      traccia(0, Math.floor(s.p));
      ctx.lineWidth = Math.max(2, g.tol * 0.25);
      ctx.strokeStyle = "rgba(255,255,255,.9)";
      ctx.stroke();
    }
    // il pallino di partenza (e di arrivo): grande finché non si parte, poi segue la punta
    const punta = g.pos(L[Math.floor(s.p)]);
    const parte = g.pos(L[0]);
    if (s.p < 4) {
      const pulsa = riduci ? 0 : 3 * Math.sin(s.t * 4);
      ctx.beginPath();
      ctx.arc(parte.x, parte.y, g.tol * 0.9 + pulsa, 0, Math.PI * 2);
      ctx.fillStyle = "#e5481e";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#fbf6ea";
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(punta.x, punta.y, g.tol * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = "#e5481e";
      ctx.fill();
    }
    ctx.restore();
  },

  effetto(e, fx) {
    if (e.tipo === "completo") {
      fx.scoppio(e.x!, e.y!, ["#fbf6ea", "#f6c94a", "#e5481e"], 30, { velocita: 280 });
      fx.testo(e.x!, e.y! - 10, e.testo!, "#f6c94a", 34);
      fx.suono("record");
    } else if (e.tipo === "rovinato") {
      fx.trema(8);
      fx.testo(e.x!, e.y! - 40, "glassa rovinata!", "#e5481e", 26);
      fx.testo(e.x!, e.y! + 10, e.testo!, "#fbf6ea", 26);
      fx.suono("sbaglio");
    } else if (e.tipo === "tempo") {
      fx.testo(e.x!, e.y! - 10, e.testo!, "#fbf6ea", 30);
      fx.suono("tic");
    } else if (e.tipo === "fine") fx.suono("fineGioco");
  },
};
