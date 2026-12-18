// Gioco 7 · IL TRENINO (PIANO-GIOCHI.md sezione 11)
// Il trenino corre da solo sulla neve: striscia il dito per fargli girare (su, giù, destra, sinistra).
// Raccoglie i vagoni-regalo e si allunga (i punti vengono SOLO dai regali: vagare non vale niente); sempre più veloce. Si perde sbattendo contro il bordo, contro se stesso
// o contro i mucchi di neve (ne compare uno ogni 3 vagoni). Il vagone dorato scade in fretta ma vale il triplo.
import { casuale, limita, stile, type Evento, type Gioco, type Mondo, type Tocco } from "./base.ts";

// ----- costanti (taratura) -----
export const COLONNE = 11;
export const RIGHE = 16;
const PASSO_INIZIALE = 0.22; // s per casella
const PASSO_MIN = 0.085;
const PASSO_PER_VAGONE = 0.0035; // s in meno a ogni vagone
const SOGLIA_STRISCIA = 22; // px per riconoscere una strisciata
const PUNTI_VAGONE = 10;
const PUNTI_ORO = 30;
const OGNI_ORO = 5; // ogni quanti vagoni arriva quello dorato
const DURATA_ORO = 7; // s
const OGNI_NEVE = 2; // ogni quanti vagoni compare un mucchio di neve
const NEVE_INIZIALE = 6; // mucchi di neve già sul campo all'inizio
export const COLORI_REGALO: [string, string][] = [
  ["#3f8f5a", "#e5481e"], // verde, croce vermiglia
  ["#4f86c0", "#f6c94a"], // blu, croce oro
  ["#e5481e", "#fbf6ea"], // vermiglio, croce crema
  ["#9a5a9a", "#f6c94a"], // prugna, croce oro
  ["#ee8fb0", "#fbf6ea"], // rosa, croce crema
];
export const COLORE_ORO = 5; // il regalo dorato ha il suo colore (croce vermiglia)
const ORO_COLORI: [string, string] = ["#f6c94a", "#e5481e"];
const TETTO = 100; // s: fine comunque

export type Dir = 0 | 1 | 2 | 3; // su, destra, giù, sinistra
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
type Cella = [number, number];

export type StatoTrenino = {
  caso: () => number;
  t: number;
  corpo: Cella[]; // testa per prima
  prima: Cella[]; // dov'era ogni pezzo prima dell'ultimo passo (per il movimento morbido)
  dir: Dir;
  coda: Dir[]; // direzioni scelte e non ancora eseguite (al massimo 2)
  cresce: number;
  acc: number; // tempo dall'ultimo passo
  vagone: Cella;
  colore: number; // colore del regalo da prendere
  colori: number[]; // colore di ogni vagone (indice = posto nel corpo; il posto 0 è la locomotiva)
  inCoda: number[]; // regali presi che devono ancora diventare vagoni (in ordine)
  oro: { c: number; r: number; scade: number } | null;
  sassi: Cella[];
  presi: number;
  passi: number;
  punti: number;
  dito: { id: number; x: number; y: number } | null;
  mosso: boolean; // ha già strisciato almeno una volta (serve al suggerimento)
  schianto: Cella | null;
  conti: { vagoni: number; ori: number; lunghezza: number };
  fine: boolean;
  eventi: Evento[];
};

export const passoDi = (lunghezza: number) => Math.max(PASSO_MIN, PASSO_INIZIALE - PASSO_PER_VAGONE * lunghezza);

export function geometria(m: Mondo) {
  const lato = Math.min((m.w - 24) / COLONNE, (m.h - m.sopra - m.sotto - 16) / RIGHE);
  const x0 = (m.w - lato * COLONNE) / 2;
  const y0 = m.sopra + 8 + (m.h - m.sopra - m.sotto - 16 - lato * RIGHE) / 2;
  return { lato, x0, y0, centro: (c: number, r: number) => ({ x: x0 + (c + 0.5) * lato, y: y0 + (r + 0.5) * lato }) };
}

const libera = (s: StatoTrenino, c: number, r: number) =>
  c >= 0 && c < COLONNE && r >= 0 && r < RIGHE && !s.corpo.some((p) => p[0] === c && p[1] === r) && !s.sassi.some((p) => p[0] === c && p[1] === r);

// Regola di giustizia: la neve non deve mai creare un vicolo cieco né chiudere una zona del campo.
// Ogni casella senza neve deve avere almeno 2 vicine senza neve (così nessun regalo, nemmeno negli angoli,
// finisce in un buco da cui si esce solo perdendo) e tutte le caselle senza neve devono restare collegate.
// Conta solo la neve (fissa): il corpo del trenino si muove ed è affare del giocatore.
export function campoGiusto(sassi: readonly Cella[]): boolean {
  const neve = new Set(sassi.map(([c, r]) => c * RIGHE + r));
  const dentro = (c: number, r: number) => c >= 0 && c < COLONNE && r >= 0 && r < RIGHE && !neve.has(c * RIGHE + r);
  let prima: Cella | null = null;
  let quante = 0;
  for (let c = 0; c < COLONNE; c++)
    for (let r = 0; r < RIGHE; r++) {
      if (neve.has(c * RIGHE + r)) continue;
      quante++;
      prima ??= [c, r];
      let vicine = 0;
      for (let d = 0; d < 4; d++) if (dentro(c + DX[d], r + DY[d])) vicine++;
      if (vicine < 2) return false;
    }
  if (!prima) return false;
  const visti = new Set([prima[0] * RIGHE + prima[1]]);
  const da: Cella[] = [prima];
  while (da.length) {
    const [c, r] = da.pop()!;
    for (let d = 0; d < 4; d++) {
      const nc = c + DX[d];
      const nr = r + DY[d];
      if (dentro(nc, nr) && !visti.has(nc * RIGHE + nr)) {
        visti.add(nc * RIGHE + nr);
        da.push([nc, nr]);
      }
    }
  }
  return visti.size === quante;
}

function cellaLibera(s: StatoTrenino, lontanoDallaTesta = 0, comeNeve = false): Cella | null {
  const [hc, hr] = s.corpo[0];
  for (let prova = 0; prova < 200; prova++) {
    const c = Math.floor(s.caso() * COLONNE);
    const r = Math.floor(s.caso() * RIGHE);
    if (!libera(s, c, r) || (s.vagone && s.vagone[0] === c && s.vagone[1] === r) || (s.oro && s.oro.c === c && s.oro.r === r)) continue;
    if (Math.abs(c - hc) + Math.abs(r - hr) < lontanoDallaTesta) continue;
    if (comeNeve && !campoGiusto([...s.sassi, [c, r]])) continue;
    return [c, r];
  }
  return null;
}

export const trenino: Gioco<StatoTrenino> = {
  crea(seme) {
    const s: StatoTrenino = {
      caso: casuale(seme),
      t: 0,
      corpo: [[5, 11], [5, 12], [5, 13]],
      prima: [[5, 11], [5, 12], [5, 13]],
      dir: 0,
      coda: [],
      cresce: 0,
      acc: 0,
      vagone: [5, 5],
      colore: 0,
      colori: [0, 1, 2],
      inCoda: [],
      oro: null,
      sassi: [],
      presi: 0,
      passi: 0,
      punti: 0,
      dito: null,
      mosso: false,
      schianto: null,
      conti: { vagoni: 0, ori: 0, lunghezza: 3 },
      fine: false,
      eventi: [],
    };
    s.vagone = cellaLibera(s, 4) ?? [5, 5];
    s.colore = Math.floor(s.caso() * COLORI_REGALO.length);
    // qualche mucchio di neve già sul campo, lontano dal trenino e senza chiudere la strada
    for (let i = 0; i < NEVE_INIZIALE; i++) {
      const n = cellaLibera(s, 5, true);
      if (n && !(Math.abs(n[0] - 5) <= 1)) s.sassi.push(n);
    }
    return s;
  },

  aggiorna(s, dt, tocchi: readonly Tocco[], m) {
    if (s.fine) return;
    s.t += dt;
    const g = geometria(m);

    // le strisciate scelgono la direzione
    for (const tc of tocchi) {
      if (tc.tipo === "giu") s.dito = { id: tc.id, x: tc.x, y: tc.y };
      else if (tc.tipo === "muovi" && s.dito?.id === tc.id) {
        const dx = tc.x - s.dito.x;
        const dy = tc.y - s.dito.y;
        if (Math.hypot(dx, dy) >= SOGLIA_STRISCIA) {
          const d: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
          const ultima = s.coda.length ? s.coda[s.coda.length - 1] : s.dir;
          if (d !== ultima && d !== (((ultima + 2) % 4) as Dir) && s.coda.length < 2) s.coda.push(d);
          s.mosso = true;
          s.dito = { id: tc.id, x: tc.x, y: tc.y }; // si riparte da qui: strisciate di fila
        }
      } else if (tc.tipo === "su") s.dito = null;
    }

    if (s.oro && s.t >= s.oro.scade) s.oro = null;
    s.acc += dt;
    const passo = passoDi(s.corpo.length);
    while (s.acc >= passo && !s.fine) {
      s.acc -= passo;
      avanza(s, g);
    }
    if (s.t >= TETTO) s.fine = true;
  },

  finito: (s) => s.fine,
  hud: (s) => ({ punteggio: s.punti, etichetta: `${s.corpo.length} pezzi` }),
  eventi: (s) => s.eventi,
  stats: (s) => ({ ...s.conti }),

  disegna(ctx, s, m, riduci) {
    ctx.clearRect(-20, -20, m.w + 40, m.h + 40);
    const g = geometria(m);
    // la neve: scacchiera molto tenue
    ctx.fillStyle = "rgba(243,232,207,.10)";
    ctx.beginPath();
    ctx.roundRect(g.x0 - 4, g.y0 - 4, g.lato * COLONNE + 8, g.lato * RIGHE + 8, 14);
    ctx.fill();
    for (let r = 0; r < RIGHE; r++) for (let c = 0; c < COLONNE; c++) {
      if ((c + r) % 2) continue;
      ctx.fillStyle = "rgba(243,232,207,.05)";
      ctx.fillRect(g.x0 + c * g.lato, g.y0 + r * g.lato, g.lato, g.lato);
    }
    // i mucchi di neve
    for (const [c, r] of s.sassi) {
      const p = g.centro(c, r);
      ctx.fillStyle = "#fbf6ea";
      ctx.beginPath();
      ctx.arc(p.x, p.y + g.lato * 0.1, g.lato * 0.42, Math.PI, 0);
      ctx.lineTo(p.x + g.lato * 0.42, p.y + g.lato * 0.4);
      ctx.lineTo(p.x - g.lato * 0.42, p.y + g.lato * 0.4);
      ctx.fill();
      ctx.strokeStyle = "rgba(30,56,38,.5)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // i vagoni da prendere
    const pulsa = riduci ? 0 : Math.sin(s.t * 6) * 0.05;
    const pv = g.centro(s.vagone[0], s.vagone[1]);
    regalo(ctx, pv.x, pv.y, g.lato * (0.4 + pulsa), ...COLORI_REGALO[s.colore]);
    if (s.oro) {
      const po = g.centro(s.oro.c, s.oro.r);
      const resto = limita((s.oro.scade - s.t) / DURATA_ORO, 0, 1);
      ctx.globalAlpha = resto < 0.3 && !riduci ? 0.5 + 0.5 * Math.sin(s.t * 14) : 1;
      regalo(ctx, po.x, po.y, g.lato * (0.4 + pulsa), "#f6c94a", "#e5481e");
      ctx.globalAlpha = 1;
    }
    // il trenino: ogni pezzo scivola dalla casella di prima a quella di adesso
    const k = limita(s.acc / passoDi(s.corpo.length), 0, 1);
    const e = k * k * (3 - 2 * k);
    const pos = (i: number) => {
      const a = s.prima[i] ?? s.prima[s.prima.length - 1];
      const b = s.corpo[i];
      const pa = g.centro(a[0], a[1]);
      const pb = g.centro(b[0], b[1]);
      return { x: pa.x + (pb.x - pa.x) * e, y: pa.y + (pb.y - pa.y) * e };
    };
    for (let i = s.corpo.length - 1; i >= 0; i--) {
      const p = pos(i);
      if (i === 0) locomotiva(ctx, p.x, p.y, g.lato, s.dir);
      else {
        const c = s.colori[i] === COLORE_ORO ? ORO_COLORI : COLORI_REGALO[s.colori[i] % COLORI_REGALO.length];
        regalo(ctx, p.x, p.y, g.lato * 0.4, c[0], c[1]); // lo stesso oggetto del regalo preso
      }
    }
    // suggerimento finché non si è mai strisciato
    if (!s.mosso) {
      ctx.fillStyle = "rgba(251,246,234,.85)";
      ctx.font = `700 20px ${stile.fontTitoli}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const cy = m.h / 2 - 20;
      ctx.fillText("striscia per girare", m.w / 2, cy);
      const o = riduci ? 0 : Math.sin(s.t * 4) * 6;
      ctx.font = `700 34px ${stile.fontTitoli}`;
      ctx.fillText("‹", m.w / 2 - 90 + o, cy + 40);
      ctx.fillText("›", m.w / 2 + 90 - o, cy + 40);
    }
  },

  effetto(e, fx) {
    if (e.tipo === "vagone") {
      fx.scoppio(e.x!, e.y!, ["#f6c94a", "#fbf6ea", "#3f8f5a"], 10, { velocita: 160, gravita: 300, dimensione: 3 });
      fx.testo(e.x!, e.y! - 20, e.testo!, "#f6c94a", 20);
      fx.suono("regalo", e.livello ?? 0);
    } else if (e.tipo === "oro") {
      fx.scoppio(e.x!, e.y!, ["#f6c94a", "#fbf6ea"], 24, { velocita: 260 });
      fx.testo(e.x!, e.y! - 24, e.testo!, "#f6c94a", 26);
      fx.suono("record");
    } else if (e.tipo === "neve") fx.suono("tic");
    else if (e.tipo === "schianto") {
      fx.trema(10);
      fx.scoppio(e.x!, e.y!, ["#fbf6ea", "#e5481e"], 24, { velocita: 280 });
      fx.suono("urto");
    } else if (e.tipo === "fine") fx.suono("fineGioco");
  },
};


function avanza(s: StatoTrenino, g: ReturnType<typeof geometria>) {
  if (s.coda.length) s.dir = s.coda.shift()!;
  const [hc, hr] = s.corpo[0];
  const c = hc + DX[s.dir];
  const r = hr + DY[s.dir];
  const cresce = s.cresce > 0;
  // la coda si sposta via: la sua casella è libera, a meno che il trenino non stia crescendo
  const corpoSenzaCoda = cresce ? s.corpo : s.corpo.slice(0, -1);
  const urta = c < 0 || c >= COLONNE || r < 0 || r >= RIGHE || corpoSenzaCoda.some((p) => p[0] === c && p[1] === r) || s.sassi.some((p) => p[0] === c && p[1] === r);
  s.prima = s.corpo.map((p) => [p[0], p[1]] as Cella);
  if (urta) {
    s.fine = true;
    s.schianto = [hc, hr];
    const p = g.centro(hc, hr);
    s.eventi.push({ tipo: "schianto", x: p.x, y: p.y });
    s.eventi.push({ tipo: "fine" });
    return;
  }
  s.corpo = [[c, r], ...(cresce ? s.corpo : s.corpo.slice(0, -1))];
  if (cresce) {
    s.cresce--;
    s.colori.push(s.inCoda.shift() ?? 0); // il nuovo vagone è proprio il regalo preso: stesso colore
  }
  s.passi++;
  s.conti.lunghezza = Math.max(s.conti.lunghezza, s.corpo.length);
  const p = g.centro(c, r);
  if (c === s.vagone[0] && r === s.vagone[1]) {
    s.cresce++;
    s.inCoda.push(s.colore);
    s.presi++;
    s.conti.vagoni++;
    s.vagone = cellaLibera(s, 3) ?? s.vagone;
    s.colore = Math.floor(s.caso() * COLORI_REGALO.length);
    s.eventi.push({ tipo: "vagone", x: p.x, y: p.y, testo: `+${PUNTI_VAGONE}`, livello: Math.min(s.presi, 12) });
    if (s.presi % OGNI_NEVE === 0) {
      const n = cellaLibera(s, 7, true); // lontana dalla testa: chi corre veloce deve avere il tempo di vederla
      if (n) {
        s.sassi.push(n);
        s.eventi.push({ tipo: "neve" });
      }
    }
    if (s.presi % OGNI_ORO === 0 && !s.oro) {
      const o = cellaLibera(s, 3);
      if (o) s.oro = { c: o[0], r: o[1], scade: s.t + DURATA_ORO };
    }
  } else if (s.oro && c === s.oro.c && r === s.oro.r) {
    s.cresce++;
    s.inCoda.push(COLORE_ORO);
    s.conti.ori++;
    s.oro = null;
    s.eventi.push({ tipo: "oro", x: p.x, y: p.y, testo: `+${PUNTI_ORO}` });
  }
  s.punti = s.conti.vagoni * PUNTI_VAGONE + s.conti.ori * PUNTI_ORO; // niente punti per il solo vagare: contano solo i regali presi
}

function regalo(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colore: string, nastro: string) {
  ctx.fillStyle = colore;
  ctx.strokeStyle = "rgba(30,56,38,.7)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - r, y - r, r * 2, r * 2, r * 0.25);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = nastro;
  ctx.fillRect(x - r * 0.18, y - r, r * 0.36, r * 2);
  ctx.fillRect(x - r, y - r * 0.18, r * 2, r * 0.36);
}

function locomotiva(ctx: CanvasRenderingContext2D, x: number, y: number, lato: number, dir: Dir) {
  const r = lato * 0.46;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(dir * (Math.PI / 2));
  ctx.fillStyle = "#e5481e";
  ctx.strokeStyle = "rgba(30,56,38,.8)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-r, -r, r * 2, r * 2, r * 0.4);
  ctx.fill();
  ctx.stroke();
  // finestrino e camino (davanti = su)
  ctx.fillStyle = "#fbf6ea";
  ctx.fillRect(-r * 0.5, r * 0.05, r, r * 0.55);
  ctx.fillStyle = "#f6c94a";
  ctx.fillRect(-r * 0.3, -r * 0.8, r * 0.6, r * 0.5);
  ctx.strokeRect(-r * 0.3, -r * 0.8, r * 0.6, r * 0.5);
  ctx.restore();
}
