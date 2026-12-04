// Gioco 5 · DOLCETTI IN FILA (PIANO-GIOCHI.md sezione 11)
// Scambia due dolcetti vicini (strisciando da uno all'altro, o toccandoli uno dopo l'altro) per allinearne 3 uguali.
// Scoppiano e ne cadono di nuovi: le reazioni a catena valgono di più. 60 secondi; uno scambio che non allinea
// niente torna indietro e costa 2 secondi (niente scambi a caso).
import { casuale, limita, type Evento, type Gioco, type Mondo, type Tocco } from "./base.ts";

// ----- costanti (taratura) -----
const COLONNE = 6;
const RIGHE = 7;
const TIPI = 5;
const DURATA = 60; // s
const MALUS = 2; // s tolti per uno scambio sbagliato
const PUNTI_TESSERA = 10;
const PUNTI_LUNGA = 40; // per ogni fila da 4 o più
const SCOPPIO = 0.2; // s in cui i dolcetti si rimpiccioliscono prima di sparire
const FRENATA = 13; // quanto in fretta gli spostamenti si assestano (curva morbida, senza rimbalzi)

export type Tessera = { t: number; dx: number; dy: number; morta: boolean }; // dx, dy = scarto (in caselle) dal posto, che torna a 0
export type StatoDolcetti = {
  caso: () => number;
  t: number;
  limite: number; // istante di fine (scende con gli errori)
  griglia: Tessera[]; // COLONNE × RIGHE, riga 0 in alto
  fase: "pronto" | "scambia" | "torna" | "scoppia" | "cade";
  fase_t: number;
  scambio: [number, number] | null; // ultime due caselle scambiate dal giocatore
  catena: number;
  scelta: number | null; // casella toccata (per il tocco-tocco)
  trascina: { cella: number; x: number; y: number } | null;
  punti: number;
  conti: { scambi: number; sbagliati: number; scoppiati: number; catenaMax: number };
  fine: boolean;
  eventi: Evento[];
};

export function geometria(m: Mondo) {
  const lato = Math.min((m.w - 32) / COLONNE, (m.h - m.sopra - m.sotto - 24) / RIGHE);
  const x0 = (m.w - lato * COLONNE) / 2;
  const y0 = m.sopra + 12 + (m.h - m.sopra - m.sotto - 24 - lato * RIGHE) / 2;
  return { lato, x0, y0, centro: (i: number) => ({ x: x0 + (i % COLONNE + 0.5) * lato, y: y0 + (Math.floor(i / COLONNE) + 0.5) * lato }) };
}

const vicini = (a: number, b: number) => {
  const [ca, ra, cb, rb] = [a % COLONNE, Math.floor(a / COLONNE), b % COLONNE, Math.floor(b / COLONNE)];
  return Math.abs(ca - cb) + Math.abs(ra - rb) === 1;
};

// Le tessere che fanno parte di una fila di 3 o più; le file lunghe (4+) vengono contate a parte
function trovaFile(g: Tessera[]) {
  const dentro = new Set<number>();
  let lunghe = 0;
  const scorri = (da: number, passo: number, n: number) => {
    let k = 0;
    while (k < n) {
      let j = k + 1;
      while (j < n && g[da + j * passo].t >= 0 && g[da + j * passo].t === g[da + k * passo].t) j++;
      if (g[da + k * passo].t >= 0 && j - k >= 3) {
        for (let q = k; q < j; q++) dentro.add(da + q * passo);
        if (j - k >= 4) lunghe++;
      }
      k = j;
    }
  };
  for (let r = 0; r < RIGHE; r++) scorri(r * COLONNE, 1, COLONNE);
  for (let c = 0; c < COLONNE; c++) scorri(c, COLONNE, RIGHE);
  return { dentro, lunghe };
}

// Gli scambi che allineano qualcosa (per il bot e per sapere se la partita può continuare)
export function mosseUtili(griglia: Tessera[]) {
  const out: { a: number; b: number; tessere: number }[] = [];
  const prova = (a: number, b: number) => {
    const g = griglia.map((x) => ({ ...x }));
    [g[a].t, g[b].t] = [g[b].t, g[a].t];
    const n = trovaFile(g).dentro.size;
    if (n) out.push({ a, b, tessere: n });
  };
  for (let i = 0; i < griglia.length; i++) {
    if (i % COLONNE < COLONNE - 1) prova(i, i + 1);
    if (i < griglia.length - COLONNE) prova(i, i + COLONNE);
  }
  return out;
}

function nuovaGriglia(s: StatoDolcetti) {
  do {
    do {
      s.griglia = Array.from({ length: COLONNE * RIGHE }, () => ({ t: Math.floor(s.caso() * TIPI), dx: 0, dy: 0, morta: false }));
    } while (trovaFile(s.griglia).dentro.size);
  } while (!mosseUtili(s.griglia).length);
}

function scambia(s: StatoDolcetti, a: number, b: number) {
  const g = s.griglia;
  [g[a], g[b]] = [g[b], g[a]];
  // ognuna parte dal posto vecchio e scivola in quello nuovo
  g[a].dx = ((b % COLONNE) - (a % COLONNE)) * 1;
  g[a].dy = Math.floor(b / COLONNE) - Math.floor(a / COLONNE);
  g[b].dx = ((a % COLONNE) - (b % COLONNE)) * 1;
  g[b].dy = Math.floor(a / COLONNE) - Math.floor(b / COLONNE);
}

function provaScambio(s: StatoDolcetti, a: number, b: number) {
  if (s.fase !== "pronto" || !vicini(a, b)) return;
  s.scelta = null;
  s.trascina = null;
  s.conti.scambi++;
  scambia(s, a, b);
  s.scambio = [a, b];
  s.fase = "scambia";
  s.fase_t = s.t;
  s.eventi.push({ tipo: "scambio" });
}

const assestato = (g: Tessera[]) => g.every((x) => x.dx === 0 && x.dy === 0);

function segnaFile(s: StatoDolcetti, g: ReturnType<typeof geometria>) {
  const { dentro, lunghe } = trovaFile(s.griglia);
  if (!dentro.size) return false;
  s.catena++;
  s.conti.catenaMax = Math.max(s.conti.catenaMax, s.catena);
  const p = (dentro.size * PUNTI_TESSERA + lunghe * PUNTI_LUNGA) * s.catena + (s.catena === 1 ? 1 : 0); // +1 per scambio riuscito: meno pareggi
  s.punti += p;
  s.conti.scoppiati += dentro.size;
  let sx = 0;
  let sy = 0;
  for (const i of dentro) {
    s.griglia[i].morta = true;
    sx += i % COLONNE;
    sy += Math.floor(i / COLONNE);
  }
  s.eventi.push({ tipo: "scoppio", x: g.x0 + (sx / dentro.size + 0.5) * g.lato, y: g.y0 + (sy / dentro.size + 0.5) * g.lato, testo: s.catena > 1 ? `+${p} ×${s.catena}` : `+${p}`, livello: s.catena + (lunghe ? 2 : 0) });
  s.fase = "scoppia";
  s.fase_t = s.t;
  return true;
}

function faiCadere(s: StatoDolcetti) {
  for (let c = 0; c < COLONNE; c++) {
    const colonna: Tessera[] = [];
    for (let r = RIGHE - 1; r >= 0; r--) {
      const x = s.griglia[r * COLONNE + c];
      if (!x.morta) colonna.push(x);
    }
    const mancano = RIGHE - colonna.length;
    // le superstiti scendono dal loro posto vecchio; le nuove cadono da sopra la griglia
    let riga = RIGHE - 1;
    colonna.forEach((x) => {
      const vecchia = s.griglia.indexOf(x);
      x.dy += Math.floor(vecchia / COLONNE) - riga;
      s.griglia[riga * COLONNE + c] = x;
      riga--;
    });
    for (let k = 0; k < mancano; k++) {
      s.griglia[riga * COLONNE + c] = { t: Math.floor(s.caso() * TIPI), dx: 0, dy: -(riga + 1 + 0.4 * k) - 1, morta: false };
      riga--;
    }
  }
  s.fase = "cade";
  s.fase_t = s.t;
}

export const dolcetti: Gioco<StatoDolcetti> = {
  crea(seme) {
    const s: StatoDolcetti = {
      caso: casuale(seme),
      t: 0,
      limite: DURATA,
      griglia: [],
      fase: "pronto",
      fase_t: 0,
      scambio: null,
      catena: 0,
      scelta: null,
      trascina: null,
      punti: 0,
      conti: { scambi: 0, sbagliati: 0, scoppiati: 0, catenaMax: 0 },
      fine: false,
      eventi: [],
    };
    nuovaGriglia(s);
    return s;
  },

  aggiorna(s, dt, tocchi: readonly Tocco[], m) {
    if (s.fine) return;
    s.t += dt;
    const g = geometria(m);

    // gli spostamenti si assestano piano (curva morbida)
    const k = Math.exp(-FRENATA * dt);
    for (const x of s.griglia) {
      x.dx *= k;
      x.dy *= k;
      if (Math.abs(x.dx) < 0.012) x.dx = 0;
      if (Math.abs(x.dy) < 0.012) x.dy = 0;
    }

    if (s.fase === "scambia" && assestato(s.griglia)) {
      if (!segnaFile(s, g)) {
        // niente da allineare: torna indietro e costa
        const [a, b] = s.scambio!;
        scambia(s, a, b);
        s.limite -= MALUS;
        s.conti.sbagliati++;
        s.fase = "torna";
        s.fase_t = s.t;
        const c = g.centro(b);
        s.eventi.push({ tipo: "sbaglio", x: c.x, y: c.y, testo: `−${MALUS} s` });
      } else s.catena = 1;
    } else if (s.fase === "torna" && assestato(s.griglia)) {
      s.fase = "pronto";
    } else if (s.fase === "scoppia" && s.t - s.fase_t >= SCOPPIO) {
      faiCadere(s);
    } else if (s.fase === "cade" && assestato(s.griglia)) {
      if (!segnaFile(s, g)) {
        s.catena = 0;
        if (!mosseUtili(s.griglia).length) {
          nuovaGriglia(s);
          s.eventi.push({ tipo: "rimescola" });
        }
        s.fase = "pronto";
      }
    }

    for (const tc of tocchi) {
      const cella = (() => {
        const c = Math.floor((tc.x - g.x0) / g.lato);
        const r = Math.floor((tc.y - g.y0) / g.lato);
        return c >= 0 && c < COLONNE && r >= 0 && r < RIGHE ? r * COLONNE + c : -1;
      })();
      if (tc.tipo === "giu" && cella >= 0 && s.fase === "pronto") {
        if (s.scelta !== null && vicini(s.scelta, cella)) provaScambio(s, s.scelta, cella);
        else {
          s.scelta = s.scelta === cella ? null : cella;
          s.trascina = { cella, x: tc.x, y: tc.y };
        }
      } else if (tc.tipo === "muovi" && s.trascina && s.fase === "pronto") {
        const dx = tc.x - s.trascina.x;
        const dy = tc.y - s.trascina.y;
        if (Math.hypot(dx, dy) > g.lato * 0.45) {
          const c0 = s.trascina.cella % COLONNE;
          const r0 = Math.floor(s.trascina.cella / COLONNE);
          const [c1, r1] = Math.abs(dx) > Math.abs(dy) ? [c0 + Math.sign(dx), r0] : [c0, r0 + Math.sign(dy)];
          if (c1 >= 0 && c1 < COLONNE && r1 >= 0 && r1 < RIGHE) provaScambio(s, s.trascina.cella, r1 * COLONNE + c1);
          s.trascina = null;
        }
      } else if (tc.tipo === "su") s.trascina = null;
    }
    if (s.t >= s.limite) {
      s.fine = true;
      s.eventi.push({ tipo: "fine" });
    }
  },

  finito: (s) => s.fine,
  hud: (s) => ({ punteggio: s.punti, tempo: Math.max(0, s.limite - s.t), molt: s.catena > 1 ? s.catena : undefined }),
  eventi: (s) => s.eventi,
  stats: (s) => ({ ...s.conti }),

  disegna(ctx, s, m, riduci) {
    ctx.clearRect(-20, -20, m.w + 40, m.h + 40);
    const g = geometria(m);
    // la teglia: fondo di feltro
    ctx.fillStyle = "rgba(243,232,207,.12)";
    ctx.beginPath();
    ctx.roundRect(g.x0 - 6, g.y0 - 6, g.lato * COLONNE + 12, g.lato * RIGHE + 12, 18);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.rect(g.x0 - 6, g.y0 - 6, g.lato * COLONNE + 12, g.lato * RIGHE + 12);
    ctx.clip();
    s.griglia.forEach((x, i) => {
      const c = g.centro(i);
      const px = c.x + x.dx * g.lato;
      const py = c.y + x.dy * g.lato;
      let sc = 1;
      if (x.morta) sc = riduci ? 0 : 1 - limita((s.t - s.fase_t) / SCOPPIO, 0, 1);
      if (sc <= 0.02) return;
      const scelta = s.scelta === i && s.fase === "pronto";
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(sc, sc);
      ctx.fillStyle = scelta ? "#f6c94a" : "#f3e8cf";
      ctx.beginPath();
      ctx.roundRect(-g.lato / 2 + 2, -g.lato / 2 + 2, g.lato - 4, g.lato - 4, 12);
      ctx.fill();
      disegnaDolcetto(ctx, x.t, g.lato * 0.34);
      ctx.restore();
    });
    ctx.restore();
  },

  effetto(e, fx) {
    if (e.tipo === "scambio") fx.suono("tic");
    else if (e.tipo === "scoppio") {
      fx.suono("colpo", Math.min(e.livello ?? 0, 10));
      fx.scoppio(e.x!, e.y!, ["#f6c94a", "#fbf6ea", "#e5481e"], 8 + (e.livello ?? 0) * 3, { velocita: 190, gravita: 420, dimensione: 3 });
      fx.testo(e.x!, e.y! - 20, e.testo!, "#f6c94a", 22);
    } else if (e.tipo === "sbaglio") {
      fx.testo(e.x!, e.y! - 20, e.testo!, "#e5481e", 20);
      fx.suono("sbaglio");
    } else if (e.tipo === "rimescola") fx.suono("carta");
    else if (e.tipo === "fine") fx.suono("fineGioco");
  },
};

// cinque dolcetti con forma E colore diversi (si distinguono anche senza vedere i colori)
function disegnaDolcetto(ctx: CanvasRenderingContext2D, tipo: number, r: number) {
  ctx.lineWidth = Math.max(2, r * 0.1);
  ctx.strokeStyle = "rgba(30,56,38,.65)";
  ctx.lineJoin = "round";
  if (tipo === 0) {
    // caramella incartata
    ctx.fillStyle = "#e5481e";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fbf6ea";
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, 0);
    ctx.lineTo(-r * 1.15, -r * 0.4);
    ctx.lineTo(-r * 1.15, r * 0.4);
    ctx.closePath();
    ctx.moveTo(r * 0.7, 0);
    ctx.lineTo(r * 1.15, -r * 0.4);
    ctx.lineTo(r * 1.15, r * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.stroke();
  } else if (tipo === 1) {
    // biscotto a stella
    ctx.fillStyle = "#e9a81c";
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? r * 0.5 : r * 1.1;
      ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (tipo === 2) {
    // cuore di zucchero
    ctx.fillStyle = "#ee8fb0";
    ctx.beginPath();
    ctx.moveTo(0, r * 0.95);
    ctx.bezierCurveTo(-r * 1.4, r * 0.1, -r * 0.8, -r * 0.9, 0, -r * 0.35);
    ctx.bezierCurveTo(r * 0.8, -r * 0.9, r * 1.4, r * 0.1, 0, r * 0.95);
    ctx.fill();
    ctx.stroke();
  } else if (tipo === 3) {
    // alberello di pan di zenzero verde
    ctx.fillStyle = "#3f8f5a";
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.05);
    ctx.lineTo(r * 0.85, r * 0.45);
    ctx.lineTo(r * 0.2, r * 0.45);
    ctx.lineTo(r * 0.2, r * 0.95);
    ctx.lineTo(-r * 0.2, r * 0.95);
    ctx.lineTo(-r * 0.2, r * 0.45);
    ctx.lineTo(-r * 0.85, r * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // confetto blu con puntini
    ctx.fillStyle = "#4f86c0";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fbf6ea";
    for (const [x, y] of [[-0.35, -0.2], [0.3, -0.35], [0, 0.3], [0.4, 0.25], [-0.4, 0.4]]) {
      ctx.beginPath();
      ctx.arc(x * r, y * r, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
