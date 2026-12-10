// Gioco 14 · IL FRANCOBOLLO (PIANO-GIOCHI.md sezione 11)
// Il francobollo di Natale si è rotto in tessere scorrevoli (come il gioco del 15): tocca una tessera accanto al buco per
// farla scivolare e rimetti in ordine il disegno. Francobolli sempre più grandi. 120 secondi in tutto: più sei veloce e
// con meno mosse, più punti. Il puzzle è sempre risolvibile (si parte dal francobollo finito e si mescola con mosse vere).
import { casuale, limita, stile, type Evento, type Gioco, type Mondo, type Tocco } from "./base.ts";

// ----- costanti (taratura) -----
const TOTALE = 120; // s
const LIVELLI: [number, number, number][] = [[3, 3, 26], [3, 4, 36], [4, 4, 46], [4, 5, 58], [5, 5, 70], [5, 6, 84]]; // [colonne, righe, mosse di mescolamento]
const PUNTI = 120; // + 50 per livello
const PUNTI_LIVELLO = 50;
const PUNTI_VELOCITA = 3; // per ogni secondo sotto i 40 passato sul francobollo
const PUNTI_MOSSE = 2; // per ogni mossa sotto le 60 usate
const FRENATA = 14; // gli scorrimenti si assestano con una curva morbida

export type StatoFrancobollo = {
  caso: () => number;
  t: number;
  fine_t: number;
  livello: number;
  cols: number;
  righe: number;
  posto: number[]; // posto[casella] = id della tessera (l'ultima id è il buco)
  dx: number[]; // scarto visivo di ogni tessera (per id), in caselle
  dy: number[];
  mosse: number;
  soluzione: number[]; // id delle tessere da toccare, in ordine (serve al bot)
  nato: number;
  risolto_t: number; // quando è stato finito (−1 = no): breve festa prima del prossimo
  punti: number;
  conti: { finiti: number; mosse: number };
  fine: boolean;
  eventi: Evento[];
};

export function geometria(cols: number, righe: number, m: Mondo) {
  const lato = Math.min((m.w - 32) / cols, (m.h - m.sopra - m.sotto - 48) / righe, 120);
  const x0 = (m.w - lato * cols) / 2;
  const y0 = m.sopra + 12 + (m.h - m.sopra - m.sotto - 48 - lato * righe) / 2;
  return { lato, x0, y0, centro: (casella: number) => ({ x: x0 + ((casella % cols) + 0.5) * lato, y: y0 + (Math.floor(casella / cols) + 0.5) * lato }) };
}

function nuovoPuzzle(s: StatoFrancobollo) {
  const [cols, righe, quante] = LIVELLI[Math.min(s.livello, LIVELLI.length - 1)];
  s.cols = cols;
  s.righe = righe;
  const n = cols * righe;
  s.posto = Array.from({ length: n }, (_, i) => i);
  s.dx = new Array(n).fill(0);
  s.dy = new Array(n).fill(0);
  s.mosse = 0;
  s.soluzione = [];
  s.risolto_t = -1;
  s.nato = s.t;
  let buco = n - 1;
  let ultimo = -1;
  for (let k = 0; k < quante; k++) {
    const vicini = [buco - cols, buco + cols, buco % cols > 0 ? buco - 1 : -1, buco % cols < cols - 1 ? buco + 1 : -1].filter((v) => v >= 0 && v < n && v !== ultimo);
    const v = vicini[Math.floor(s.caso() * vicini.length)];
    s.soluzione.push(s.posto[v]); // la tessera spostata: per rimettere tutto a posto si tocca la stessa tessera, al contrario
    [s.posto[buco], s.posto[v]] = [s.posto[v], s.posto[buco]];
    ultimo = buco;
    buco = v;
  }
  s.soluzione.reverse();
  if (s.posto.every((id, i) => id === i)) nuovoPuzzle(s); // per caso già finito: si rimescola
}

const risolto = (s: StatoFrancobollo) => s.posto.every((id, i) => id === i);

export const francobollo: Gioco<StatoFrancobollo> = {
  crea(seme) {
    const s: StatoFrancobollo = {
      caso: casuale(seme),
      t: 0,
      fine_t: TOTALE,
      livello: 0,
      cols: 3,
      righe: 3,
      posto: [],
      dx: [],
      dy: [],
      mosse: 0,
      soluzione: [],
      nato: 0,
      risolto_t: -1,
      punti: 0,
      conti: { finiti: 0, mosse: 0 },
      fine: false,
      eventi: [],
    };
    nuovoPuzzle(s);
    return s;
  },

  aggiorna(s, dt, tocchi: readonly Tocco[], m) {
    if (s.fine) return;
    s.t += dt;
    const g = geometria(s.cols, s.righe, m);
    const k = Math.exp(-FRENATA * dt);
    for (let i = 0; i < s.dx.length; i++) {
      s.dx[i] *= k;
      s.dy[i] *= k;
      if (Math.abs(s.dx[i]) < 0.01) s.dx[i] = 0;
      if (Math.abs(s.dy[i]) < 0.01) s.dy[i] = 0;
    }
    if (s.risolto_t >= 0) {
      if (s.t - s.risolto_t >= 0.9) {
        s.livello++;
        nuovoPuzzle(s);
      }
    } else {
      for (const tc of tocchi) {
        if (tc.tipo !== "giu") continue;
        const c = Math.floor((tc.x - g.x0) / g.lato);
        const r = Math.floor((tc.y - g.y0) / g.lato);
        if (c < 0 || c >= s.cols || r < 0 || r >= s.righe) continue;
        const buco = s.posto.indexOf(s.cols * s.righe - 1);
        const [bc, br] = [buco % s.cols, Math.floor(buco / s.cols)];
        if (c !== bc && r !== br) continue; // solo sulla stessa riga o colonna del buco
        if (c === bc && r === br) continue;
        // scorrono tutte le tessere tra quella toccata e il buco
        const passo = c === bc ? [0, Math.sign(br - r)] : [Math.sign(bc - c), 0];
        let cc = bc;
        let rr = br;
        while (cc !== c || rr !== r) {
          const da = (rr - passo[1]) * s.cols + (cc - passo[0]);
          const a = rr * s.cols + cc;
          const id = s.posto[da];
          [s.posto[a], s.posto[da]] = [s.posto[da], s.posto[a]];
          s.dx[id] = -passo[0];
          s.dy[id] = -passo[1];
          cc -= passo[0];
          rr -= passo[1];
        }
        s.mosse++;
        s.conti.mosse++;
        s.eventi.push({ tipo: "scorre" });
        break;
      }
      if (risolto(s)) {
        const secondi = s.t - s.nato;
        const p = PUNTI + PUNTI_LIVELLO * s.livello + Math.round(limita(40 - secondi, 0, 40) * PUNTI_VELOCITA) + Math.round(limita(60 - s.mosse, 0, 60) * PUNTI_MOSSE);
        s.punti += p;
        s.conti.finiti++;
        s.risolto_t = s.t;
        s.eventi.push({ tipo: "finito", x: m.w / 2, y: m.h / 2, testo: `+${p}` });
      }
    }
    if (s.t >= s.fine_t) {
      s.fine = true;
      s.eventi.push({ tipo: "fine" });
    }
  },

  finito: (s) => s.fine,
  hud: (s) => ({ punteggio: s.punti, tempo: Math.max(0, s.fine_t - s.t), etichetta: `${s.mosse} mosse` }),
  eventi: (s) => s.eventi,
  stats: (s) => ({ ...s.conti }),

  disegna(ctx, s, m, riduci) {
    ctx.clearRect(-20, -20, m.w + 40, m.h + 40);
    const g = geometria(s.cols, s.righe, m);
    const W = g.lato * s.cols;
    const H = g.lato * s.righe;
    const imm = immagine(W, H);
    const n = s.cols * s.righe;
    const fatto = s.risolto_t >= 0;
    // il fondo: il buco
    ctx.fillStyle = "rgba(0,0,0,.25)";
    ctx.beginPath();
    ctx.roundRect(g.x0 - 4, g.y0 - 4, W + 8, H + 8, 8);
    ctx.fill();
    for (let casella = 0; casella < n; casella++) {
      const id = s.posto[casella];
      if (id === n - 1 && !fatto) continue;
      const p = g.centro(casella);
      const x = p.x + s.dx[id] * g.lato - g.lato / 2;
      const y = p.y + s.dy[id] * g.lato - g.lato / 2;
      const sx = ((id % s.cols) * g.lato) * imm.k;
      const sy = (Math.floor(id / s.cols) * g.lato) * imm.k;
      const spazio = fatto ? 0 : 1.5;
      ctx.drawImage(imm.c, sx, sy, g.lato * imm.k, g.lato * imm.k, x + spazio, y + spazio, g.lato - 2 * spazio, g.lato - 2 * spazio);
      if (!fatto) {
        // il numero piccolo nell'angolo (aiuta a ritrovare il posto)
        ctx.fillStyle = "rgba(30,56,38,.55)";
        ctx.font = `700 ${Math.round(g.lato * 0.17)}px ${stile.fontTitoli}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText(String(id + 1), x + 6, y + 5);
      }
    }
    if (fatto && !riduci) {
      ctx.strokeStyle = `rgba(246,201,74,${1 - (s.t - s.risolto_t) / 0.9})`;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.roundRect(g.x0 - 4, g.y0 - 4, W + 8, H + 8, 8);
      ctx.stroke();
    }
    if (s.livello === 0 && s.mosse === 0 && s.t < 8) {
      ctx.fillStyle = "rgba(251,246,234,.9)";
      ctx.font = `700 17px ${stile.fontTitoli}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("tocca le tessere accanto al buco", m.w / 2, g.y0 + H + 34);
    }
  },

  effetto(e, fx) {
    if (e.tipo === "scorre") fx.suono("carta");
    else if (e.tipo === "finito") {
      fx.scoppio(e.x!, e.y!, ["#f6c94a", "#fbf6ea", "#e5481e", "#3f8f5a"], 40, { velocita: 320 });
      fx.testo(e.x!, e.y! - 20, e.testo!, "#f6c94a", 32);
      fx.suono("record");
    } else if (e.tipo === "fine") fx.suono("fineGioco");
  },
};

// Il francobollo intero, disegnato una volta su un canvas nascosto (alta definizione) e poi ritagliato in tessere
const cache = new Map<string, { c: HTMLCanvasElement; k: number }>();
function immagine(W: number, H: number) {
  const chiave = `${Math.round(W)}x${Math.round(H)}`;
  let c = cache.get(chiave);
  if (c) return c;
  const k = Math.min(2, 1200 / Math.max(W, H));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(W * k);
  canvas.height = Math.round(H * k);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(k, k);
  disegnaFrancobollo(ctx, W, H);
  c = { c: canvas, k };
  cache.set(chiave, c);
  if (cache.size > 12) cache.delete(cache.keys().next().value!);
  return c;
}

function disegnaFrancobollo(ctx: CanvasRenderingContext2D, W: number, H: number) {
  // carta con la dentellatura ai bordi
  ctx.fillStyle = "#f6edd6";
  ctx.fillRect(0, 0, W, H);
  const b = Math.min(W, H) * 0.07;
  ctx.fillStyle = "#1e3826";
  ctx.fillRect(b, b, W - 2 * b, H - 2 * b);
  // cielo e neve
  const cielo = ctx.createLinearGradient(0, b, 0, H - b);
  cielo.addColorStop(0, "#27456b");
  cielo.addColorStop(0.7, "#3f6a8f");
  cielo.addColorStop(1, "#cfe3ee");
  ctx.fillStyle = cielo;
  ctx.fillRect(b * 1.5, b * 1.5, W - 3 * b, H - 3 * b);
  const x0 = b * 1.5;
  const y0 = b * 1.5;
  const w = W - 3 * b;
  const h = H - 3 * b;
  // stelle
  ctx.fillStyle = "rgba(251,246,234,.8)";
  for (let i = 0; i < 26; i++) {
    const sx = x0 + ((i * 97) % 100) / 100 * w;
    const sy = y0 + ((i * 53) % 55) / 100 * h;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  // luna
  ctx.fillStyle = "#fbf3c8";
  ctx.beginPath();
  ctx.arc(x0 + w * 0.8, y0 + h * 0.14, w * 0.07, 0, Math.PI * 2);
  ctx.fill();
  // colline di neve
  ctx.fillStyle = "#fbf6ea";
  ctx.beginPath();
  ctx.moveTo(x0, y0 + h * 0.82);
  ctx.quadraticCurveTo(x0 + w * 0.3, y0 + h * 0.7, x0 + w * 0.6, y0 + h * 0.8);
  ctx.quadraticCurveTo(x0 + w * 0.85, y0 + h * 0.86, x0 + w, y0 + h * 0.76);
  ctx.lineTo(x0 + w, y0 + h);
  ctx.lineTo(x0, y0 + h);
  ctx.closePath();
  ctx.fill();
  // l'albero
  const ax = x0 + w * 0.42;
  const base = y0 + h * 0.82;
  ctx.fillStyle = "#8a5a33";
  ctx.fillRect(ax - w * 0.02, base - h * 0.06, w * 0.04, h * 0.08);
  ctx.fillStyle = "#1e5b3a";
  ctx.strokeStyle = "rgba(10,30,20,.6)";
  ctx.lineWidth = 2;
  for (const [yy, ww] of [[0.22, 0.13], [0.34, 0.19], [0.47, 0.25]]) {
    ctx.beginPath();
    ctx.moveTo(ax, y0 + h * yy - h * 0.14);
    ctx.lineTo(ax + w * ww, y0 + h * yy + h * 0.1);
    ctx.lineTo(ax - w * ww, y0 + h * yy + h * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // palline e stella
  const palle: [number, number, string][] = [[0.38, 0.32, "#e5481e"], [0.48, 0.42, "#f6c94a"], [0.36, 0.52, "#f6c94a"], [0.5, 0.58, "#e5481e"], [0.42, 0.45, "#4f86c0"]];
  for (const [px, py, c] of palle) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x0 + w * (px + 0.0), y0 + h * py, w * 0.022, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#f6c94a";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? w * 0.03 : w * 0.07;
    ctx[i ? "lineTo" : "moveTo"](ax + Math.cos(a) * r, y0 + h * 0.07 + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  // un pupazzo
  const px = x0 + w * 0.78;
  const py = y0 + h * 0.8;
  ctx.fillStyle = "#fbf6ea";
  ctx.strokeStyle = "rgba(30,56,38,.6)";
  ctx.beginPath();
  ctx.arc(px, py, w * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px, py - w * 0.1, w * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#e9781c";
  ctx.beginPath();
  ctx.moveTo(px, py - w * 0.1);
  ctx.lineTo(px + w * 0.06, py - w * 0.09);
  ctx.lineTo(px, py - w * 0.08);
  ctx.fill();
  // scritta e valore
  ctx.fillStyle = "#e5481e";
  ctx.font = `700 ${Math.round(h * 0.065)}px ${stile.fontTitoli}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("NATALE", x0 + w * 0.06, y0 + h * 0.97 - h * 0.02);
  ctx.textAlign = "right";
  ctx.fillText("2026", x0 + w * 0.97, y0 + h * 0.97 - h * 0.02);
  // la dentellatura: semicerchi di carta sul bordo
  ctx.fillStyle = "#1e3826";
  const r = b * 0.55;
  for (let x = r; x < W; x += r * 2.4) {
    for (const y of [0, H]) {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let y = r; y < H; y += r * 2.4) {
    for (const x of [0, W]) {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
