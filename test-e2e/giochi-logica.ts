// Test della logica dei giochi con dei bot, senza browser:
//   node --experimental-strip-types test-e2e/giochi-logica.ts
// Migliaia di partite con semi diversi: niente NaN, la partita finisce sempre,
// stesso seme = stessa partita, punteggi dentro i limiti del server (REGOLE_SERVER).
import { PASSO, casuale, type Mondo, type Tocco } from "../lib/giochi/base.ts";
import { L as L_BARATTOLO, RAGGI as RAGGI_BARATTOLO, barattolo, geometria as geoBarattolo, xValida, type StatoBarattolo } from "../lib/giochi/barattolo.ts";
import { buono as buonoTombola, geometria as geoTombola, type StatoTombola } from "../lib/giochi/tombola.ts";
import { appannato, geometria as geoVetro, type StatoVetro } from "../lib/giochi/vetro.ts";
import { COLONNE as COL_T, DX as DX_T, DY as DY_T, RIGHE as RIG_T, type Dir, type StatoTrenino } from "../lib/giochi/trenino.ts";
import { geometria as geoLuci, type StatoLuci } from "../lib/giochi/luci.ts";
import { geometria as geoPacchi, latoGiusto, type StatoPacchi } from "../lib/giochi/pacchi.ts";
import { geometria as geoParole, type StatoParole } from "../lib/giochi/parole.ts";
import { geometria as geoGomitolo, strada as stradaGomitolo, type StatoGomitolo } from "../lib/giochi/gomitolo.ts";
import { geometria as geoFranco, type StatoFrancobollo } from "../lib/giochi/francobollo.ts";
import { geometria as geoConto, type StatoConto } from "../lib/giochi/conto.ts";
import { H as H_G, W as W_G, geometria as geoGhiaccio, type StatoGhiaccio } from "../lib/giochi/ghiaccio.ts";
import { GRAVITA as GRAV_V, geometria as geoVassoio, altezzaMedia, type StatoVassoio } from "../lib/giochi/vassoio.ts";
import { geometria as geoTazze, type StatoTazze } from "../lib/giochi/tazze.ts";
import { geometria as geoDolcetti, mosseUtili, type StatoDolcetti } from "../lib/giochi/dolcetti.ts";
import { geometria as geoBiscotti, type StatoBiscotti } from "../lib/giochi/biscotti.ts";
import { geometria as geoCalzini, type StatoCalzini } from "../lib/giochi/calzini.ts";
import { geometria, type StatoCampanelli } from "../lib/giochi/campanelli.ts";
import { geometria as geoIntruso, type StatoIntruso } from "../lib/giochi/intruso.ts";
import { VOLO as VOLO_STELLA, geometria as geoPuntale, type StatoPuntale } from "../lib/giochi/puntale.ts";
import { GIOCHI, GIOCHI_NUOVI, REGOLE_SERVER, infoGioco } from "../lib/giochi/elenco.ts";
import { levettaSguardo, tastoTira, visibile, type StatoPandoom } from "../lib/giochi/pandoom.ts";
import type { StatoPalline } from "../lib/giochi/palline.ts";
import { raggio, type Dolce, type StatoPanettone } from "../lib/giochi/panettone.ts";
import { velocita as velocitaRegali, type StatoRegali } from "../lib/giochi/regali.ts";
import { GRAVITA, SALTO, type Ostacolo, type StatoRenna } from "../lib/giochi/renna.ts";
import { corridoio, type StatoSlitta } from "../lib/giochi/slitta.ts";

const MONDI: Mondo[] = [
  { w: 390, h: 844, sopra: 88 + 47, sotto: 16 + 34 }, // iPhone
  { w: 360, h: 640, sopra: 88, sotto: 16 }, // Android piccolo
  { w: 448, h: 900, sopra: 88, sotto: 16 }, // computer
];
const PARTITE = 1500;
let errori = 0;
const errore = (msg: string) => {
  errori++;
  if (errori < 20) console.log("  ✗", msg);
};

// Bot: bravura 1 = fortissimo (più di una persona vera), 0.4 = medio
type Bot = (s: never, m: Mondo, caso: () => number, bravura: number) => Tocco[];
const tocco = (x: number, y: number): Tocco => ({ tipo: "giu", id: 1, x, y });


const botPalline: Bot = (s: StatoPalline, m, caso, bravura) => {
  const out: Tocco[] = [];
  for (const p of s.palline) {
    if (!p.viva || p.y < m.sopra) continue;
    const giusta = (p.tipo === "oro" && p.spegne < 0) || p.tipo === "cometa"; // il bot "sa" quali sono travestite
    // il bot medio a volte tocca il carbone per sbaglio o si perde una dorata
    if (giusta && caso() < bravura * 0.12) out.push(tocco(p.x + (caso() - 0.5) * 16, p.y + (caso() - 0.5) * 16));
    if (!giusta && caso() < (1 - bravura) * 0.004) out.push(tocco(p.x, p.y));
  }
  return out;
};

const ritardi = new WeakMap<object, number>();
const botCampanelli: Bot = (s: StatoCampanelli, m, caso, bravura) => {
  if (s.fase !== "turno") return [];
  const attesa = ritardi.get(s) ?? 0.2 + caso() * 0.5;
  if (s.t - s.ultimoTocco < attesa) {
    ritardi.set(s, attesa);
    return [];
  }
  ritardi.delete(s);
  // memoria: la probabilità di sbagliare cresce con la lunghezza (il bot bravo arriva lontano)
  const sbaglia = caso() < (bravura === 1 ? 0.004 : 0.02) * (s.seq.length / 4);
  const giusto = s.seq[s.pos];
  const i = sbaglia ? (giusto + 1) % 4 : giusto;
  const c = geometria(m).centri[s.slot[i]];
  return [tocco(c.x + (caso() - 0.5) * 40, c.y + (caso() - 0.5) * 40)];
};

// Gioco 3: il bot sceglie a ogni piano di quanto sbagliare e tocca quando il pacco è lì
// (il fortissimo sbaglia di 0-4 px e aspetta di vederlo arrivare: tanti perfetti; il medio di 0-24 px e a volte tocca a caso)
const mire = new WeakMap<object, { piano: number; mira: number; caso: boolean }>();
const botRegali: Bot = (s: StatoRegali, _m, caso, bravura) => {
  if (!s.pacco) return [];
  const piano = s.piani.length;
  const sotto = s.piani[piano - 1];
  let m = mire.get(s);
  if (!m || m.piano !== piano) {
    // errore = mira + tempismo del dito (una persona bravissima sbaglia di ~12 ms, una media di ~35 ms)
    const errore = (bravura === 1 ? caso() * 3 : caso() * 12) + velocitaRegali(piano) * caso() * (bravura === 1 ? 0.012 : 0.035);
    m = { piano, mira: sotto.x + (caso() < 0.5 ? -1 : 1) * errore, caso: bravura < 1 && caso() < 0.05 };
    mire.set(s, m);
  }
  if (m.caso) return s.t - s.pacco.nato > 0.3 ? [tocco(0, 0)] : [];
  if (s.t - s.pacco.nato < 0.25) return []; // tempo di reazione
  const passo = (velocitaRegali(piano) * 1.5) / 60; // quanto si sposta in un fotogramma (al massimo)
  return Math.abs(s.pacco.x - m.mira) <= passo / 2 ? [tocco(0, 0)] : [];
};

// Gioco 4: il bot guarda avanti e segue il centro del corridoio (il fortissimo esattamente;
// il medio con ritardo e un po' di tremolio). Se il fortissimo si schianta, il percorso era impossibile.
const botSlitta: Bot = (s: StatoSlitta, _m, caso, bravura) => {
  const avanti = bravura === 1 ? s.v * 0.07 : s.v * (0.02 + caso() * 0.05);
  const q = corridoio(s, s.dist + avanti);
  const meta = q.c + (bravura === 1 ? 0 : (caso() - 0.5) * q.hw * 2.2);
  if (!s.dito) return [{ tipo: "giu", id: 1, x: s.meta, y: 500 }];
  if (bravura < 1 && caso() < 0.6) return [];
  return [{ tipo: "muovi", id: 1, x: s.dito.x0 + (meta - s.dito.meta0) / 1.2, y: 500 }];
};

// Gioco 25 (Pandoom): il bot gira la visuale verso il nemico più vicino che vede (levetta destra) e tira quando
// lo ha nel mirino. Il medio reagisce dopo e gira più piano.
const vistoDa = new WeakMap<object, number>();
const botPandoom: Bot = (s: StatoPandoom, m, _caso, bravura) => {
  const dist = (n: { x: number; y: number }) => Math.hypot(n.x - s.x, n.y - s.y);
  const vivi = s.nemici.filter((n) => n.morto < 0);
  const n = vivi.filter((n) => visibile(s.x, s.y, n.x, n.y)).sort((a, b) => dist(a) - dist(b))[0] ?? vivi.find((n) => dist(n) < 3);
  const l = levettaSguardo(m);
  const out: Tocco[] = s.sguardo ? [] : [{ tipo: "giu", id: 2, x: l.x, y: l.y }];
  let giro = 0;
  if (!n) vistoDa.delete(s);
  else {
    const da = vistoDa.get(s) ?? s.t;
    vistoDa.set(s, da);
    if (s.t - da > (bravura === 1 ? 0.1 : 0.45)) {
      const a = Math.atan2(n.y - s.y, n.x - s.x) - s.a;
      const e = Math.atan2(Math.sin(a), Math.cos(a));
      giro = Math.max(-1, Math.min(1, e * 4)) * (bravura === 1 ? 1 : 0.6);
      const b = tastoTira(m);
      // un tocco sul tasto e subito via
      if (Math.abs(e) < 0.12 && s.t - s.ultimoTiro >= 0.35 && visibile(s.x, s.y, n.x, n.y)) out.push({ tipo: "giu", id: 3, x: b.x, y: b.y }, { tipo: "su", id: 3, x: b.x, y: b.y });
    }
  }
  out.push({ tipo: "muovi", id: 2, x: (s.sguardo?.x0 ?? l.x) + giro * 52, y: l.y });
  return out;
};

// Gioco 16: il bot fa una strisciata dritta attraverso un dolce (o due vicini), solo se il carbone non è
// sulla strada. Aspetta di aver visto il dolce (reazione); il medio è più lento e a volte non guarda il carbone.
const distTratto = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay;
  const l = dx * dx + dy * dy;
  const t = l ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};
const visti = new WeakMap<object, Map<number, number>>();
const botPanettone: Bot = (s: StatoPanettone, m, caso, bravura) => {
  if (s.dito) return [];
  const forte = bravura === 1;
  if (caso() > (forte ? 0.5 : 0.055)) return [];
  let v = visti.get(s);
  if (!v) visti.set(s, (v = new Map()));
  const fondo = m.h - m.sotto - 18;
  const pronti: Dolce[] = [];
  for (const d of s.dolci) {
    if (!d.vivo || d.nato > s.t || d.y > fondo) continue;
    if (!v.has(d.id)) v.set(d.id, s.t);
    if (s.t - v.get(d.id)! >= (forte ? 0.15 : 0.4) && d.tipo !== "carbone") pronti.push(d);
  }
  if (!pronti.length) return [];
  // prima quelli che stanno ricadendo più in basso
  pronti.sort((a, b) => b.y - a.y);
  const a = pronti[0];
  const b = forte ? pronti.find((d) => d !== a && Math.hypot(d.x - a.x, d.y - a.y) < 140) : undefined;
  let [x1, y1, x2, y2] = b ? [a.x, a.y, b.x, b.y] : [a.x - 45, a.y, a.x + 45, a.y];
  const lx = x2 - x1, ly = y2 - y1, l = Math.hypot(lx, ly) || 1;
  [x1, y1, x2, y2] = [x1 - (lx / l) * 30, y1 - (ly / l) * 30, x2 + (lx / l) * 30, y2 + (ly / l) * 30];
  const guarda = forte || caso() > 0.15;
  if (guarda && s.dolci.some((d) => d.vivo && d.tipo === "carbone" && d.nato <= s.t && distTratto(d.x, d.y, x1, y1, x2, y2) < raggio("carbone") + 20)) return [];
  return [
    { tipo: "giu", id: 1, x: x1, y: y1 },
    { tipo: "muovi", id: 1, x: (x1 + x2) / 2, y: (y1 + y2) / 2 },
    { tipo: "su", id: 1, x: x2, y: y2 },
  ];
};

// Gioco 17: il bot salta quando il centro dell'ostacolo è a metà del salto davanti a sé (il fortissimo
// con un errore da ±12 ms, il medio da ±45 ms e ogni tanto si distrae). Se il fortissimo cade presto,
// il percorso era impossibile.
const sbagli = new WeakMap<object, number>();
const botRenna: Bot = (s: StatoRenna, _m, caso, bravura) => {
  if (!s.aTerra || s.caduta >= 0) return [];
  // il prossimo ostacolo da saltare è quello che arriva prima (i mobili vanno incontro): gli uccelli non si saltano
  let o: Ostacolo | undefined;
  let tempo = 1e9;
  for (const x of s.ostacoli) {
    if (x.superato || x.x + x.w <= s.dist) continue;
    const t = (x.x + x.w / 2 - s.dist) / (s.v + x.vx);
    if (t < tempo) {
      tempo = t;
      o = x;
    }
  }
  if (!o || o.tipo === "uccello") return [];
  if (!sbagli.has(o)) sbagli.set(o, (caso() - 0.5) * 2 * (bravura === 1 ? 0.012 : 0.045) + (bravura < 1 && caso() < 0.02 ? 0.25 : 0));
  const volo = (2 * SALTO) / GRAVITA;
  // il pupazzo si salta più tardi: la cima del salto passa sopra di lui
  const anticipo = o.tipo === "pupazzo" ? volo / 2 + sbagli.get(o)! : volo / 2 + sbagli.get(o)!;
  void anticipo;
  return tempo <= volo / 2 + sbagli.get(o)! ? [tocco(0, 0)] : [];
};

// Gioco 18: il bot ricorda i calzini visti (il fortissimo tutti, il medio solo gli ultimi 8) e tocca con calma
// (una carta ogni 0,25 s il fortissimo, ogni 0,5 s il medio).
const memorie = new WeakMap<object, { visti: Map<number, number>; ultimo: number }>();
const botCalzini: Bot = (s: StatoCalzini, m, caso, bravura) => {
  let mem = memorie.get(s);
  if (!mem) memorie.set(s, (mem = { visti: new Map(), ultimo: 0 }));
  const forte = bravura === 1;
  // ciò che è scoperto adesso lo si vede
  s.carte.forEach((c, i) => {
    if (c.scoperta && !c.presa) mem!.visti.set(i, c.tipo);
    if (c.presa) mem!.visti.delete(i);
  });
  if (!forte) while (mem.visti.size > 8) mem.visti.delete(mem.visti.keys().next().value!);
  if (s.t - mem.ultimo < (forte ? 0.25 : 0.5) + caso() * 0.1) return [];
  mem.ultimo = s.t;
  const libere = s.carte.map((c, i) => i).filter((i) => !s.carte[i].presa && !s.carte[i].scoperta);
  let scelta: number | undefined;
  if (s.aperte.length === 1 && s.sbaglio < 0) {
    const tipo = s.carte[s.aperte[0]].tipo;
    scelta = libere.find((i) => mem!.visti.get(i) === tipo);
  } else {
    // una coppia già nota?
    const perTipo = new Map<number, number>();
    for (const i of libere) {
      const t = mem.visti.get(i);
      if (t === undefined) continue;
      if (perTipo.has(t)) {
        scelta = perTipo.get(t);
        break;
      }
      perTipo.set(t, i);
    }
  }
  scelta ??= libere.find((i) => !mem!.visti.has(i)) ?? libere[Math.floor(caso() * libere.length)];
  if (scelta === undefined) return [];
  const c = geoCalzini(s, m).centro(scelta);
  return [tocco(c.x, c.y)];
};

// Gioco 19: il bot "vede" l'intrusa dopo un tempo che cresce col numero di palline e cala con la differenza
// (il fortissimo è velocissimo); il medio a volte tocca quella sbagliata.
const attese = new WeakMap<object, { turno: number; quando: number; sbaglia: boolean }>();
const botIntruso: Bot = (s: StatoIntruso, m, caso, bravura) => {
  const forte = bravura === 1;
  let a = attese.get(s);
  if (!a || a.turno !== s.turno + s.conti.sbagli * 1000) {
    const n = s.cols * s.righe;
    const fatica = (n / 20) * (12 / Math.abs(s.diff));
    a = { turno: s.turno + s.conti.sbagli * 1000, quando: s.t + (forte ? 0.25 + 0.15 * fatica : 0.6 + 0.6 * fatica * (0.6 + caso())), sbaglia: !forte && caso() < 0.12 * (12 / Math.abs(s.diff)) };
    attese.set(s, a);
  }
  if (s.t < a.quando) return [];
  const g = geoIntruso(s, m);
  const i = a.sbaglia ? (s.intrusa + 1) % (s.cols * s.righe) : s.intrusa;
  const c = g.centro(i);
  return [tocco(c.x, c.y)];
};

// Gioco 20: il bot preme quando, lasciando dopo il tempo giusto per la carica, la cima sarà sopra di lui
// all'arrivo della stella. Errore sul tempo del lascia: ±10 ms il fortissimo, ±45 ms il medio.
const lanci = new WeakMap<object, { lancio: number; lascia: number }>();
const botPuntale: Bot = (s: StatoPuntale, m, caso, bravura) => {
  const g = geoPuntale(s, m);
  const forte = bravura === 1;
  if (s.fase === "pronto") {
    // carica giusta (in salita): d = c* × PERIODO / 2
    const cStar = (g.terra - g.yCima) / g.hMax;
    const d = (cStar * 1.6) / 2;
    const arrivo = (t: number) => g.xCima(t + d + VOLO_STELLA) - g.xLancio;
    if (Math.sign(arrivo(s.t)) !== Math.sign(arrivo(s.t + 1 / 60)) && caso() < (forte ? 1 : 0.5)) {
      lanci.set(s, { lancio: s.lancio, lascia: s.t + d + (caso() - 0.5) * 2 * (forte ? 0.01 : 0.045) });
      return [{ tipo: "giu", id: 1, x: 100, y: 400 }];
    }
    return [];
  }
  const l = lanci.get(s);
  if (s.fase === "carica" && l && s.t >= l.lascia) return [{ tipo: "su", id: 1, x: 100, y: 400 }];
  return [];
};

// Gioco 1: il bot prova mentalmente 9 punti dove lasciar cadere la pallina (simula 1,5 secondi di fisica su una copia)
// e sceglie quello che dà più punti e tiene le palline più in basso. Il medio sceglie tra i 3 migliori con errore di mira.
let mano_giu = false;
function provaLancio(s: StatoBarattolo, m: Mondo, x: number) {
  const c: StatoBarattolo = { ...s, caso: () => 0.5, palle: s.palle.map((p) => ({ ...p })), eventi: [], conti: { ...s.conti } };
  const punti0 = c.punti;
  barattolo.aggiorna(c, PASSO, [{ tipo: "giu", id: 9, x: geoBarattolo(m).x0 + x * geoBarattolo(m).scala, y: 200 }], m);
  barattolo.aggiorna(c, PASSO, [{ tipo: "su", id: 9, x: geoBarattolo(m).x0 + x * geoBarattolo(m).scala, y: 200 }], m);
  for (let i = 0; i < 90; i++) {
    barattolo.aggiorna(c, PASSO, [], m);
    c.eventi.length = 0;
  }
  const cima = Math.min(1000, ...c.palle.map((p) => p.y - RAGGI_BARATTOLO[p.liv]));
  return c.punti - punti0 + (cima - 500) * 0.6 - (c.fine ? 5000 : 0);
}
function botBarattolo(s: StatoBarattolo, m: Mondo, caso: () => number, bravura: number): Tocco[] {
  const g = geoBarattolo(m);
  const sx = (x: number) => g.x0 + x * g.scala;
  if (mano_giu) {
    mano_giu = false;
    return [{ tipo: "su", id: 1, x: sx(s.x), y: 200 }];
  }
  if (s.mano < 0 || s.t < s.pronta_da || s.tiene !== null) return [];
  const liv = s.mano;
  const valutati: { x: number; v: number }[] = [];
  for (let i = 0; i < 9; i++) {
    const x = xValida(liv, 60 + (i * (L_BARATTOLO - 120)) / 8);
    valutati.push({ x, v: provaLancio(s, m, x) });
  }
  valutati.sort((a, b) => b.v - a.v);
  const scelto = bravura === 1 ? valutati[0] : valutati[Math.floor(caso() * 3)];
  const x = xValida(liv, scelto.x + (caso() - 0.5) * (bravura === 1 ? 10 : 70));
  mano_giu = true;
  s.x = x;
  return [{ tipo: "giu", id: 1, x: sx(x), y: 200 }];
}

// Gioco 2: il bot tocca i numeri usciti che ha sulla cartella dopo un tempo di reazione (il medio è lento, ne perde
// qualcuno e ogni tanto tocca un numero non uscito)
function botTombola(s: StatoTombola, m: Mondo, caso: () => number, bravura: number): Tocco[] {
  const g = geoTombola(s, m);
  const reazione = bravura === 1 ? 0.3 : 1.1;
  if (bravura < 1 && caso() < 0.004) {
    const k = Math.floor(caso() * s.cartelle.length);
    const i = Math.floor(caso() * 15);
    const c = g.centro(k, i);
    return [{ tipo: "giu", id: 1, x: c.x, y: c.y }];
  }
  for (const e of s.estratti) {
    if (!buonoTombola(s, e) || s.t - e.t < reazione + caso() * 0.1) continue;
    for (let k = 0; k < s.cartelle.length; k++) {
      const i = s.cartelle[k].celle.findIndex((x) => x.n === e.n && !x.coperta && !x.persa);
      if (i < 0) continue;
      if (bravura < 1 && caso() < 0.002) continue; // a volte non lo vede
      const c = g.centro(k, i);
      return [{ tipo: "giu", id: 1, x: c.x, y: c.y }];
    }
  }
  return [];
}

// Gioco 3: il bot non sa dove sono gli oggetti (come una persona): strofina a righe (il fortissimo, in ordine) o a
// tratti a caso (il medio) e, appena l'oggetto richiesto si vede, lo tocca.
const memVetro = new WeakMap<StatoVetro, { giro: number; riga: number; pts: { x: number; y: number }[]; k: number; fase: number }>();
function botVetro(s: StatoVetro, m: Mondo, caso: () => number, bravura: number): Tocco[] {
  const g = geoVetro(m);
  let b = memVetro.get(s);
  if (!b || b.giro !== s.giro) {
    b = { giro: s.giro, riga: 0, pts: [], k: 0, fase: 0 };
    memVetro.set(s, b);
  }
  if (s.fase !== "gioco") return [];
  const bersaglio = s.oggetti[s.bersaglio];
  const p = g.pos(bersaglio);
  const visto = appannato(s, bersaglio.u, bersaglio.v) < 0.3;
  if (b.fase === 2) {
    b.fase = 3;
    return [{ tipo: "giu", id: 2, x: p.x, y: p.y }];
  }
  if (b.fase === 3) {
    b.fase = 0;
    b.pts = [];
    return [{ tipo: "su", id: 2, x: p.x, y: p.y }];
  }
  if (visto) {
    const eraGiu = b.pts.length > 0;
    b.pts = [];
    b.fase = 2;
    return eraGiu ? [{ tipo: "su", id: 1, x: p.x, y: p.y }] : [];
  }
  if (b.pts.length === 0) {
    const passo = g.raggio * 1.5;
    let y: number;
    let x0: number;
    let x1: number;
    if (bravura === 1) {
      y = g.y + g.raggio + (b.riga * passo) % (g.h - 2 * g.raggio);
      [x0, x1] = b.riga % 2 ? [g.x + g.w - 10, g.x + 10] : [g.x + 10, g.x + g.w - 10];
      b.riga++;
    } else {
      y = g.y + g.raggio + caso() * (g.h - 2 * g.raggio);
      x0 = g.x + caso() * g.w;
      x1 = g.x + caso() * g.w;
    }
    const n = Math.max(2, Math.ceil(Math.abs(x1 - x0) / (bravura === 1 ? 7 : 10))); // dita di una persona: ~400-600 px/s
    for (let i = 0; i <= n; i++) b.pts.push({ x: x0 + ((x1 - x0) * i) / n, y: y + Math.sin(i / 2) * 6 });
    b.k = 0;
    b.fase = 1;
    return [{ tipo: "giu", id: 1, ...b.pts[0] }];
  }
  b.k++;
  if (b.k >= b.pts.length) {
    const q = b.pts.at(-1)!;
    b.pts = [];
    return [{ tipo: "su", id: 1, ...q }];
  }
  return [{ tipo: "muovi", id: 1, ...b.pts[b.k] }];
}

// Gioco 4: il dito parte dal pallino e segue il contorno a una certa velocità. Il fortissimo sta sulla linea; il medio
// ondeggia e ogni tanto esce, e a volte è troppo lento per finire in tempo.
const memBiscotti = new WeakMap<StatoBiscotti, { i: number; x: number; y: number; giu: boolean; fase: number }>();
function botBiscotti(s: StatoBiscotti, m: Mondo, caso: () => number, bravura: number): Tocco[] {
  if (s.fase !== "gioco") return [];
  const g = geoBiscotti(m);
  let b = memBiscotti.get(s);
  if (!b || b.i !== s.i) {
    const p0 = g.pos(s.punti_linea[0]);
    b = { i: s.i, x: p0.x, y: p0.y, giu: false, fase: caso() * 6.28 };
    memBiscotti.set(s, b);
  }
  if (!b.giu) {
    b.giu = true;
    return [{ tipo: "giu", id: 1, x: b.x, y: b.y }];
  }
  const velocita = (bravura === 1 ? 520 : 260) / 60; // px a fotogramma
  // punta qualche punto più avanti di dove è arrivata la glassa
  const j = Math.min(360, Math.floor(s.p) + 5);
  const t = g.pos(s.punti_linea[j]);
  const ondeggia = bravura === 1 ? 0.1 : 0.9;
  b.fase += 0.07;
  const bersaglio = { x: t.x + Math.sin(b.fase * 3.1) * g.tol * ondeggia, y: t.y + Math.cos(b.fase * 2.3) * g.tol * ondeggia };
  const d = Math.hypot(bersaglio.x - b.x, bersaglio.y - b.y);
  const k = Math.min(1, velocita / (d || 1));
  b.x += (bersaglio.x - b.x) * k;
  b.y += (bersaglio.y - b.y) * k;
  return [{ tipo: "muovi", id: 1, x: b.x, y: b.y }];
}

// Gioco 5: il bot sceglie uno scambio che allinea qualcosa (il fortissimo il migliore, il medio uno a caso) e striscia.
// Tra uno scambio e l'altro "pensa" un po'.
const memDolcetti = new WeakMap<StatoDolcetti, { a: number; b: number; passo: number; pronto: number }>();
function botDolcetti(s: StatoDolcetti, m: Mondo, caso: () => number, bravura: number, scegli?: "caos"): Tocco[] {
  const g = geoDolcetti(m);
  let b = memDolcetti.get(s);
  if (!b) memDolcetti.set(s, (b = { a: 0, b: 0, passo: 0, pronto: 0.4 }));
  if (b.passo === 1) {
    b.passo = 0;
    const c = g.centro(b.b);
    return [{ tipo: "muovi", id: 1, x: c.x, y: c.y }];
  }
  if (s.fase !== "pronto" || s.t < b.pronto) return [];
  let a: number;
  let bb: number;
  if (scegli === "caos") {
    a = Math.floor(caso() * 42);
    const dir = [1, -1, 6, -6][Math.floor(caso() * 4)];
    bb = a + dir;
    if (bb < 0 || bb >= 42 || (Math.abs(dir) === 1 && Math.floor(a / 6) !== Math.floor(bb / 6))) return [];
    b.pronto = s.t + 0.2;
  } else {
    const mosse = mosseUtili(s.griglia);
    if (!mosse.length) return [];
    mosse.sort((x, y) => y.tessere - x.tessere);
    const mossa = bravura === 1 ? mosse[0] : mosse[Math.floor(caso() * mosse.length)];
    [a, bb] = [mossa.a, mossa.b];
    b.pronto = s.t + (bravura === 1 ? 0.45 : 0.8 + caso() * 0.8);
  }
  b.a = a;
  b.b = bb;
  b.passo = 1;
  const c = g.centro(a);
  return [{ tipo: "giu", id: 1, x: c.x, y: c.y }];
}

// Gioco 6: il bot "segue" la tazza giusta con una probabilità che cala con la difficoltà (più scambi, più veloci, più tazze);
// poi tocca dopo un tempo di reazione. Il caos tocca a caso.
const memTazze = new WeakMap<StatoTazze, { giro: number; scelta: number; quando: number }>();
function botTazze(s: StatoTazze, m: Mondo, caso: () => number, bravura: number, scegli?: "caos"): Tocco[] {
  if (s.fase !== "scegli") return [];
  let b = memTazze.get(s);
  if (!b || b.giro !== s.giro) {
    const bravo = Math.max(0.3, (bravura === 1 ? 0.97 : 0.8) - 0.045 * s.giro * (bravura === 1 ? 1 : 1.4));
    const giusta = scegli === "caos" ? false : caso() < bravo;
    b = { giro: s.giro, scelta: giusta ? s.pallina : Math.floor(caso() * s.n), quando: s.t + (bravura === 1 ? 0.6 + caso() * 0.6 : 1 + caso() * 1.5) };
    memTazze.set(s, b);
  }
  if (s.t < b.quando) return [];
  const p = geoTazze(s.n, m).casella(s.posto[b.scelta]);
  return [{ tipo: "giu", id: 1, x: p.x, y: p.y }];
}

// Gioco 7: il bot cerca la strada più breve verso il vagone con una ricerca (BFS), evitando corpo e neve; se non c'è
// strada va dove c'è più spazio. Il medio ogni tanto cambia direzione a caso (e ritarda); il caos striscia a caso.
const memTrenino = new WeakMap<StatoTrenino, { passi: number; dir: number; caos: number }>();
function botTrenino(s: StatoTrenino, m: Mondo, caso: () => number, bravura: number, scegli?: "caos"): Tocco[] {
  let b = memTrenino.get(s);
  if (!b) memTrenino.set(s, (b = { passi: -1, dir: -1, caos: 0 }));
  const ultima = s.coda.length ? s.coda[s.coda.length - 1] : s.dir;
  const swipe = (d: number): Tocco[] => [
    { tipo: "giu", id: 1, x: 200, y: 300 },
    { tipo: "muovi", id: 1, x: 200 + DX_T[d] * 40, y: 300 + DY_T[d] * 40 },
    { tipo: "su", id: 1, x: 200 + DX_T[d] * 40, y: 300 + DY_T[d] * 40 },
  ];
  if (scegli === "caos") {
    if (++b.caos % 20) return [];
    return swipe(Math.floor(caso() * 4));
  }
  if (b.passi === s.passi && b.dir >= 0) return []; // una decisione per casella
  b.passi = s.passi;
  const blocca = new Set<number>();
  for (const [c, r] of s.corpo.slice(0, -1)) blocca.add(r * COL_T + c);
  for (const [c, r] of s.sassi) blocca.add(r * COL_T + c);
  const [hc, hr] = s.corpo[0];
  const dentro = (c: number, r: number) => c >= 0 && c < COL_T && r >= 0 && r < RIG_T;
  const bersagli = [s.vagone, ...(s.oro ? [[s.oro.c, s.oro.r]] : [])];
  // BFS dalla testa (la direzione "indietro" è comunque corpo)
  const prima = new Map<number, number>();
  const dirIniziale = new Map<number, number>();
  const coda: number[] = [hr * COL_T + hc];
  prima.set(hr * COL_T + hc, -1);
  let trovato = -1;
  while (coda.length && trovato < 0) {
    const cur = coda.shift()!;
    const [c, r] = [cur % COL_T, Math.floor(cur / COL_T)];
    for (let d = 0; d < 4; d++) {
      const [nc, nr] = [c + DX_T[d], r + DY_T[d]];
      const k = nr * COL_T + nc;
      if (!dentro(nc, nr) || blocca.has(k) || prima.has(k)) continue;
      prima.set(k, cur);
      dirIniziale.set(k, cur === hr * COL_T + hc ? d : dirIniziale.get(cur)!);
      if (bersagli.some((t) => t[0] === nc && t[1] === nr)) {
        trovato = k;
        break;
      }
      coda.push(k);
    }
  }
  let scelta: number = trovato >= 0 ? dirIniziale.get(trovato)! : -1;
  // strada senza uscita: meglio andare dove c'è spazio
  const spazio = (c0: number, r0: number) => {
    const visti = new Set<number>([r0 * COL_T + c0]);
    const q = [[c0, r0]];
    while (q.length) {
      const [c, r] = q.pop()!;
      for (let d = 0; d < 4; d++) {
        const [nc, nr] = [c + DX_T[d], r + DY_T[d]];
        const k = nr * COL_T + nc;
        if (dentro(nc, nr) && !blocca.has(k) && !visti.has(k) && !(nc === hc && nr === hr)) {
          visti.add(k);
          q.push([nc, nr]);
        }
      }
    }
    return visti.size;
  };
  const sicure = [0, 1, 2, 3].filter((d) => dentro(hc + DX_T[d], hr + DY_T[d]) && !blocca.has((hr + DY_T[d]) * COL_T + hc + DX_T[d]));
  if (!sicure.length) return [];
  // la mossa scelta deve lasciare spazio sufficiente (almeno la lunghezza del trenino)
  if (scelta < 0 || spazio(hc + DX_T[scelta], hr + DY_T[scelta]) < s.corpo.length) {
    scelta = sicure.sort((x, y) => spazio(hc + DX_T[y], hr + DY_T[y]) - spazio(hc + DX_T[x], hr + DY_T[x]))[0];
  }
  if (bravura < 1 && caso() < 0.06) scelta = sicure[Math.floor(caso() * sicure.length)] ?? scelta;
  b.dir = scelta;
  if (scelta === ultima || scelta === ((ultima + 2) % 4)) return [];
  return swipe(scelta as Dir);
}

// Gioco 8: il bot è un regolatore (muove il vassoio verso la parte in cui pende la pila). Il fortissimo reagisce subito;
// il medio con un ritardo di mano umana (0,15 s) e con un po' di tremolio. Il caos porta il vassoio a caso.
const memVassoio = new WeakMap<StatoVassoio, { storia: [number, number][]; giu: boolean; prossimo: number; x: number }>();
function botVassoio(s: StatoVassoio, m: Mondo, caso: () => number, bravura: number, scegli?: "caos"): Tocco[] {
  const g = geoVassoio(m);
  let b = memVassoio.get(s);
  if (!b) memVassoio.set(s, (b = { storia: [], giu: false, prossimo: 0, x: 0 }));
  let u: number;
  if (scegli === "caos") {
    if (s.t >= b.prossimo) {
      b.x = (caso() - 0.5) * 0.8;
      b.prossimo = s.t + 0.5;
    }
    u = b.x;
  } else {
    b.storia.push([s.th, s.om]);
    const ritardo = bravura === 1 ? 1 : 12; // la mano umana: 0,2 s di ritardo
    const [th, om] = b.storia[Math.max(0, b.storia.length - 1 - ritardo)];
    const L = altezzaMedia(s.n);
    const K1 = 3 * GRAV_V;
    const K2 = 2 * 0.8 * Math.sqrt((K1 - GRAV_V) / L) * L;
    const aCmd = K1 * th + K2 * om + 0.2 * s.x + 0.8 * s.v;
    u = s.x + (aCmd + 2 * 20 * s.v) / (20 * 20) + (bravura === 1 ? 0 : (caso() - 0.5) * 0.004);
  }
  const x = g.xSchermo(Math.max(-0.5, Math.min(0.5, u)));
  if (!b.giu) {
    b.giu = true;
    return [{ tipo: "giu", id: 1, x, y: g.guida }];
  }
  return [{ tipo: "muovi", id: 1, x, y: g.guida }];
}

// Gioco 9: il fortissimo prevede dove cadrà la palla (con i rimbalzi sui muri) e punta a un punto del guanto scelto a caso
// per mandarla in giro; il medio segue la palla con un ritardo (0,2 s) senza prevedere; il caos sposta il guanto a caso.
const memGhiaccio = new WeakMap<StatoGhiaccio, { storia: number[]; giu: boolean; offset: number; vyPrima: number; x: number; prossimo: number }>();
function botGhiaccio(s: StatoGhiaccio, m: Mondo, caso: () => number, bravura: number, scegli?: "caos"): Tocco[] {
  const g = geoGhiaccio(m);
  let b = memGhiaccio.get(s);
  if (!b) memGhiaccio.set(s, (b = { storia: [], giu: false, offset: 0, vyPrima: 0, x: W_G / 2, prossimo: 0 }));
  const p = s.palla;
  let bersaglio: number;
  if (scegli === "caos") {
    if (s.t >= b.prossimo) {
      b.x = caso() * W_G;
      b.prossimo = s.t + 0.35;
    }
    bersaglio = b.x;
  } else if (bravura === 1) {
    if (p.vy > 0 && b.vyPrima <= 0) b.offset = (caso() - 0.5) * 70;
    b.vyPrima = p.vy;
    if (p.vy > 0) {
      const tCade = (H_G - 60 - p.y) / p.vy;
      const largo = W_G - 26;
      let x = (p.x - 13 + p.vx * tCade) % (2 * largo);
      if (x < 0) x += 2 * largo;
      x = x > largo ? 2 * largo - x : x;
      bersaglio = x + 13 + b.offset;
    } else bersaglio = s.guanto;
  } else {
    b.storia.push(p.x);
    bersaglio = b.storia[Math.max(0, b.storia.length - 12)] + (caso() - 0.5) * 20;
  }

  const x = g.px(Math.max(0, Math.min(W_G, bersaglio)));
  if (!b.giu) {
    b.giu = true;
    return [{ tipo: "giu", id: 1, x, y: g.guida }];
  }
  return [{ tipo: "muovi", id: 1, x, y: g.guida }];
}

// Gioco 10: il bot ricalca la soluzione, un filo alla volta, a una certa velocità (il fortissimo più in fretta, il medio con pause).
// Il caos trascina il dito a caso sulla griglia.
const memLuci = new WeakMap<StatoLuci, { livello: number; filo: number; k: number; giu: boolean; attesa: number }>();
function botLuci(s: StatoLuci, m: Mondo, caso: () => number, bravura: number, scegli?: "caos"): Tocco[] {
  const g = geoLuci(s.n, m);
  let b = memLuci.get(s);
  if (!b) memLuci.set(s, (b = { livello: -1, filo: 0, k: 0, giu: false, attesa: 0 }));
  if (b.livello !== s.livello) b = { livello: s.livello, filo: 0, k: 0, giu: false, attesa: (bravura === 1 ? 240 : 480) + (bravura === 1 ? 80 : 160) * s.estremi.length }; // il tempo di capire come collegarle
  memLuci.set(s, b);
  if (b.attesa > 0) {
    b.attesa--;
    return [];
  }
  if (scegli === "caos") {
    const c = Math.floor(caso() * s.n * s.n);
    const p = g.centro(c);
    if (!b.giu) {
      b.giu = true;
      return [{ tipo: "giu", id: 1, x: p.x, y: p.y }];
    }
    if (caso() < 0.04) {
      b.giu = false;
      return [{ tipo: "su", id: 1, x: p.x, y: p.y }];
    }
    return [{ tipo: "muovi", id: 1, x: p.x, y: p.y }];
  }
  if (b.filo >= s.soluzione.length) return [];
  const sol = s.soluzione[b.filo];
  if (!b.giu) {
    b.giu = true;
    b.k = 0;
    const p = g.centro(sol[0]);
    return [{ tipo: "giu", id: 1, x: p.x, y: p.y }];
  }
  b.k++;
  const ritmo = bravura === 1 ? 5 : 9; // una casella ogni tot fotogrammi (dito di persona: ~12 e ~7 caselle al secondo)
  if (b.k % ritmo !== 0 && b.k < sol.length * ritmo) return [];
  const i = Math.min(sol.length - 1, Math.floor(b.k / ritmo));
  const p = g.centro(sol[i]);
  if (i >= sol.length - 1) {
    b.giu = false;
    b.filo++;
    b.attesa = bravura === 1 ? 20 : 40;
    return [{ tipo: "muovi", id: 1, x: p.x, y: p.y }, { tipo: "su", id: 1, x: p.x, y: p.y }];
  }
  return [{ tipo: "muovi", id: 1, x: p.x, y: p.y }];
}

// Gioco 11: il bot smista il regalo più in basso nel verso giusto dopo un tempo di reazione (e lascia cadere il carbone).
// Il fortissimo guarda gli scatoloni sempre; il medio dopo uno scambio sbaglia per un po'. Il caos striscia a caso.
const memPacchi = new WeakMap<StatoPacchi, { visti: Map<number, number>; ultimoScambio: number }>();
function botPacchi(s: StatoPacchi, m: Mondo, caso: () => number, bravura: number, scegli?: "caos"): Tocco[] {
  const g = geoPacchi(m);
  let b = memPacchi.get(s);
  if (!b) memPacchi.set(s, (b = { visti: new Map(), ultimoScambio: -10 }));
  const reazione = bravura === 1 ? 0.28 : 0.75;
  for (const r of s.regali) {
    if (r.stato !== "scende") continue;
    if (!b.visti.has(r.id)) b.visti.set(r.id, s.t);
    if (s.t - b.visti.get(r.id)! < reazione + (scegli === "caos" ? 0 : caso() * 0.1)) continue;
    let lato: number;
    if (scegli === "caos") lato = caso() < 0.5 ? -1 : 1;
    else if (r.tipo === 2) continue; // il carbone non si tocca
    else {
      lato = latoGiusto(s, r.tipo);
      // il medio non si accorge subito dello scambio e a volte sbaglia
      if (bravura < 1 && (s.t - s.scambio_t < 2.5 || caso() < 0.06)) lato = -lato;
    }
    const y = g.y(r.p);
    b.visti.set(r.id, 1e9); // una sola strisciata per regalo
    return [
      { tipo: "giu", id: 1, x: g.cx, y },
      { tipo: "muovi", id: 1, x: g.cx + lato * 40, y },
      { tipo: "su", id: 1, x: g.cx + lato * 40, y },
    ];
  }
  return [];
}

// Gioco 12: il bot "legge" la parola e tocca le lettere una per una dopo un po' di riflessione (il fortissimo più in fretta);
// il medio ogni tanto scambia due lettere (parola sbagliata) o salta. Il caos tocca a caso.
const memParole = new WeakMap<StatoParole, { parola: string; prossimo: number; sbaglia: boolean; poste: number }>();
function botParole(s: StatoParole, m: Mondo, caso: () => number, bravura: number, scegli?: "caos"): Tocco[] {
  const g = geoParole(s.n, m);
  let b = memParole.get(s);
  if (!b || b.parola !== s.parola) {
    b = { parola: s.parola, prossimo: s.t + (bravura === 1 ? 1.2 + 0.1 * s.n : 3 + 0.4 * s.n), sbaglia: bravura < 1 && caso() < 0.15, poste: 0 };
    memParole.set(s, b);
  }
  if (s.esito || s.t < b.prossimo) return [];
  if (scegli === "caos") {
    b.prossimo = s.t + 0.25;
    const i = Math.floor(caso() * s.n);
    const p = g.tessera(i);
    return [{ tipo: "giu", id: 1, x: p.x, y: p.y + g.tile / 2 }];
  }
  const k = s.slot.indexOf(-1);
  if (k < 0) return [];
  // quale lettera serve: quella in posizione k (se "sbaglia", le ultime due si scambiano)
  const voluta = s.parola.split("");
  if (b.sbaglia && s.n >= 2) [voluta[s.n - 1], voluta[s.n - 2]] = [voluta[s.n - 2], voluta[s.n - 1]];
  const i = s.tessere.findIndex((x) => !x.usata && x.ch === voluta[k]);
  if (i < 0) return [];
  b.prossimo = s.t + (bravura === 1 ? 0.3 : 0.6) + caso() * 0.15;
  const p = g.tessera(i);
  return [{ tipo: "giu", id: 1, x: p.x, y: p.y + g.tile / 2 }];
}

// Gioco 13: il bot conosce la strada (BFS) e tiene il dito qualche casella più avanti del gomitolo, scostato dall'ago
// quando la casella ne ha uno. Il medio ondeggia e tira più vicino (si incastra di più). Il caos tira a caso.
const memGomitolo = new WeakMap<StatoGomitolo, { livello: number; strada: number[]; giu: boolean; x: number; y: number; prossimo: number }>();
function botGomitolo(s: StatoGomitolo, m: Mondo, caso: () => number, bravura: number, scegli?: "caos"): Tocco[] {
  const g = geoGomitolo(s.cols, s.righe, m);
  let b = memGomitolo.get(s);
  if (!b || b.livello !== s.livello) memGomitolo.set(s, (b = { livello: s.livello, strada: stradaGomitolo(s), giu: false, x: 0, y: 0, prossimo: 0 }));
  let tx: number;
  let ty: number;
  if (scegli === "caos") {
    if (s.t >= b.prossimo) {
      b.x = caso() * s.cols;
      b.y = caso() * s.righe;
      b.prossimo = s.t + 0.5;
    }
    [tx, ty] = [b.x, b.y];
  } else {
    // la casella più vicina del percorso, poi qualche passo più avanti
    let k = 0;
    let dmin = 1e9;
    b.strada.forEach((c, i) => {
      const d = Math.hypot((c % s.cols) + 0.5 - s.p.x, Math.floor(c / s.cols) + 0.5 - s.p.y);
      if (d < dmin) {
        dmin = d;
        k = i;
      }
    });
    const avanti = b.strada[Math.min(b.strada.length - 1, k + 1)];
    tx = (avanti % s.cols) + 0.5;
    ty = Math.floor(avanti / s.cols) + 0.5;
    // lontano dagli aghi della casella in cui si è e di quella dopo (si sta dall'altra parte del corridoio)
    for (const c of [b.strada[k], b.strada[Math.min(b.strada.length - 1, k + 1)]]) {
      const [cx, cy] = [(c % s.cols) + 0.5, Math.floor(c / s.cols) + 0.5];
      for (const a of s.aghi) {
        if (Math.floor(a.x) === Math.floor(cx) && Math.floor(a.y) === Math.floor(cy)) {
          if (Math.abs(a.x - cx) > Math.abs(a.y - cy)) tx -= (a.x - cx) * 0.6;
          else ty -= (a.y - cy) * 0.6;
        }
      }
    }
    if (bravura < 1) {
      tx += (caso() - 0.5) * 0.4;
      ty += (caso() - 0.5) * 0.4;
    }
  }
  const x = g.sx(tx);
  const y = g.sy(ty);
  if (!b.giu) {
    b.giu = true;
    return [{ tipo: "giu", id: 1, x, y }];
  }
  return [{ tipo: "muovi", id: 1, x, y }];
}

// Gioco 14: il bot rifà al contrario le mosse del mescolamento (cioè conosce la soluzione), una ogni tanto; il medio più
// lento e con qualche mossa sprecata. Il caos tocca a caso.
const memFranco = new WeakMap<StatoFrancobollo, { livello: number; k: number; prossimo: number }>();
function botFranco(s: StatoFrancobollo, m: Mondo, caso: () => number, bravura: number, scegli?: "caos"): Tocco[] {
  const g = geoFranco(s.cols, s.righe, m);
  let b = memFranco.get(s);
  if (!b || b.livello !== s.livello) memFranco.set(s, (b = { livello: s.livello, k: 0, prossimo: s.t + (bravura === 1 ? 2.5 + s.livello : 5 + 2 * s.livello) }));
  if (s.risolto_t >= 0 || s.t < b.prossimo) return [];
  let casella: number;
  if (scegli === "caos") {
    casella = Math.floor(caso() * s.cols * s.righe);
    b.prossimo = s.t + 0.3;
  } else {
    if (b.k >= s.soluzione.length) return [];
    casella = s.posto.indexOf(s.soluzione[b.k]);
    b.k++;
    b.prossimo = s.t + (bravura === 1 ? 0.4 : 0.9) + caso() * 0.2;
  }
  const p = g.centro(casella);
  return [{ tipo: "giu", id: 1, x: p.x, y: p.y }];
}

// Gioco 15: il bot "calcola" (conosce la risposta) dopo un tempo di reazione che cresce con la difficoltà, e sbaglia con una
// probabilità che sale; il caos tocca a caso.
const memConto = new WeakMap<StatoConto, { n: number; quando: number; scelta: number }>();
function botConto(s: StatoConto, m: Mondo, caso: () => number, bravura: number, scegli?: "caos"): Tocco[] {
  const g = geoConto(m);
  if (s.esito) return [];
  let b = memConto.get(s);
  if (!b || b.n !== s.fatte) {
    const d = s.fatte / 3;
    const sbaglia = scegli === "caos" ? 1 : bravura === 1 ? 0.03 + 0.012 * d : 0.1 + 0.03 * d;
    const giusta = caso() > sbaglia;
    const lungo = s.domanda.testo.length > 16 ? 1.2 : 0;
    const reazione = scegli === "caos" ? 0.3 : (bravura === 1 ? 0.9 : 2.0) + lungo + 0.12 * d * (bravura === 1 ? 1 : 1.6) + caso() * 0.5;
    b = { n: s.fatte, quando: s.t + reazione, scelta: giusta ? s.domanda.giusta : Math.floor(caso() * 4) };
    memConto.set(s, b);
  }
  if (s.t < b.quando) return [];
  const r = g.bottone(b.scelta);
  return [{ tipo: "giu", id: 1, x: r.x + r.w / 2, y: r.y + r.h / 2 }];
}

// Un bot per ogni gioco, col NUMERO DEL GIOCO = giorno del calendario (21-25 = i 5 già sul sito)
const BOT: Record<number, Bot> = {
  1: botBarattolo,
  2: botTombola,
  3: botVetro,
  4: botBiscotti,
  5: botDolcetti,
  6: botTazze,
  7: botTrenino,
  8: botVassoio,
  9: botGhiaccio,
  10: botLuci,
  11: botPacchi,
  12: botParole,
  13: botGomitolo,
  14: botFranco,
  15: botConto,
  21: botPalline, 22: botCampanelli, 23: botRegali, 24: botSlitta, 25: botPandoom,
  16: botPanettone, 17: botRenna, 18: botCalzini, 19: botIntruso, 20: botPuntale,
};

function partita(n: number, seme: number, mondo: Mondo, bravura: number, botScelto?: Bot) {
  const { gioco } = infoGioco(n)!;
  const bot = botScelto ?? BOT[n];
  mano_giu = false;
  const s = gioco.crea(seme, mondo);
  const caso = casuale(seme ^ 0x5bd1e995);
  let passi = 0;
  const firma: string[] = [];
  while (!gioco.finito(s)) {
    const tocchi = bot(s as never, mondo, caso, bravura);
    for (const t of tocchi) firma.push(`${passi}:${t.x.toFixed(1)}`);
    gioco.aggiorna(s, PASSO, tocchi, mondo);
    gioco.eventi(s).length = 0;
    passi++;
    if (passi > 60 * 60 * 15) {
      errore(`gioco ${n} seme ${seme}: non finisce`);
      break;
    }
  }
  if (process.env.STATS && gioco.stats) console.log(n, bravura, JSON.stringify(gioco.stats(s)));
  return { punteggio: gioco.hud(s).punteggio, secondi: passi * PASSO, firma: firma.join(",") };
}

for (const info of [...GIOCHI, ...GIOCHI_NUOVI].filter((g) => !process.env.SOLO || process.env.SOLO.split(",").includes(String(g.n)))) {
  const r = REGOLE_SERVER[info.n];
  const partite = info.n === 1 ? 90 : info.n === 5 || info.n === 7 ? 300 : info.n === 22 || info.n === 24 || info.n === 17 ? 400 : PARTITE; // i campanelli durano molto: meno partite
  const punti: number[] = [];
  const dettagli: Record<string, number[]> = { medio: [], forte: [] };
  const puntiBot: Record<string, number[]> = { medio: [], forte: [] };
  let maxPs = 0;
  for (let i = 0; i < partite; i++) {
    const seme = (i * 2654435761) >>> 0;
    const mondo = MONDI[i % MONDI.length];
    const bravura = i % 3 === 0 ? 1 : 0.4;
    const a = partita(info.n, seme, mondo, bravura);
    const { punteggio, secondi } = a;
    if (!Number.isFinite(punteggio) || !Number.isInteger(punteggio) || punteggio < 0) errore(`gioco ${info.n} seme ${seme}: punteggio ${punteggio}`);
    if (punteggio > r.scoreMax) errore(`gioco ${info.n} seme ${seme}: ${punteggio} oltre il massimo ${r.scoreMax}`);
    if (punteggio > r.puntiAlSecondo * secondi + 100) errore(`gioco ${info.n} seme ${seme}: troppi punti al secondo (${punteggio} in ${secondi.toFixed(1)} s)`);
    if (secondi < r.durataMin && punteggio > 0) errore(`gioco ${info.n} seme ${seme}: dura ${secondi.toFixed(1)} s, sotto il minimo ${r.durataMin} (il server la annullerebbe)`);
    if (secondi > r.durataMax) errore(`gioco ${info.n} seme ${seme}: dura ${secondi.toFixed(1)} s, oltre ${r.durataMax}`);
    if (info.n === 17 && bravura === 1 && secondi < 60) errore(`gioco 17 seme ${seme}: il bot perfetto cade dopo ${secondi.toFixed(0)} s (percorso impossibile?)`);
    if (info.n === 24 && bravura === 1 && secondi < 200) errore(`gioco 24 seme ${seme}: il bot perfetto si schianta dopo ${secondi.toFixed(0)} s (percorso impossibile?)`);
    if (i < 30) {
      const b = partita(info.n, seme, mondo, bravura);
      if (b.punteggio !== a.punteggio || b.firma !== a.firma) errore(`gioco ${info.n} seme ${seme}: stesso seme, partita diversa`);
    }
    punti.push(punteggio);
    dettagli[bravura === 1 ? "forte" : "medio"].push(Math.round(secondi));
    puntiBot[bravura === 1 ? "forte" : "medio"].push(punteggio);
    maxPs = Math.max(maxPs, punteggio / Math.max(1, secondi));
  }
  punti.sort((a, b) => a - b);
  const mediana = punti[Math.floor(punti.length / 2)];
  // DETTAGLI=1: secondi di gioco e punti del bot medio e del fortissimo (mediana)
  const med = (a: number[]) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  if (process.env.DETTAGLI) console.log(`  secondi: medio ${med(dettagli.medio)}, fortissimo ${med(dettagli.forte)} · punti: medio ${med(puntiBot.medio)}, fortissimo ${med(puntiBot.forte)}`);
  console.log(
    `gioco ${info.n} (${info.nome}): mediana ${mediana}, record ${punti.at(-1)} (limite ${r.scoreMax}), punti/s max ${maxPs.toFixed(0)} (limite ${r.puntiAlSecondo})`,
  );
}

// ---------- bot "caos": chi sbatte le dita a caso non deve vincere ----------
// Barattolo: lanci a raffica a caso; vetro: strofina a caso senza mai toccare; biscotti: dito che pasticcia ovunque.
const caosBarattolo: Bot = (s: StatoBarattolo, m: Mondo, caso: () => number) => {
  const g = geoBarattolo(m);
  if (mano_giu) {
    mano_giu = false;
    return [{ tipo: "su", id: 1, x: g.x0 + s.x * g.scala, y: 200 }];
  }
  if (s.mano < 0 || s.t < s.pronta_da || s.tiene !== null) return [];
  mano_giu = true;
  return [{ tipo: "giu", id: 1, x: g.x0 + caso() * L_BARATTOLO * g.scala, y: 200 }];
};
let caosV = { x: 0, y: 0, giu: false };
const caosVetro: Bot = (s: StatoVetro, m: Mondo, caso: () => number) => {
  const g = geoVetro(m);
  if (!caosV.giu) {
    caosV = { x: g.x + caso() * g.w, y: g.y + caso() * g.h, giu: true };
    return [{ tipo: "giu", id: 1, x: caosV.x, y: caosV.y }];
  }
  caosV.x = Math.min(g.x + g.w, Math.max(g.x, caosV.x + (caso() - 0.5) * 60));
  caosV.y = Math.min(g.y + g.h, Math.max(g.y, caosV.y + (caso() - 0.5) * 60));
  return [{ tipo: "muovi", id: 1, x: caosV.x, y: caosV.y }];
};
let caosB = { x: 0, y: 0, giu: false };
const caosBiscotti: Bot = (s: StatoBiscotti, m: Mondo, caso: () => number) => {
  if (s.fase !== "gioco") {
    caosB.giu = false;
    return [];
  }
  const g = geoBiscotti(m);
  if (!caosB.giu) {
    caosB = { x: g.cx + (caso() - 0.5) * g.raggio * 2, y: g.cy + (caso() - 0.5) * g.raggio * 2, giu: true };
    return [{ tipo: "giu", id: 1, x: caosB.x, y: caosB.y }];
  }
  caosB.x = Math.min(g.cx + g.raggio, Math.max(g.cx - g.raggio, caosB.x + (caso() - 0.5) * 40));
  caosB.y = Math.min(g.cy + g.raggio, Math.max(g.cy - g.raggio, caosB.y + (caso() - 0.5) * 40));
  return [{ tipo: "muovi", id: 1, x: caosB.x, y: caosB.y }];
};
function provaCaos(n: number, bot: Bot, riferimento: number, massimo: (media: number) => boolean, descrizione: string) {
  if (process.env.SOLO && !process.env.SOLO.split(",").includes(String(n))) return;
  const punti: number[] = [];
  for (let i = 0; i < 200; i++) {
    mano_giu = false;
    caosV = { x: 0, y: 0, giu: false };
    caosB = { x: 0, y: 0, giu: false };
    punti.push(partita(n, (i * 2654435761) >>> 0, MONDI[i % MONDI.length], 0, bot).punteggio);
  }
  const media = punti.reduce((a, b) => a + b, 0) / punti.length;
  console.log(`caos gioco ${n}: media ${Math.round(media)}, massimo ${Math.max(...punti)} (riferimento: ${riferimento}) — ${descrizione}`);
  if (!massimo(media)) errore(`caos gioco ${n}: chi sbatte le dita a caso fa troppi punti (${Math.round(media)})`);
}
{
  // riferimento = media del bot medio normale
  const media = (n: number) => {
    let somma = 0;
    for (let i = 0; i < 60; i++) { mano_giu = false; somma += partita(n, (i * 2654435761) >>> 0, MONDI[i % MONDI.length], 0.4).punteggio; }
    return somma / 60;
  };
  provaCaos(1, caosBarattolo, Math.round(media(1)), (m) => m < media(1) * 0.65, "lanci a raffica a caso: molto meno di chi mira");
  provaCaos(3, caosVetro, 0, (m) => m < 60, "strofina a caso senza toccare");
  provaCaos(5, ((s: StatoDolcetti, m: Mondo, caso: () => number, bravura: number) => botDolcetti(s, m, caso, bravura, "caos")) as Bot, 0, (m) => m < 0.5 * media(5), "scambi a caso (anche sbagliati)");
  provaCaos(6, ((s: StatoTazze, m: Mondo, caso: () => number, bravura: number) => botTazze(s, m, caso, bravura, "caos")) as Bot, 0, (m) => m < 0.45 * media(6), "tazze scelte a caso");
  provaCaos(7, ((s: StatoTrenino, m: Mondo, caso: () => number, bravura: number) => botTrenino(s, m, caso, bravura, "caos")) as Bot, 0, (m) => m < 0.4 * media(7), "strisciate a caso");
  provaCaos(8, ((s: StatoVassoio, m: Mondo, caso: () => number, bravura: number) => botVassoio(s, m, caso, bravura, "caos")) as Bot, 0, (m) => m < 0.3 * media(8), "vassoio portato a caso");
  provaCaos(9, ((s: StatoGhiaccio, m: Mondo, caso: () => number, bravura: number) => botGhiaccio(s, m, caso, bravura, "caos")) as Bot, 0, (m) => m < 0.45 * media(9), "guanto mosso a caso");
  provaCaos(10, ((s: StatoLuci, m: Mondo, caso: () => number, bravura: number) => botLuci(s, m, caso, bravura, "caos")) as Bot, 0, (m) => m < 0.2 * media(10), "fili tirati a caso");
  provaCaos(11, ((s: StatoPacchi, m: Mondo, caso: () => number, bravura: number) => botPacchi(s, m, caso, bravura, "caos")) as Bot, 0, (m) => m < 0.4 * media(11), "strisciate a caso");
  provaCaos(12, ((s: StatoParole, m: Mondo, caso: () => number, bravura: number) => botParole(s, m, caso, bravura, "caos")) as Bot, 0, (m) => m < 0.25 * media(12), "lettere toccate a caso");
  provaCaos(13, ((s: StatoGomitolo, m: Mondo, caso: () => number, bravura: number) => botGomitolo(s, m, caso, bravura, "caos")) as Bot, 0, (m) => m < 0.25 * media(13), "dito a caso nel labirinto");
  provaCaos(14, ((s: StatoFrancobollo, m: Mondo, caso: () => number, bravura: number) => botFranco(s, m, caso, bravura, "caos")) as Bot, 0, (m) => m < 0.2 * media(14), "tessere toccate a caso");
  provaCaos(15, ((s: StatoConto, m: Mondo, caso: () => number, bravura: number) => botConto(s, m, caso, bravura, "caos")) as Bot, 0, (m) => m < 0.3 * media(15), "risposte a caso");
  provaCaos(4, caosBiscotti, 0, (m) => m < 60, "pasticcia sul biscotto");
}

console.log(errori ? `\n${errori} errori` : "\nTutto OK");
process.exit(errori ? 1 : 0);
