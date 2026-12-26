// Gioco 25 · PANDOOM: sparatutto in prima persona, "finto 3D" anni '90, tutto natalizio.
// Il laboratorio di Babbo Natale è invaso: cammini per i corridoi e tiri palle di neve.
// Pollice sinistro: levetta per muoversi (avanti, indietro e di lato). Pollice destro: levetta per girare la
// visuale e, sopra, il tasto "Tira" (tenendo premuto tira di continuo; trascinando dal tasto si gira anche).
// La mira si aggiusta un poco da sola.
// Omino di zenzero: veloce, 1 colpo · pacco mordace: 1 colpo · pupazzo di neve: 2 colpi e tira carbone.
// Cioccolata calda = un cuore, mucchio di neve = +12 palle. 60 secondi, 5 cuori.
// Mappa, personaggi e disegni sono nostri (nessun pezzo di altri giochi).
import { casuale, limita, mescola, type Evento, type Gioco, type Mondo, type Tocco } from "./base.ts";

// ----- costanti (taratura) -----
export const DURATA = 60; // s
export const PUNTI_MAX = 6000;
export const CUORI = 5;
const PALLE_INIZIO = 30;
const PALLE_MAX = 60;
const PALLE_MUCCHIO = 12;
const RICARICA_VUOTO = 1.2; // s: senza palle ne torna una ogni tanto (non si resta mai bloccati)
const PASSO_CAMMINO = 2.6; // caselle/s
const GIRO = 2.7; // rad/s a levetta tutta di lato
const LEVA = 52; // px di corsa della levetta
const CADENZA = 0.32; // s tra un tiro e l'altro
const VEL_PALLA = 11; // caselle/s
const AIUTO = 0.14; // rad: se il nemico è quasi nel mirino, la palla va su di lui
const CARBONE_VEL = 3.2;
const CARBONE_OGNI = 3;
const INVULNERABILE = 1.8;
const DOPO_MORSO = 1.8; // s: chi ti ha morso resta fermo, così si ha il tempo di reagire
const OGNI = [2.4, 1.1]; // s tra un nemico e l'altro (inizio → fine)
const INSIEME = [2, 6];
export const NEMICI = {
  zenzero: { vita: 1, vel: 1.3, punti: 50, raggio: 0.3, alto: 0.72 },
  pacco: { vita: 1, vel: 0.9, punti: 40, raggio: 0.32, alto: 0.55 },
  pupazzo: { vita: 2, vel: 0.6, punti: 90, raggio: 0.38, alto: 0.92 },
} as const;
const COMBO_PASSO = 4;
const MOLT_MAX = 3;

// La mappa: ogni cifra è un tipo di muro, il punto è pavimento
export const MAPPA = [
  "1111111111111111",
  "1......1.......1",
  "1......1.......1",
  "1..22..........1",
  "1..22..1..33...1",
  "1......1..33...1",
  "111.1111.......1",
  "1.......1111.111",
  "1.......1......1",
  "1..3....1......1",
  "1.......4..22..1",
  "1.......1..22..1",
  "1111.1111......1",
  "1......1.......1",
  "1..............1",
  "1111111111111111",
];
const LATO = MAPPA.length;
export const muro = (x: number, y: number) => {
  const c = MAPPA[Math.floor(y)]?.[Math.floor(x)];
  return c === "." ? 0 : Number(c ?? 1);
};

export type TipoNemico = keyof typeof NEMICI;
export type Nemico = { tipo: TipoNemico; x: number; y: number; vita: number; colpito: number; morto: number; prossimoCarbone: number; fermo: number; fase: number };
type Palla = { x: number; y: number; vx: number; vy: number; carbone: boolean; viva: boolean };
export type Cosa = { tipo: "cioccolata" | "neve"; x: number; y: number; presa: boolean; torna: number };
type Levetta = { id: number; x0: number; y0: number; x: number; y: number } | null;

export type StatoPandoom = {
  caso: () => number;
  t: number;
  x: number;
  y: number;
  a: number;
  passo: number; // strada fatta (per far dondolare la mano)
  cuori: number;
  palle: number;
  ricarica: number;
  ultimoTiro: number;
  ferito: number; // istante dell'ultima ferita
  gioia: number; // istante dell'ultimo nemico preso
  levetta: Levetta; // muoversi (sinistra)
  sguardo: Levetta; // girare la visuale (destra)
  premuto: Levetta; // il dito sul tasto "Tira": tenendo premuto tira di continuo
  nemici: Nemico[];
  volo: Palla[];
  cose: Cosa[];
  prossimo: number;
  dist: number[]; // distanza in caselle dal giocatore (i nemici la seguono)
  casellaDist: number;
  punti: number;
  combo: number;
  conti: { tiri: number; presi: number; ferite: number };
  fine: boolean;
  eventi: Evento[];
};

const molt = (combo: number) => Math.min(MOLT_MAX, 1 + Math.floor(combo / COMBO_PASSO));
export const altezzaBarra = (m: Mondo) => 84 + m.sotto;
export const tastoTira = (m: Mondo) => ({ x: m.w - 58, y: m.h - altezzaBarra(m) - 172, r: 40 });
export const levettaSguardo = (m: Mondo) => ({ x: m.w - 70, y: m.h - altezzaBarra(m) - 62 });

// differenza tra due angoli, in (-π, π]
const scarto = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// niente muri tra i due punti
export function visibile(x0: number, y0: number, x1: number, y1: number) {
  const d = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.ceil(d / 0.12);
  for (let i = 1; i < n; i++) if (muro(mescola(x0, x1, i / n), mescola(y0, y1, i / n))) return false;
  return true;
}

// sposta stando lontano dai muri di `r`; un asse alla volta, così si scivola lungo le pareti
function sposta(o: { x: number; y: number }, dx: number, dy: number, r: number) {
  const libero = (x: number, y: number) => !muro(x - r, y - r) && !muro(x + r, y - r) && !muro(x - r, y + r) && !muro(x + r, y + r);
  if (libero(o.x + dx, o.y)) o.x += dx;
  if (libero(o.x, o.y + dy)) o.y += dy;
}

export function distanze(x: number, y: number) {
  const d = new Array<number>(LATO * LATO).fill(-1);
  const coda = [Math.floor(y) * LATO + Math.floor(x)];
  d[coda[0]] = 0;
  for (let i = 0; i < coda.length; i++) {
    const c = coda[i];
    for (const v of [c - 1, c + 1, c - LATO, c + LATO]) {
      if (v < 0 || v >= LATO * LATO || d[v] >= 0 || muro((v % LATO) + 0.5, Math.floor(v / LATO) + 0.5)) continue;
      d[v] = d[c] + 1;
      coda.push(v);
    }
  }
  return d;
}

function nasce(s: StatoPandoom) {
  const k = limita(s.t / DURATA, 0, 1);
  if (s.nemici.filter((n) => n.morto < 0).length >= Math.round(mescola(INSIEME[0], INSIEME[1], k))) return;
  // caselle non troppo vicine e non troppo lontane
  const buone = s.dist.map((d, i) => (d >= 5 && d <= 10 ? i : -1)).filter((i) => i >= 0);
  if (!buone.length) return;
  const i = buone[Math.floor(s.caso() * buone.length)];
  const sorte = s.caso();
  const tipo: TipoNemico = s.t > 10 && sorte < 0.22 + k * 0.12 ? "pupazzo" : sorte < 0.62 ? "zenzero" : "pacco";
  s.nemici.push({ tipo, x: (i % LATO) + 0.5, y: Math.floor(i / LATO) + 0.5, vita: NEMICI[tipo].vita, colpito: -9, morto: -1, prossimoCarbone: s.t + 1.5, fermo: 0, fase: s.caso() * 6 });
}

function muovi(s: StatoPandoom, n: Nemico, dt: number) {
  const dati = NEMICI[n.tipo];
  const d = Math.hypot(s.x - n.x, s.y - n.y);
  const vede = visibile(n.x, n.y, s.x, s.y);
  let tx = s.x;
  let ty = s.y;
  if (!vede) {
    // va verso la casella vicina più vicina al giocatore
    const cx = Math.floor(n.x);
    const cy = Math.floor(n.y);
    let meglio = s.dist[cy * LATO + cx];
    for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const v = s.dist[(cy + ay) * LATO + cx + ax];
      if (v >= 0 && v < meglio) {
        meglio = v;
        tx = cx + ax + 0.5;
        ty = cy + ay + 0.5;
      }
    }
  }
  if (d > 0.55 && s.t >= n.fermo) {
    const a = Math.atan2(ty - n.y, tx - n.x);
    const v = dati.vel * (1 + 0.35 * (s.t / DURATA)) * (s.t - n.colpito < 0.35 ? 0.2 : 1);
    sposta(n, Math.cos(a) * v * dt, Math.sin(a) * v * dt, 0.22);
  }
  if (n.tipo === "pupazzo" && vede && d > 1.8 && s.t >= n.prossimoCarbone) {
    n.prossimoCarbone = s.t + CARBONE_OGNI;
    const a = Math.atan2(s.y - n.y, s.x - n.x);
    s.volo.push({ x: n.x, y: n.y, vx: Math.cos(a) * CARBONE_VEL, vy: Math.sin(a) * CARBONE_VEL, carbone: true, viva: true });
  }
}

function ferisci(s: StatoPandoom) {
  if (s.t - s.ferito < INVULNERABILE) return;
  s.ferito = s.t;
  s.cuori--;
  s.combo = 0;
  s.conti.ferite++;
  s.eventi.push({ tipo: "ahi" });
}

export function tira(s: StatoPandoom) {
  if (s.t - s.ultimoTiro < CADENZA || s.palle <= 0) return;
  s.ultimoTiro = s.t;
  s.palle--;
  s.conti.tiri++;
  let a = s.a;
  let meglio = AIUTO;
  for (const n of s.nemici) {
    if (n.morto >= 0 || !visibile(s.x, s.y, n.x, n.y)) continue;
    const e = Math.abs(scarto(Math.atan2(n.y - s.y, n.x - s.x) - s.a));
    if (e < meglio) {
      meglio = e;
      a = Math.atan2(n.y - s.y, n.x - s.x);
    }
  }
  s.volo.push({ x: s.x, y: s.y, vx: Math.cos(a) * VEL_PALLA, vy: Math.sin(a) * VEL_PALLA, carbone: false, viva: true });
  s.eventi.push({ tipo: "lancio" });
}

function voliamo(s: StatoPandoom, p: Palla, dt: number) {
  // due passetti: così non attraversa nemici e spigoli
  for (let k = 0; k < 2 && p.viva; k++) {
    p.x += (p.vx * dt) / 2;
    p.y += (p.vy * dt) / 2;
    if (muro(p.x, p.y)) {
      p.viva = false;
      return;
    }
    if (p.carbone) {
      if (Math.hypot(p.x - s.x, p.y - s.y) < 0.28) {
        p.viva = false;
        ferisci(s);
      }
      continue;
    }
    const n = s.nemici.find((n) => n.morto < 0 && Math.hypot(p.x - n.x, p.y - n.y) < NEMICI[n.tipo].raggio);
    if (!n) continue;
    p.viva = false;
    n.colpito = s.t;
    if (--n.vita > 0) {
      s.eventi.push({ tipo: "toc" });
      return;
    }
    n.morto = s.t;
    s.gioia = s.t;
    s.conti.presi++;
    const mm = molt(s.combo);
    s.combo++;
    // qualche punto in più per i tiri da lontano: meno pareggi
    const v = NEMICI[n.tipo].punti * mm + Math.min(9, Math.floor(Math.hypot(n.x - s.x, n.y - s.y)));
    s.punti = Math.min(PUNTI_MAX, s.punti + v);
    s.eventi.push({ tipo: "preso", testo: `+${v}`, livello: s.combo });
  }
}

function leggi(s: StatoPandoom, tocchi: readonly Tocco[], m: Mondo) {
  const b = tastoTira(m);
  for (const t of tocchi) {
    if (t.tipo === "giu") {
      const dito = { id: t.id, x0: t.x, y0: t.y, x: t.x, y: t.y };
      if (t.x < m.w / 2) s.levetta = dito;
      else if (Math.hypot(t.x - b.x, t.y - b.y) <= b.r + 8) {
        s.premuto = dito;
        tira(s);
      } else s.sguardo = dito;
      continue;
    }
    for (const chi of ["levetta", "sguardo", "premuto"] as const) {
      const l = s[chi];
      if (l?.id !== t.id) continue;
      if (t.tipo === "muovi") Object.assign(l, { x: t.x, y: t.y });
      else s[chi] = null;
    }
  }
}

// quanto è spinta una levetta: [di lato, avanti] tra -1 e 1, con una zona morta al centro
export function spinta(l: Levetta): [number, number] {
  if (!l) return [0, 0];
  const f = (v: number) => (Math.abs(v) < 0.14 ? 0 : limita(v, -1, 1));
  return [f((l.x - l.x0) / LEVA), f((l.y0 - l.y) / LEVA)];
}

export const pandoom: Gioco<StatoPandoom> = {
  crea(seme) {
    return {
      caso: casuale(seme),
      t: 0,
      x: 2.5,
      y: 2.5,
      a: 0,
      passo: 0,
      cuori: CUORI,
      palle: PALLE_INIZIO,
      ricarica: 0,
      ultimoTiro: -9,
      ferito: -9,
      gioia: -9,
      levetta: null,
      sguardo: null,
      premuto: null,
      nemici: [],
      volo: [],
      cose: (
        [
          ["neve", 13.5, 2.5],
          ["neve", 2.5, 13.5],
          ["neve", 13.5, 13.5],
          ["neve", 5.5, 8.5],
          ["cioccolata", 9.5, 9.5],
          ["cioccolata", 5.5, 1.5],
          ["cioccolata", 9.5, 14.5],
        ] as const
      ).map(([tipo, x, y]) => ({ tipo, x, y, presa: false, torna: 0 })),
      prossimo: 1.5,
      dist: distanze(2.5, 2.5),
      casellaDist: -1,
      punti: 0,
      combo: 0,
      conti: { tiri: 0, presi: 0, ferite: 0 },
      fine: false,
      eventi: [],
    };
  },

  aggiorna(s, dt, tocchi, m) {
    if (s.fine) return;
    s.t += dt;
    leggi(s, tocchi, m);
    if (s.premuto) tira(s);

    const giro = spinta(s.sguardo ?? s.premuto)[0];
    s.a = scarto(s.a + giro * Math.abs(giro) * GIRO * dt);
    const [lato, avanti] = spinta(s.levetta);
    if (lato || avanti) {
      const dritto = avanti * (avanti < 0 ? 0.7 : 1);
      const fianco = lato * 0.75;
      // in diagonale non si va più veloci
      const v = (PASSO_CAMMINO * dt) / Math.max(1, Math.hypot(dritto, fianco));
      const vx = (Math.cos(s.a) * dritto - Math.sin(s.a) * fianco) * v;
      const vy = (Math.sin(s.a) * dritto + Math.cos(s.a) * fianco) * v;
      sposta(s, vx, vy, 0.24);
      s.passo += Math.hypot(vx, vy);
    }

    const casella = Math.floor(s.y) * LATO + Math.floor(s.x);
    if (casella !== s.casellaDist) {
      s.casellaDist = casella;
      s.dist = distanze(s.x, s.y);
    }

    if (s.palle <= 0) {
      s.ricarica += dt;
      if (s.ricarica >= RICARICA_VUOTO) {
        s.ricarica = 0;
        s.palle = 1;
      }
    }

    if (s.t >= s.prossimo) {
      nasce(s);
      s.prossimo = s.t + mescola(OGNI[0], OGNI[1], s.t / DURATA) * (0.8 + s.caso() * 0.4);
    }
    for (const n of s.nemici) {
      if (n.morto >= 0) continue;
      muovi(s, n, dt);
      if (s.t >= n.fermo && Math.hypot(s.x - n.x, s.y - n.y) < 0.62 && s.t - s.ferito >= INVULNERABILE) {
        n.fermo = s.t + DOPO_MORSO;
        ferisci(s);
      }
    }
    for (const p of s.volo) if (p.viva) voliamo(s, p, dt);
    s.volo = s.volo.filter((p) => p.viva);
    s.nemici = s.nemici.filter((n) => n.morto < 0 || s.t - n.morto < 0.4);

    for (const c of s.cose) {
      if (c.presa) {
        if (s.t >= c.torna) c.presa = false;
        continue;
      }
      if (Math.hypot(s.x - c.x, s.y - c.y) > 0.5) continue;
      if (c.tipo === "cioccolata" ? s.cuori >= CUORI : s.palle >= PALLE_MAX) continue;
      if (c.tipo === "cioccolata") s.cuori++;
      else s.palle = Math.min(PALLE_MAX, s.palle + PALLE_MUCCHIO);
      c.presa = true;
      c.torna = s.t + 14;
      s.eventi.push({ tipo: c.tipo, testo: c.tipo === "cioccolata" ? "+1 ♥" : `+${PALLE_MUCCHIO} palle` });
    }

    if (s.cuori <= 0 || s.t >= DURATA) s.fine = true;
  },

  finito: (s) => s.fine,
  hud: (s) => ({ punteggio: s.punti, tempo: Math.max(0, DURATA - s.t), molt: molt(s.combo) }),
  eventi: (s) => s.eventi,
  stats: (s) => ({ ...s.conti }),

  disegna(ctx, s, m, riduci) {
    disegnaMondo(ctx, s, m, riduci);
  },

  effetto(e, fx) {
    // i testi volanti stanno al centro in alto, dove c'è il mirino
    const x = typeof window === "undefined" ? 180 : Math.min(window.innerWidth, 448) / 2;
    if (e.tipo === "lancio") fx.suono("lancio");
    else if (e.tipo === "toc") fx.suono("splat");
    else if (e.tipo === "preso") {
      fx.scoppio(x, 290, ["#fbf6ea", "#f6c94a", "#e5481e"], 22, { velocita: 240 });
      fx.testo(x, 220, e.testo!, "#f6c94a", 26);
      fx.suono("splat");
      fx.suono("colpo", e.livello ?? 0);
    } else if (e.tipo === "ahi") {
      fx.trema(14);
      fx.suono("offeso");
    } else {
      fx.testo(x, 250, e.testo!, "#f3e8cf", 24);
      fx.suono("regalo", 1);
    }
  },
};

// ================= disegno (solo nel browser) =================
type Tela = HTMLCanvasElement;
const LT = 64; // lato delle texture dei muri

function tela(w: number, h: number, disegna: (c: CanvasRenderingContext2D) => void): Tela {
  const t = document.createElement("canvas");
  t.width = w;
  t.height = h;
  disegna(t.getContext("2d")!);
  return t;
}

const tondo = (c: CanvasRenderingContext2D, x: number, y: number, r: number, colore: string) => {
  c.fillStyle = colore;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
};

function creaMuri(): Tela[] {
  const croce = (c: CanvasRenderingContext2D, x: number, y: number, colore: string) => {
    c.fillStyle = colore;
    c.fillRect(x, y, 3, 3);
  };
  // la ghirlanda di lucine in cima a ogni muro
  const lucine = (c: CanvasRenderingContext2D) => {
    c.strokeStyle = "#1c241d";
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(0, 4);
    c.quadraticCurveTo(16, 14, 32, 4);
    c.quadraticCurveTo(48, 14, 64, 4);
    c.stroke();
    ["#f6c94a", "#e5481e", "#8fd0e8", "#f6c94a"].forEach((col, i) => tondo(c, 8 + i * 16, 11, 3, col));
  };
  const maglia = (sfondo: string, filo: string, accento: string) =>
    tela(LT, LT, (c) => {
      c.fillStyle = sfondo;
      c.fillRect(0, 0, LT, LT);
      // stella nordica a punto croce, due volte
      for (const ox of [16, 48]) {
        for (let i = -4; i <= 4; i++) {
          croce(c, ox + i * 3 - 1, 32, filo);
          croce(c, ox - 1, 32 + i * 3, filo);
          if (Math.abs(i) <= 2) {
            croce(c, ox + i * 3 - 1, 32 + i * 3, filo);
            croce(c, ox + i * 3 - 1, 32 - i * 3, filo);
          }
        }
      }
      for (let x = 2; x < LT; x += 8) {
        croce(c, x, 50, accento);
        croce(c, x + 4, 54, accento);
        croce(c, x, 58, accento);
      }
      lucine(c);
    });
  const carta = tela(LT, LT, (c) => {
    c.fillStyle = "#e5481e";
    c.fillRect(0, 0, LT, LT);
    c.fillStyle = "#f3e8cf";
    for (let x = 6; x < LT; x += 16) c.fillRect(x, 0, 4, LT);
    c.fillStyle = "#e9a81c";
    c.fillRect(0, 34, LT, 7);
    c.fillRect(28, 0, 8, LT);
    lucine(c);
  });
  const legno = tela(LT, LT, (c) => {
    c.fillStyle = "#8a5d3b";
    c.fillRect(0, 0, LT, LT);
    c.fillStyle = "#6b4a2f";
    for (let x = 0; x < LT; x += 16) c.fillRect(x, 0, 2, LT);
    for (let i = 0; i < 4; i++) tondo(c, i * 16 + 9, 22 + ((i * 17) % 30), 2, "#5a3520");
    c.fillStyle = "#fbf6ea";
    c.fillRect(0, 58, LT, 6);
    for (let x = 4; x < LT; x += 12) tondo(c, x, 59, 5, "#fbf6ea");
    lucine(c);
  });
  const porta = tela(LT, LT, (c) => {
    c.fillStyle = "#2c4a32";
    c.fillRect(0, 0, LT, LT);
    tondo(c, 32, 34, 18, "#3f7a4a");
    tondo(c, 32, 34, 10, "#2c4a32");
    for (let i = 0; i < 8; i++) tondo(c, 32 + Math.cos(i * 0.785) * 14, 34 + Math.sin(i * 0.785) * 14, 2.5, i % 2 ? "#e5481e" : "#f6c94a");
    c.fillStyle = "#e5481e";
    c.fillRect(26, 49, 12, 6);
    lucine(c);
  });
  return [maglia("#355a3c", "#f3e8cf", "#e5481e"), carta, legno, porta];
}

// i personaggi: disegnati una volta in un quadrato 96×128 (piedi in basso), in posa "a" e "b"
type Figura = "zenzero" | "pacco" | "pupazzo" | "cioccolata" | "neve" | "carbone" | "palla";

function creaFigura(tipo: Figura, posa: number): Tela {
  return tela(96, 128, (c) => {
    c.lineCap = "round";
    const occhiCattivi = (y: number, dx: number) => {
      for (const l of [-1, 1]) {
        tondo(c, 48 + l * dx, y, 4.5, "#1c241d");
        c.strokeStyle = "#1c241d";
        c.lineWidth = 3.5;
        c.beginPath();
        c.moveTo(48 + l * (dx + 7), y - 11);
        c.lineTo(48 + l * (dx - 5), y - 5);
        c.stroke();
      }
    };
    if (tipo === "zenzero") {
      c.strokeStyle = "#b06a2c";
      c.lineWidth = 17;
      c.beginPath();
      c.moveTo(48, 62);
      c.lineTo(posa ? 26 : 34, 116);
      c.moveTo(48, 62);
      c.lineTo(posa ? 62 : 70, 116);
      c.moveTo(48, 66);
      c.lineTo(16, posa ? 52 : 78);
      c.moveTo(48, 66);
      c.lineTo(80, posa ? 78 : 52);
      c.stroke();
      tondo(c, 48, 76, 20, "#b06a2c");
      tondo(c, 48, 38, 24, "#c47c38");
      occhiCattivi(36, 10);
      c.strokeStyle = "#fbf6ea";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(34, 52);
      c.lineTo(41, 46);
      c.lineTo(48, 52);
      c.lineTo(55, 46);
      c.lineTo(62, 52);
      c.stroke();
      tondo(c, 48, 70, 4, "#e5481e");
      tondo(c, 48, 84, 4, "#3f7a4a");
    } else if (tipo === "pacco") {
      const apre = posa ? 16 : 6;
      c.fillStyle = "#7a1f10";
      c.fillRect(14, 84 - apre, 68, apre + 4);
      c.fillStyle = "#e5481e";
      c.fillRect(14, 86, 68, 40);
      c.fillRect(10, 62 - apre, 76, 22);
      c.fillStyle = "#e9a81c";
      c.fillRect(42, 86, 12, 40);
      c.fillRect(42, 62 - apre, 12, 22);
      c.fillStyle = "#fbf6ea";
      for (let x = 16; x < 80; x += 11) {
        c.beginPath();
        c.moveTo(x, 84 - apre);
        c.lineTo(x + 5.5, 94 - apre);
        c.lineTo(x + 11, 84 - apre);
        c.moveTo(x, 87);
        c.lineTo(x + 5.5, 78);
        c.lineTo(x + 11, 87);
        c.fill();
      }
      tondo(c, 32, 70 - apre, 8, "#fbf6ea");
      tondo(c, 64, 70 - apre, 8, "#fbf6ea");
      occhiCattivi(72 - apre, 16);
    } else if (tipo === "pupazzo") {
      tondo(c, 48, 100, 28, "#e8e2d2");
      tondo(c, 45, 97, 26, "#fbf6ea");
      tondo(c, 48, 62, 21, "#fbf6ea");
      tondo(c, 48, 34, 19, "#fbf6ea");
      c.strokeStyle = "#5a3520";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(28, 62);
      c.lineTo(6, posa ? 36 : 52);
      c.moveTo(68, 62);
      c.lineTo(90, posa ? 52 : 36);
      c.stroke();
      tondo(c, posa ? 90 : 6, 34, 8, "#1c241d");
      occhiCattivi(33, 8);
      c.fillStyle = "#e9771c";
      c.beginPath();
      c.moveTo(45, 38);
      c.lineTo(68, 43);
      c.lineTo(46, 46);
      c.fill();
      c.fillStyle = "#2c4a32";
      c.fillRect(32, 4, 32, 16);
      c.fillRect(24, 17, 48, 6);
      c.fillStyle = "#e5481e";
      c.fillRect(30, 47, 36, 9);
      c.fillRect(58, 50, 10, 24);
      tondo(c, 48, 72, 3, "#1c241d");
      tondo(c, 48, 90, 3.5, "#1c241d");
    } else if (tipo === "cioccolata") {
      c.strokeStyle = "#e5481e";
      c.lineWidth = 8;
      c.beginPath();
      c.arc(68, 104, 13, -1.4, 1.4);
      c.stroke();
      c.fillStyle = "#e5481e";
      c.beginPath();
      c.roundRect(24, 84, 46, 42, 8);
      c.fill();
      tondo(c, 36, 84, 10, "#fbf6ea");
      tondo(c, 50, 80, 12, "#fbf6ea");
      tondo(c, 61, 85, 9, "#fbf6ea");
      tondo(c, 47, 106, 8, "#f3e8cf");
    } else if (tipo === "neve") {
      for (const [x, y] of [[30, 112], [52, 114], [72, 112], [41, 96], [62, 97], [51, 80]]) {
        tondo(c, x, y, 13, "#d9d2c0");
        tondo(c, x - 2, y - 2, 11, "#fbf6ea");
      }
    } else if (tipo === "carbone") {
      tondo(c, 48, 64, 30, "#1c241d");
      tondo(c, 38, 54, 9, "#4a524b");
      tondo(c, 56, 72, 5, "#e5481e");
    } else {
      tondo(c, 48, 64, 30, "#d9d2c0");
      tondo(c, 43, 58, 24, "#fbf6ea");
    }
  });
}

let muri: Tela[] | null = null;
const figure = new Map<string, Tela>();
const figura = (tipo: Figura, posa = 0) => {
  const k = `${tipo}${posa}`;
  let f = figure.get(k);
  if (!f) figure.set(k, (f = creaFigura(tipo, posa)));
  return f;
};
let profondita = new Float32Array(0); // distanza del muro per ogni colonna

function disegnaMondo(ctx: CanvasRenderingContext2D, s: StatoPandoom, m: Mondo, riduci: boolean) {
  muri ??= creaMuri();
  const H = m.h - altezzaBarra(m); // altezza della visuale
  const orizzonte = H * 0.5 + (riduci ? 0 : Math.sin(s.passo * 7) * 4);
  const piano = 0.56; // apertura della visuale (~58°, lo schermo è stretto)
  const fuoco = m.w / 2 / piano;
  const dx = Math.cos(s.a);
  const dy = Math.sin(s.a);

  // cielo di notte con le stelle e pavimento di neve
  let g = ctx.createLinearGradient(0, 0, 0, orizzonte);
  g.addColorStop(0, "#0f1c2e");
  g.addColorStop(1, "#1e3826");
  ctx.fillStyle = g;
  ctx.fillRect(-20, -20, m.w + 40, orizzonte + 20);
  for (let i = 0; i < 40; i++) {
    const x = ((i * 137.5 - s.a * fuoco * 1.2) % (m.w + 40) + m.w + 40) % (m.w + 40) - 20;
    tondo(ctx, x, (i * 71) % Math.max(1, orizzonte * 0.8), 1 + (i % 3) * 0.5, "rgba(251,246,234,.6)");
  }
  g = ctx.createLinearGradient(0, orizzonte, 0, H);
  g.addColorStop(0, "#35493c");
  g.addColorStop(1, "#cfc9b4");
  ctx.fillStyle = g;
  ctx.fillRect(-20, orizzonte, m.w + 40, H - orizzonte);

  // muri: un raggio per colonna (DDA)
  const largo = 2; // px per colonna
  const colonne = Math.ceil(m.w / largo);
  if (profondita.length !== colonne) profondita = new Float32Array(colonne);
  for (let i = 0; i < colonne; i++) {
    const cam = ((i + 0.5) * largo * 2) / m.w - 1;
    const rx = dx - dy * piano * cam;
    const ry = dy + dx * piano * cam;
    let cx = Math.floor(s.x);
    let cy = Math.floor(s.y);
    const passoX = rx < 0 ? -1 : 1;
    const passoY = ry < 0 ? -1 : 1;
    const dX = Math.abs(1 / rx);
    const dY = Math.abs(1 / ry);
    let latoX = (rx < 0 ? s.x - cx : cx + 1 - s.x) * dX;
    let latoY = (ry < 0 ? s.y - cy : cy + 1 - s.y) * dY;
    let diY = false;
    let tipo = 0;
    while (!tipo) {
      if (latoX < latoY) {
        latoX += dX;
        cx += passoX;
        diY = false;
      } else {
        latoY += dY;
        cy += passoY;
        diY = true;
      }
      tipo = muro(cx, cy);
    }
    const d = Math.max(0.05, diY ? latoY - dY : latoX - dX);
    profondita[i] = d;
    const h = fuoco / d;
    let u = diY ? s.x + d * rx : s.y + d * ry;
    u -= Math.floor(u);
    const x = i * largo;
    ctx.drawImage(muri[tipo - 1], Math.floor(u * (LT - 1)), 0, 1, LT, x, orizzonte - h / 2, largo + 0.5, h);
    const buio = Math.min(0.75, d * 0.075 + (diY ? 0.14 : 0));
    ctx.fillStyle = `rgba(12,24,20,${buio.toFixed(2)})`;
    ctx.fillRect(x, orizzonte - h / 2 - 0.5, largo + 0.5, h + 1);
  }

  // figure: dalla più lontana alla più vicina, nascoste dietro i muri colonna per colonna
  type Cosa3D = { x: number; y: number; img: Tela; alto: number; su: number; alfa: number; lampo: boolean };
  const cose: Cosa3D[] = [];
  for (const n of s.nemici) {
    const morto = n.morto >= 0 ? limita((s.t - n.morto) / 0.4, 0, 1) : 0;
    const posa = Math.floor((s.t * 4 + n.fase) % 2);
    cose.push({ x: n.x, y: n.y, img: figura(n.tipo, posa), alto: NEMICI[n.tipo].alto * (1 - morto * 0.7), su: n.tipo === "pacco" && !riduci ? Math.abs(Math.sin(s.t * 6 + n.fase)) * 0.12 : 0, alfa: 1 - morto, lampo: s.t - n.colpito < 0.1 });
  }
  for (const c of s.cose) if (!c.presa) cose.push({ x: c.x, y: c.y, img: figura(c.tipo), alto: 0.55, su: 0, alfa: 1, lampo: false });
  for (const p of s.volo) cose.push({ x: p.x, y: p.y, img: figura(p.carbone ? "carbone" : "palla"), alto: 0.4, su: 0.2, alfa: 1, lampo: false });
  const lontano = (c: Cosa3D) => (c.x - s.x) * dx + (c.y - s.y) * dy;
  cose.sort((a, b) => lontano(b) - lontano(a));
  for (const c of cose) {
    const avanti = lontano(c);
    if (avanti < 0.2) continue;
    const lato = -(c.x - s.x) * dy + (c.y - s.y) * dx;
    const h = (fuoco / avanti) * c.alto;
    const w = h * 0.75;
    const sx = m.w / 2 + (lato / avanti) * fuoco - w / 2;
    const base = orizzonte + fuoco / avanti / 2 - (fuoco / avanti) * c.su;
    ctx.globalAlpha = c.lampo ? 0.45 : c.alfa;
    const da = Math.max(0, Math.floor(sx / largo));
    const a = Math.min(colonne - 1, Math.floor((sx + w) / largo));
    for (let i = da; i <= a; i++) {
      if (profondita[i] < avanti) continue;
      const x = i * largo;
      const u = ((x + largo / 2 - sx) / w) * c.img.width;
      if (u < 0 || u >= c.img.width) continue;
      ctx.drawImage(c.img, u, 0, 1, c.img.height, x, base - h, largo + 0.5, h);
    }
    ctx.globalAlpha = 1;
  }

  // neve che cade
  if (!riduci) {
    for (let i = 0; i < 26; i++) {
      const x = (i * 157 + Math.sin(s.t + i) * 12 + m.w) % m.w;
      const y = (i * 97 + s.t * (30 + (i % 5) * 8)) % H;
      tondo(ctx, x, y, 1 + (i % 3) * 0.6, "rgba(251,246,234,.5)");
    }
  }

  // mirino
  ctx.strokeStyle = "rgba(251,246,234,.8)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    ctx.moveTo(m.w / 2 + ax * 5, H / 2 + ay * 5);
    ctx.lineTo(m.w / 2 + ax * 11, H / 2 + ay * 11);
  }
  ctx.stroke();

  disegnaGuanto(ctx, s, m, H, riduci);
  disegnaMappa(ctx, s, m);
  disegnaComandi(ctx, s, m);
  disegnaBarra(ctx, s, m, H);

  // bordo rosso quando si viene feriti
  const male = 1 - (s.t - s.ferito) / 0.5;
  if (male > 0) {
    ctx.strokeStyle = `rgba(229,72,30,${(male * 0.8).toFixed(2)})`;
    ctx.lineWidth = 26;
    ctx.strokeRect(0, 0, m.w, H);
  }
}

// il guanto di lana con la palla pronta (in basso al centro), che scatta in avanti al tiro
function disegnaGuanto(ctx: CanvasRenderingContext2D, s: StatoPandoom, m: Mondo, H: number, riduci: boolean) {
  const k = limita((s.t - s.ultimoTiro) / CADENZA, 0, 1);
  const x = m.w / 2 + (riduci ? 0 : Math.sin(s.passo * 3.5) * 8);
  const y = H - 24 + (1 - k) * 34;
  ctx.fillStyle = "#fbf6ea";
  ctx.beginPath();
  ctx.roundRect(x - 26, y + 26, 52, 18, 8);
  ctx.fill();
  ctx.fillStyle = "#e5481e";
  ctx.beginPath();
  ctx.roundRect(x - 30, y - 12, 60, 44, 22);
  ctx.ellipse(x - 32, y + 4, 11, 17, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fbf6ea";
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x - 22, y + 12);
  ctx.lineTo(x + 22, y + 12);
  ctx.stroke();
  ctx.setLineDash([]);
  if (s.palle > 0 && k > 0.5) {
    tondo(ctx, x, y - 20, 22, "#d9d2c0");
    tondo(ctx, x - 3, y - 23, 18, "#fbf6ea");
  }
}

function disegnaMappa(ctx: CanvasRenderingContext2D, s: StatoPandoom, m: Mondo) {
  const c = 5;
  const x0 = 16;
  const y0 = m.sopra + 4;
  ctx.fillStyle = "rgba(12,24,20,.6)";
  ctx.beginPath();
  ctx.roundRect(x0 - 4, y0 - 4, LATO * c + 8, LATO * c + 8, 8);
  ctx.fill();
  ctx.fillStyle = "rgba(243,232,207,.45)";
  for (let y = 0; y < LATO; y++) for (let x = 0; x < LATO; x++) if (muro(x, y)) ctx.fillRect(x0 + x * c, y0 + y * c, c, c);
  for (const n of s.nemici) if (n.morto < 0) tondo(ctx, x0 + n.x * c, y0 + n.y * c, 2.5, "#e5481e");
  for (const o of s.cose) if (!o.presa) tondo(ctx, x0 + o.x * c, y0 + o.y * c, 2, o.tipo === "neve" ? "#8fd0e8" : "#e9a81c");
  ctx.save();
  ctx.translate(x0 + s.x * c, y0 + s.y * c);
  ctx.rotate(s.a);
  ctx.fillStyle = "#f6c94a";
  ctx.beginPath();
  ctx.moveTo(5, 0);
  ctx.lineTo(-4, -3.5);
  ctx.lineTo(-4, 3.5);
  ctx.fill();
  ctx.restore();
}

// una levetta: cerchio fermo al suo posto (o dove si è appoggiato il dito) e pomello che segue
function disegnaLevetta(ctx: CanvasRenderingContext2D, l: Levetta, riposo: { x: number; y: number }, soloLati: boolean) {
  const x0 = l ? l.x0 : riposo.x;
  const y0 = l ? l.y0 : riposo.y;
  const [lato, avanti] = spinta(l);
  ctx.fillStyle = "rgba(12,24,20,.35)";
  ctx.strokeStyle = "rgba(251,246,234,.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x0, y0, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // le frecce dicono cosa fa: quattro = ti muovi, due = giri
  ctx.fillStyle = "rgba(251,246,234,.85)";
  const frecce = soloLati ? [0, Math.PI] : [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  for (const a of frecce) {
    ctx.beginPath();
    for (const [r, da] of [[43, 0], [34, 0.17], [34, -0.17]] as const) ctx.lineTo(x0 + Math.cos(a + da) * r, y0 + Math.sin(a + da) * r);
    ctx.fill();
  }
  tondo(ctx, x0 + lato * 28, y0 - (soloLati ? 0 : avanti * 28), 20, "rgba(251,246,234,.9)");
}

function disegnaComandi(ctx: CanvasRenderingContext2D, s: StatoPandoom, m: Mondo) {
  const b = tastoTira(m);
  disegnaLevetta(ctx, s.levetta, { x: 70, y: levettaSguardo(m).y }, false);
  disegnaLevetta(ctx, s.sguardo, levettaSguardo(m), true);
  // il tasto "Tira", in rilievo
  const giu = s.premuto || s.t - s.ultimoTiro < 0.12 ? 3 : 0;
  tondo(ctx, b.x, b.y + 4, b.r, "#8f2a10");
  tondo(ctx, b.x, b.y + giu, b.r, "#e5481e");
  ctx.fillStyle = "#f3e8cf";
  ctx.font = "700 20px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Tira", b.x, b.y + giu + 1);
}

// la barra in basso, come nei vecchi sparatutto: cuori · faccia · palle
function disegnaBarra(ctx: CanvasRenderingContext2D, s: StatoPandoom, m: Mondo, H: number) {
  ctx.fillStyle = "#f1e4c8";
  ctx.fillRect(-20, H, m.w + 40, m.h - H + 20);
  ctx.strokeStyle = "rgba(44,74,50,.5)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(8, H + 7, m.w - 16, 70);
  ctx.setLineDash([]);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#2c4a32";
  ctx.font = "14px system-ui, sans-serif";
  ctx.fillText("Cuori", m.w * 0.2, H + 24);
  ctx.fillText("Palle di neve", m.w * 0.8, H + 24);
  ctx.fillStyle = "#e5481e";
  ctx.font = "22px system-ui, sans-serif";
  ctx.fillText("♥".repeat(Math.max(0, s.cuori)) + "♡".repeat(CUORI - Math.max(0, s.cuori)), m.w * 0.2, H + 52);
  ctx.fillStyle = "#2c4a32";
  ctx.font = "700 30px Georgia, serif";
  ctx.fillText(String(s.palle), m.w * 0.8, H + 52);

  // la faccia del tuo elfo: cambia quando ti colpiscono o quando ne prendi uno
  const x = m.w / 2;
  const y = H + 46;
  const male = s.t - s.ferito < 0.7;
  const felice = !male && s.t - s.gioia < 0.7;
  const sguardo = male || felice ? 0 : [-2.5, 0, 2.5, 0][Math.floor(s.t / 0.9) % 4];
  tondo(ctx, x, y, 34, "#2c4a32");
  for (const l of [-1, 1]) {
    ctx.fillStyle = "#f3bf9b";
    ctx.beginPath();
    ctx.moveTo(x + l * 18, y - 4);
    ctx.lineTo(x + l * 32, y - 10);
    ctx.lineTo(x + l * 19, y + 10);
    ctx.fill();
  }
  tondo(ctx, x, y + 4, 21, male ? "#f08a74" : "#f3bf9b");
  ctx.fillStyle = "#e5481e";
  ctx.beginPath();
  ctx.moveTo(x - 22, y - 8);
  ctx.quadraticCurveTo(x - 4, y - 42, x + 24, y - 28);
  ctx.quadraticCurveTo(x + 14, y - 20, x + 22, y - 8);
  ctx.fill();
  ctx.fillStyle = "#fbf6ea";
  ctx.beginPath();
  ctx.roundRect(x - 23, y - 13, 46, 8, 4);
  ctx.fill();
  tondo(ctx, x + 24, y - 28, 5, "#fbf6ea");
  ctx.strokeStyle = "#1c241d";
  ctx.lineWidth = 2;
  for (const l of [-1, 1]) {
    const ox = x + l * 8;
    if (male) {
      ctx.beginPath();
      ctx.moveTo(ox - 3, y - 1);
      ctx.lineTo(ox + 3, y + 5);
      ctx.moveTo(ox + 3, y - 1);
      ctx.lineTo(ox - 3, y + 5);
      ctx.stroke();
    } else tondo(ctx, ox + sguardo, y + 2, 2.6, "#1c241d");
  }
  ctx.beginPath();
  if (male) ctx.arc(x, y + 17, 5, 1.15 * Math.PI, 1.85 * Math.PI);
  else ctx.arc(x, y + 10, felice ? 9 : 6, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}
