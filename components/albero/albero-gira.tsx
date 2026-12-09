"use client";

// L'albero del gruppo: grafica 2D di feltro che SIMULA il 3D.
// Il corpo ruota (i festoni degli orli e le cuciture scorrono), palline, luci e tinsel girano attorno all'albero:
// davanti sono più grandi, dietro nascosti. Si gira col dito (la parte davanti segue il dito), con i tasti
// ← → o con i comandi; girando e scuotendo il telefono le palline dondolano.
// Con "riduci movimento" niente rotazione da sola, inerzia, dondolii o scintillii: l'albero si gira comunque
// (è il dito a muoverlo) e coi tasti a scatti. Un solo canvas, disegnato solo quando qualcosa si muove.
import { useEffect, useRef } from "react";
import { impagina, STOFFE, type Stoffa } from "@/lib/parole";
import { CARTE, COLORI_TINSEL, TINSEL, coloreLampadina, luminosita, FIOCCHI, PIANI, bandeTartan, inchiostroCarta, type ColoreLuce, type ColoreTinsel, type Lettera, type Pallina, type Regalo } from "@/lib/albero";
import { alone, cimaDi, disegnaPallina } from "./pallina";
import { casuale } from "@/lib/giochi/base";

export const LARGHEZZA = 300;
export const ALTEZZA = 386; // 20 in più di prima: i regali davanti stanno a terra, più in basso della fine del vaso
export const SOPRA = 36; // spazio sopra la cima per la stella
export const REGALO_S = 37; // larghezza di un regalo sotto l'albero (una via di mezzo: 30 era troppo poco, 45 troppo)
// Dove sta la stella luminosa (disegnata nella pagina, non nella tela, così il suo bagliore non viene tagliato): in frazioni della tela
export const STELLA = { x: 0.5, y: (4 + SOPRA) / (ALTEZZA + SOPRA), larghezza: 48 / LARGHEZZA };
const CX = 150;
const BASE_Y = 304;
const POT_Y = 318;
const H = 58; // altezza di un piano
const PASSO = 38;
const EL = 0.1; // quanto si vede dall'alto (ellissi più o meno schiacciate)
const RP = 8; // raggio delle palline
const FILO = 6; // quanto sopra la pallina è attaccato il filo

export type Tipo = "pallina" | "luce" | "tinsel";
export type Mira = { tipo: Tipo; indice: number };
export type Toccato = { tipo: Tipo | "lettera" | "regalo"; indice: number };
export type Mie = { palline: boolean[]; luci: boolean[]; tinsel: boolean[] };
export type Comandi = {
  dondola: () => void;
  gira: (rad: number) => void;
  ruota: (delta: number) => void; // un passo di rotazione (coi tasti), morbido o a scatto con riduci movimento
  trova: (tipo: Tipo, clientX: number, clientY: number) => number | null; // il posto libero più vicino al dito
  rot: () => number; // rotazione attuale (rad)
};
export type Decorazioni = { palline: (Pallina | null)[]; luci: (ColoreLuce | null)[]; tinsel: (ColoreTinsel | null)[] };

export type Props = {
  piani?: number; // 0 = appena piantato … 7 = finito
  decorazioni?: Decorazioni;
  notte?: boolean;
  posti?: Tipo | "stella" | "tutti" | null; // di cosa mostrare i posti liberi (solo mentre trascini quella cosa)
  mie?: Mie; // cosa è mio (si riconosce con discrezione)
  evidenziaMie?: boolean; // le mie cose risaltano, le altre si spengono un po'
  lettere?: Lettera[];
  regali?: Regalo[];
  giraDaSolo?: boolean;
  interattivo?: boolean;
  riduciMovimento?: boolean;
  adatta?: boolean; // riempie l'altezza del contenitore invece della larghezza
  altezza?: string; // con `adatta`: altezza del disegno (di base tutto il contenitore); può essere un calc()/min() CSS
  ritaglia?: number; // inquadra solo la parte alta quanto serve a un albero di N piani (miniature)
  evidenzia?: Mira | null; // il posto su cui sta per cadere quello che trascini
  onTocca?: (m: Toccato) => void; // tocco su una cosa già appesa
  registraComandi?: (c: Comandi) => void;
  className?: string;
};

type Piano = { t: number; r: number; yb: number };
function pianiDi(n: number): Piano[] {
  return Array.from({ length: n }, (_, t) => ({ t, r: 28 + t * 13, yb: BASE_Y - (n - 1 - t) * PASSO }));
}

// raggio "di appoggio": la retta che passa per gli orli (le ghirlande si appoggiano lì)
function raggioOrli(ps: Piano[], y: number) {
  const pts = [{ y: ps[0].yb - H, r: 0 }, ...ps.map((p) => ({ y: p.yb, r: p.r }))];
  if (y <= pts[0].y) return 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (y >= a.y && y <= b.y) return a.r + ((b.r - a.r) * (y - a.y)) / (b.y - a.y);
  }
  return pts[pts.length - 1].r;
}

// ---------------------------------------------------------------- geometria fissa
// Un posto per una pallina: appoggiata sul fianco del piano (f = quanto sopra l'orlo), attaccata con un filo.
type Posto = { th: number; Rs: number; Rb: number; y: number };
function posti(ps: Piano[], quanti: number): Posto[] {
  const somma = ps.reduce((a, p) => a + p.r, 0);
  const conti = ps.map((p) => Math.floor((quanti * p.r) / somma));
  let resto = quanti - conti.reduce((a, c) => a + c, 0);
  for (let t = ps.length - 1; resto > 0; t = t === 0 ? ps.length - 1 : t - 1, resto--) conti[t]++;
  const righe = [0, 0.3, 0.6];
  const out: Posto[] = [];
  ps.forEach((p, ti) => {
    for (let k = 0; k < conti[ti]; k++) {
      const f = righe[k % 3];
      const Rs = p.r * (1 - f);
      out.push({ th: k * 2.39996 + ti * 1.3, Rs, Rb: Rs + RP * 0.42, y: p.yb - f * H });
    }
  });
  return out;
}

// Le lettere stanno appese ai rami, a mezza altezza dei piani (dal secondo in giù), su tutti i lati.
const MAX_LETTERE = 14;
function postiLettere(ps: Piano[]): Posto[] {
  const out: Posto[] = [];
  const tier = ps.slice(1);
  if (!tier.length) return out;
  for (let k = 0; k < MAX_LETTERE; k++) {
    const p = tier[k % tier.length];
    const f = 0.45;
    const Rs = p.r * (1 - f);
    out.push({ th: k * 2.39996 + 0.9, Rs, Rb: Rs + 6, y: p.yb - f * H });
  }
  return out;
}

let famiglia: string | null = null;
function famigliaTitolo() {
  if (!famiglia) famiglia = getComputedStyle(document.body).getPropertyValue("--font-basteleur").trim() || "Georgia, serif";
  return famiglia;
}

// Una toppa col nome (stesso stile e stessa impaginazione delle toppe-parola della bacheca: la misura segue il nome).
export function disegnaToppaNome(ctx: CanvasRenderingContext2D, nome: string, stoffa: Stoffa, cx: number, cy: number, altezza: number, maxL = Infinity) {
  const L = impagina([{ testo: nome }]);
  const st = STOFFE[stoffa];
  let k = altezza / L.h;
  if (L.w * k > maxL) k = maxL / L.w;
  const w = L.w * k;
  const h = L.h * k;
  const r = L.raggio * k;
  ctx.save();
  ctx.translate(cx - w / 2, cy - h / 2);
  ctx.fillStyle = st.fondo;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, r);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.22)";
  ctx.lineWidth = Math.max(0.5, 2 * k);
  ctx.stroke();
  ctx.strokeStyle = st.filo;
  ctx.lineWidth = Math.max(0.5, 2.4 * k);
  ctx.setLineDash([6 * k, 5 * k]);
  ctx.beginPath();
  ctx.roundRect(9 * k, 9 * k, w - 18 * k, h - 18 * k, Math.max(0, r - 9 * k));
  ctx.stroke();
  ctx.setLineDash([]);
  const rg = L.righe[0];
  ctx.fillStyle = st.testo;
  ctx.font = `${rg.corpo * k}px ${famigliaTitolo()}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(nome, w / 2, rg.y * k + rg.corpo * k * 0.04);
  ctx.restore();
}

// Le texture della carta sono quelle dei cassetti della bacheca (pois, bastoncino, vichy, tartan, maglia, velluto).
function texture(ctx: CanvasRenderingContext2D, motivo: Regalo["motivo"], x: number, y: number, w: number, h: number, ink: string, bande: { colore: string; opacita: number }) {
  if (motivo === "tinta") return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const u = w / 100;
  if (motivo === "pois") {
    ctx.fillStyle = ink;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(x + (10 + i * 20 + (j % 2) * 10) * u, y + (10 + j * 22) * u * (h / w) * 1.2, 3.2 * u, 0, 7);
      ctx.fill();
    }
  } else if (motivo === "zucchero") {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 7 * u;
    for (let i = -4; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 18 * u, y);
      ctx.lineTo(x + i * 18 * u - h, y + h);
      ctx.stroke();
    }
  } else if (motivo === "tartan") {
    ctx.fillStyle = bande.colore;
    ctx.globalAlpha = bande.opacita;
    for (const p of [22, 46, 70]) {
      ctx.fillRect(x + p * u, y, 10 * u, h);
      ctx.fillRect(x, y + p * u * (h / w) * 1.4, w, 10 * u);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(233,168,28,.9)";
    ctx.lineWidth = 1.4 * u;
    for (const p of [38, 62, 86]) {
      ctx.beginPath();
      ctx.moveTo(x + p * u, y);
      ctx.lineTo(x + p * u, y + h);
      ctx.moveTo(x, y + p * u * (h / w) * 1.4);
      ctx.lineTo(x + w, y + p * u * (h / w) * 1.4);
      ctx.stroke();
    }
  } else if (motivo === "maglia") {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4 * u;
    ctx.lineCap = "round";
    for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) {
      const cx = x + (8 + i * 14) * u;
      const cy = y + (14 + j * 17) * u * (h / w) * 1.3;
      ctx.beginPath();
      ctx.moveTo(cx - 4.5 * u, cy - 4 * u);
      ctx.lineTo(cx, cy + 3 * u);
      ctx.lineTo(cx + 4.5 * u, cy - 4 * u);
      ctx.stroke();
    }
  } else if (motivo === "velluto") {
    ctx.fillStyle = "rgba(0,0,0,.2)";
    for (let i = 0; i < 14; i++) ctx.fillRect(x + (4 + i * 8) * u, y, 3 * u, h);
  }
  ctx.restore();
}

// Un regalo sotto l'albero: carta con la sua texture, fiocco e la toppa col nome. (x, y) è il punto d'appoggio, s la larghezza.
export function disegnaRegalo(ctx: CanvasRenderingContext2D, g: Pick<Regalo, "carta" | "motivo" | "fiocco" | "etichetta" | "per">, x: number, y: number, s: number, buio = false) {
  const w = s;
  const h = s * 0.8;
  const t = s * 0.24;
  const carta = CARTE[g.carta];
  const ink = inchiostroCarta(g.carta);
  const bande = bandeTartan(g.carta);
  ctx.save();
  if (buio) ctx.globalAlpha = 0.55;
  // faccia davanti con la texture
  ctx.fillStyle = carta;
  ctx.fillRect(x - w / 2, y - h, w, h);
  texture(ctx, g.motivo, x - w / 2, y - h, w, h, ink, bande);
  ctx.strokeStyle = "rgba(0,0,0,.22)";
  ctx.lineWidth = 0.8;
  ctx.strokeRect(x - w / 2, y - h, w, h);
  // faccia sopra
  ctx.fillStyle = carta;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - h);
  ctx.lineTo(x + w / 2, y - h);
  ctx.lineTo(x + w / 2 - t * 0.5, y - h - t);
  ctx.lineTo(x - w / 2 + t * 0.5, y - h - t);
  ctx.closePath();
  ctx.fill();
  texture(ctx, g.motivo, x - w / 2, y - h - t, w, t, ink, bande);
  ctx.stroke();
  // nastro: in verticale, in orizzontale e sopra
  const nastro = FIOCCHI[g.fiocco];
  ctx.fillStyle = nastro;
  ctx.fillRect(x - w * 0.08, y - h, w * 0.16, h);
  ctx.fillRect(x - w / 2, y - h * 0.58, w, h * 0.14);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.08, y - h);
  ctx.lineTo(x + w * 0.08, y - h);
  ctx.lineTo(x + w * 0.06, y - h - t);
  ctx.lineTo(x - w * 0.06, y - h - t);
  ctx.closePath();
  ctx.fill();
  // fiocco
  ctx.beginPath();
  ctx.ellipse(x - w * 0.15, y - h - t * 0.7, w * 0.16, w * 0.09, -0.5, 0, 7);
  ctx.ellipse(x + w * 0.15, y - h - t * 0.7, w * 0.16, w * 0.09, 0.5, 0, 7);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.25)";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y - h - t * 0.65, w * 0.065, 0, 7);
  ctx.fill();
  // la toppa col nome di chi lo riceve, sul davanti (scritta davvero)
  disegnaToppaNome(ctx, g.per, g.etichetta, x, y - h * 0.24, h * 0.34, w * 0.92);
  ctx.restore();
}

// un ciuffo di aghi di abete: copre un po' la busta, così sembra incastrata tra i rami
function ciuffo(ctx: CanvasRenderingContext2D, x: number, y: number, verso: 1 | -1, sc: number, buio: boolean) {
  const cols = buio ? ["#16301d", "#1d3a25"] : ["#2f6a3b", "#3f7d4a", "#356e41"];
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + verso * (0.25 + i * 0.22) + (i % 2 ? 0.08 : -0.06);
    const l = (9 + (i % 3) * 2.6) * sc;
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a + 1.57) * 1.7 * sc, y - Math.sin(a + 1.57) * 1.7 * sc);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.lineTo(x + Math.cos(a + 1.57) * 1.7 * sc, y + Math.sin(a + 1.57) * 1.7 * sc);
    ctx.closePath();
    ctx.fill();
  }
}

// I fili (6 luci e 4 tinsel; le ultime due righe di tinsel qui sotto non si disegnano più) si alternano: luce, tinsel, luce, tinsel… e ALTERNANO ANCHE IL VERSO (sia le luci sia i tinsel ne hanno
// di entrambi): ognuno ha la sua quota (i sei fili di luci, lunghi uguale, sono distribuiti in modo omogeneo su tutta l'altezza, in ordine sparso così due fili qualsiasi non stanno mai nella stessa zona),, la sua fase e il suo passo, non ce ne sono mai due uguali e si incrociano.
type Spec = { y0: number; y1: number; fase: number; passo: number; verso: 1 | -1 };
const SPEC: Spec[] = [
  { y0: 0.02, y1: 0.4, fase: 0.0, passo: 0.5, verso: 1 }, // luce 1
  { y0: 0.2, y1: 0.6, fase: 1.0, passo: 0.64, verso: -1 }, // tinsel 1
  { y0: 0.36, y1: 0.74, fase: 2.1, passo: 0.5, verso: -1 }, // luce 2
  { y0: 0.57, y1: 0.97, fase: 3.2, passo: 0.64, verso: 1 }, // tinsel 2
  { y0: 0.13, y1: 0.51, fase: 4.3, passo: 0.5, verso: 1 }, // luce 3
  { y0: 0.02, y1: 0.42, fase: 5.4, passo: 0.64, verso: -1 }, // tinsel 3
  { y0: 0.47, y1: 0.85, fase: 0.7, passo: 0.56, verso: -1 }, // luce 4
  { y0: 0.38, y1: 0.78, fase: 2.9, passo: 0.56, verso: 1 }, // tinsel 4
  { y0: 0.25, y1: 0.63, fase: 1.6, passo: 0.52, verso: 1 }, // luce 5
  { y0: 0.5, y1: 0.95, fase: 0.4, passo: 0.6, verso: -1 }, // tinsel 5 (non usato)
  { y0: 0.59, y1: 0.97, fase: 3.7, passo: 0.54, verso: -1 }, // luce 6
  { y0: 0.05, y1: 0.5, fase: 4.9, passo: 0.58, verso: 1 }, // tinsel 6 (non usato)
];
type Campione = { y: number; a: number; R: number };
type Setola = { i: number; dR: number; da: number; dy: number; c: 0 | 1 | 2 };
type Sentiero = { cam: Campione[]; set: Setola[]; lampade: number[] };
function sentiero(ps: Piano[], s: Spec, extra: number, setole: boolean, seme: number): Sentiero {
  const yBasso = ps[ps.length - 1].yb - 6;
  const yAlto = ps[0].yb - H + 26;
  const y0 = yBasso + (yAlto - yBasso) * s.y0;
  const y1 = yBasso + (yAlto - yBasso) * s.y1;
  const n = Math.ceil(Math.abs(y1 - y0) / 0.9) + 1;
  const cam: Campione[] = [];
  for (let i = 0; i < n; i++) {
    const y = y0 + ((y1 - y0) * i) / (n - 1);
    cam.push({ y, a: s.fase - s.verso * (s.passo / 60) * (yBasso - y) * Math.PI * 2, R: raggioOrli(ps, y) + extra });
  }
  const rnd = casuale(seme);
  const set: Setola[] = [];
  if (setole) {
    for (let i = 0; i < cam.length; i++) {
      for (let k = 0; k < 4; k++) {
        const ang = rnd() * Math.PI * 2;
        const l = 4 + rnd() * 5;
        set.push({ i, dR: Math.cos(ang) * l, da: ((Math.sin(ang) * l) / Math.max(20, cam[i].R)) * 1.2, dy: Math.sin(ang * 1.7) * l, c: rnd() < 0.3 ? 2 : rnd() < 0.5 ? 0 : 1 });
      }
    }
  }
  // lampadine: una ogni 14 px di filo MISURATI SULL'ALBERO (così girano con lui, non restano ferme sullo schermo)
  const lampade: number[] = [];
  let acc = 7;
  for (let i = 1; i < cam.length; i++) {
    acc += Math.hypot(((cam[i].a - cam[i - 1].a) * (cam[i].R + cam[i - 1].R)) / 2, cam[i].y - cam[i - 1].y);
    if (acc >= 24) {
      lampade.push(i);
      acc = 0;
    }
  }
  return { cam, set, lampade };
}

// ---------------------------------------------------------------- il componente
export default function AlberoGira({ piani = PIANI, decorazioni, notte = false, posti: mostraPosti = null, mie, evidenziaMie = false, lettere, regali, giraDaSolo = false, interattivo = true, riduciMovimento = false, adatta = false, altezza, ritaglia, evidenzia = null, onTocca, registraComandi, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const prop = useRef({ piani, decorazioni, notte, mostraPosti, mie, evidenziaMie, lettere, regali, giraDaSolo, riduciMovimento, evidenzia, onTocca });
  const richiedi = useRef<() => void>(() => {});
  useEffect(() => {
    prop.current = { piani, decorazioni, notte, mostraPosti, mie, evidenziaMie, lettere, regali, giraDaSolo, riduciMovimento, evidenzia, onTocca };
    richiedi.current();
  }, [piani, decorazioni, notte, mostraPosti, mie, evidenziaMie, lettere, regali, giraDaSolo, riduciMovimento, evidenzia, onTocca]);

  const alto = ritaglia !== undefined ? Math.max(-SOPRA, BASE_Y - Math.max(0, ritaglia - 1) * PASSO - H - 30) : -SOPRA;

  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext("2d")!;
    let k = 1;
    let dpr = 1;
    const stato = { rot: 0.6, rotPrima: 0.6, vel: 0, giu: false, auto: true, mira: null as number | null };
    let ang: number[] = [];
    let vang: number[] = [];
    let raf = 0;
    let ultimo = 0;
    let cache: { piani: number; quanti: number; ps: Piano[]; slot: Posto[]; lett: Posto[]; sent: Sentiero[] } | null = null;
    // dove sono finite le cose all'ultimo disegno (per trovare il posto sotto il dito e i tocchi)
    const visti: { slot: { x: number; y: number; z: number }[]; fili: { x: number; y: number; z: number }[][]; regali: { x: number; y: number; z: number; w: number; h: number }[]; lettere: { x: number; y: number; z: number; w: number; h: number }[] } = { slot: [], fili: [], regali: [], lettere: [] };

    const geometria = () => {
      const { piani: n, decorazioni: d } = prop.current;
      const quanti = d?.palline.length ?? 0;
      if (!cache || cache.piani !== n || cache.quanti !== quanti) {
        const ps = pianiDi(n);
        const sent = d && n > 0 ? SPEC.map((s, i) => sentiero(ps, s, i % 2 ? 6 : 5, i % 2 === 1, 11 + i * 29)) : [];
        cache = { piani: n, quanti, ps, slot: n > 0 && quanti ? posti(ps, quanti) : [], lett: n > 1 ? postiLettere(ps) : [], sent };
        ang = new Array(quanti).fill(0);
        vang = new Array(quanti).fill(0);
      }
      return cache;
    };

    const misura = () => {
      const w = cv.clientWidth || 300;
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      k = w / LARGHEZZA;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(cv.clientHeight * dpr);
      richiedi.current();
    };

    // proiezione di un punto dell'albero (raggio R, angolo a, altezza y)
    const proietta = (R: number, a: number, y: number) => {
      const a2 = a + stato.rot;
      const z = Math.sin(a2);
      return { x: CX + R * Math.cos(a2), y: y + z * R * EL, z };
    };

    // ---- luci e tinsel
    const sezione = (s: Sentiero, dietro: boolean, fn: (a: number, b: number) => void) => {
      for (let i = 1; i < s.cam.length; i++) {
        const z = (Math.sin(s.cam[i].a + stato.rot) + Math.sin(s.cam[i - 1].a + stato.rot)) / 2;
        if (dietro ? z < 0 : z >= 0) fn(i - 1, i);
      }
    };
    const tratto = (s: Sentiero, P: { x: number; y: number }[], dietro: boolean, dx = 0, dy = 0) => {
      ctx.beginPath();
      sezione(s, dietro, (a, b) => {
        ctx.moveTo(P[a].x + dx, P[a].y + dy);
        ctx.lineTo(P[b].x + dx, P[b].y + dy);
      });
      ctx.stroke();
    };
    const posto = (s: Sentiero, P: { x: number; y: number }[], dietro: boolean, crema: string, forte: boolean, tinsel: boolean) => {
      ctx.lineCap = "round";
      if (forte) {
        // il filo dove cadrà: un alone largo e una linea piena e luminosa
        ctx.strokeStyle = "rgba(255,207,74,.38)";
        ctx.lineWidth = 12;
        tratto(s, P, dietro);
        ctx.strokeStyle = "#ffe48a";
        ctx.lineWidth = 4.2;
        tratto(s, P, dietro);
        return;
      }
      ctx.strokeStyle = crema;
      ctx.lineWidth = tinsel ? 2.4 : 1.7;
      ctx.setLineDash(tinsel ? [1.5, 6] : [4, 5]);
      tratto(s, P, dietro);
      ctx.setLineDash([]);
    };
    const disegnaLuci = (s: Sentiero, P: { x: number; y: number; z: number }[], colore: ColoreLuce | null | undefined, vediPosti: boolean, dietro: boolean, buio: boolean, crema: string, forte: boolean, evid = false, indiceFilo = 0) => {
      if (!colore) {
        if (vediPosti || forte) posto(s, P, dietro, crema, forte, false);
        return;
      }
      ctx.save();
      ctx.strokeStyle = evid ? "#000" : buio ? "#0b130d" : "#1c241d";
      ctx.lineWidth = evid ? 1.9 : 1.3;
      tratto(s, P, dietro);
      const fermoLuci = prop.current.riduciMovimento;
      const ms = performance.now();
      for (const [k, i] of s.lampade.entries()) {
        const hex = coloreLampadina(colore, k);
        const lum = luminosita(ms, k, indiceFilo, fermoLuci);
        const z = P[i].z;
        if (dietro ? z >= 0 : z < 0) continue;
        const sc = 0.85 + 0.15 * z;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = (buio ? 0.6 : 0.26) * (0.25 + 0.75 * lum);
        const sz = (buio ? 24 : 11) * sc;
        ctx.drawImage(alone(hex), P[i].x - sz / 2, P[i].y + 3 - sz / 2, sz, sz);
        ctx.restore();
        ctx.fillStyle = hex;
        ctx.strokeStyle = evid ? "#000" : "rgba(28,36,29,.6)";
        ctx.lineWidth = evid ? 1.1 : 0.6;
        ctx.save();
        ctx.globalAlpha = 0.55 + 0.45 * lum;
        ctx.beginPath();
        ctx.ellipse(P[i].x, P[i].y + 3, 2.7 * sc, 3.4 * sc, 0, 0, 7);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    };
    const disegnaTinsel = (s: Sentiero, P: { x: number; y: number; z: number }[], colore: ColoreTinsel | null | undefined, vediPosti: boolean, dietro: boolean, buio: boolean, crema: string, forte: boolean, evid = false) => {
      if (!colore) {
        if (vediPosti || forte) posto(s, P, dietro, crema, forte, true);
        return;
      }
      const hex = COLORI_TINSEL[colore];
      ctx.save();
      ctx.globalAlpha = buio ? 0.5 : 1;
      ctx.lineCap = "round";
      ctx.strokeStyle = evid ? "#000" : "rgba(0,0,0,.3)";
      ctx.lineWidth = evid ? 5.6 : 4.5;
      tratto(s, P, dietro, evid ? 0 : 0.6, evid ? 0 : 1.2);
      ctx.strokeStyle = hex;
      ctx.lineWidth = 3.4;
      tratto(s, P, dietro);
      const colori = [hex, "#00000055", "#ffffffcc"];
      ctx.lineWidth = 1.1;
      for (const c of [0, 1, 2] as const) {
        ctx.strokeStyle = colori[c];
        ctx.beginPath();
        for (const b of s.set) {
          if (b.c !== c) continue;
          const z = P[b.i].z;
          if (dietro ? z >= 0 : z < 0) continue;
          const cm = s.cam[b.i];
          const e = proietta(cm.R + b.dR, cm.a + b.da, cm.y + b.dy);
          ctx.moveTo(P[b.i].x, P[b.i].y);
          ctx.lineTo(e.x, e.y);
        }
        ctx.stroke();
      }
      ctx.restore();
    };

    const disegna = (ora: number) => {
      const { piani: n, decorazioni: d, notte: buio, mostraPosti: posti, mie, evidenziaMie: soloMie, lettere, regali, riduciMovimento: fermo, evidenzia: mira } = prop.current;
      const vP = posti === "tutti" || posti === "pallina";
      const vL = posti === "tutti" || posti === "luce";
      const vT = posti === "tutti" || posti === "tinsel";
      const vS = posti === "tutti" || posti === "stella";
      const g = geometria();
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, -alto * dpr * k);
      ctx.clearRect(0, alto, LARGHEZZA, ALTEZZA - alto);
      const crema = buio ? "#7d9a85" : "#f3e8cf";

      // il tappeto sotto l'albero (mattone, con la cucitura crema): è il suolo su cui stanno vaso e regali
      ctx.fillStyle = buio ? "#4a1c12" : "#9e3a24";
      ctx.beginPath();
      ctx.ellipse(CX, ALTEZZA - 18, 140, 17, 0, 0, 7);
      ctx.fill();
      ctx.strokeStyle = buio ? "rgba(160,190,170,.35)" : "rgba(243,232,207,.8)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.ellipse(CX, ALTEZZA - 18, 128, 13, 0, 0, 7);
      ctx.stroke();
      ctx.setLineDash([]);
      // i regali sotto l'albero (quelli dietro al vaso prima, quelli davanti dopo l'albero)
      const regaliPos = (regali ?? []).slice(0, 10).map((r, i) => {
        const a = i * 2.39996 + 0.5;
        const R = 94 + (i % 2) * 24;
        // appoggiati a terra: quelli davanti (z > 0) toccano il suolo più in basso della fine del vaso, quelli dietro più in alto (dietro al vaso)
        const p0 = proietta(R, a, 0);
        const pr = { x: p0.x, z: p0.z, y: ALTEZZA - 20 + p0.z * R * 0.14 };
        return { r, i, ...pr, sc: 0.85 + 0.15 * pr.z };
      });
      visti.regali = regaliPos.map((g) => ({ x: g.x, y: g.y - REGALO_S * 0.52 * g.sc, z: g.z, w: REGALO_S * g.sc, h: REGALO_S * 1.04 * g.sc }));
      for (const g of regaliPos.filter((g) => g.z < 0)) disegnaRegalo(ctx, g.r, g.x, g.y, REGALO_S * g.sc, buio);
      ctx.fillStyle = buio ? "#3b2c1a" : "#8a6b3f";
      ctx.fillRect(CX - 6, BASE_Y - 4, 12, 22);
      if (n === 0) {
        ctx.strokeStyle = "#8a6b3f";
        ctx.lineWidth = 3.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(CX, POT_Y);
        ctx.quadraticCurveTo(CX - 2, POT_Y - 22, CX + 3, POT_Y - 34);
        ctx.stroke();
        ctx.fillStyle = "#4f9a5a";
        ctx.beginPath();
        ctx.ellipse(CX - 8, POT_Y - 38, 11, 5, -0.5, 0, 7);
        ctx.fill();
        ctx.fillStyle = "#3f7d4a";
        ctx.beginPath();
        ctx.ellipse(CX + 14, POT_Y - 42, 11, 5, 0.5, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = buio ? "#e8e0c8" : "#fffdf6";
      ctx.beginPath();
      ctx.ellipse(CX, POT_Y, 46, 7, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = "#c93b14";
      ctx.beginPath();
      ctx.moveTo(CX - 44, POT_Y + 2);
      ctx.lineTo(CX + 44, POT_Y + 2);
      ctx.lineTo(CX + 39, POT_Y + 16);
      ctx.lineTo(CX - 39, POT_Y + 16);
      ctx.fill();
      ctx.fillStyle = "#e5481e";
      ctx.beginPath();
      ctx.moveTo(CX - 38, POT_Y + 16);
      ctx.lineTo(CX + 38, POT_Y + 16);
      ctx.lineTo(CX + 32, POT_Y + 42);
      ctx.lineTo(CX - 32, POT_Y + 42);
      ctx.fill();
      ctx.strokeStyle = "rgba(243,232,207,.85)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3.5]);
      for (const [yy, w] of [[24, 35], [33, 33]] as const) {
        ctx.beginPath();
        ctx.moveTo(CX - w, POT_Y + yy);
        ctx.lineTo(CX + w, POT_Y + yy);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // proiezioni (una volta per disegno)
      const Pf = g.sent.map((s) => s.cam.map((c) => proietta(c.R, c.a, c.y)));
      visti.fili = Pf;
      const sl = g.slot.map((p, i) => {
        const pr = proietta(p.Rb, p.th, p.y);
        const at = proietta(p.Rs, p.th, p.y - FILO);
        return { i, p, ...pr, ax: at.x, ay: at.y };
      });
      visti.slot = sl.map((s) => ({ x: s.x, y: s.y, z: s.z }));
      const lt = (lettere ?? []).slice(0, MAX_LETTERE).map((l, i) => {
        const p = g.lett[i];
        if (!p) return null;
        const pr = proietta(p.Rs + 4, p.th, p.y + 2);
        return { l, i, ...pr };
      });
      visti.lettere = lt.map((q) => (q ? { x: q.x, y: q.y, z: q.z, w: 30 * (0.88 + 0.12 * q.z) * Math.max(0.2, q.z), h: 21 * (0.88 + 0.12 * q.z) } : { x: -999, y: -999, z: -1, w: 0, h: 0 }));
      const STOFFE_LETTERE: Stoffa[] = ["crema", "senape", "rosa", "verde", "notte", "vermiglio"];
      const letterePass = (dietro: boolean) => {
        for (const q of lt) {
          if (!q || (dietro ? q.z >= 0 : q.z < 0)) continue;
          const sc = 0.88 + 0.12 * q.z;
          const W = 30 * sc;
          const Hh = 21 * sc;
          const rot = ((q.i * 37) % 100) / 100 - 0.5;
          ctx.save();
          // la busta segue la rotazione come le palline: più è di lato, più si restringe (e più è lontana, più è piccola)
          const fx = Math.max(0.2, q.z);
          ctx.translate(q.x, q.y);
          ctx.scale(fx, 1);
          ctx.rotate(rot * 0.5);
          // ombra e busta, infilate tra i rami (niente filo)
          ctx.fillStyle = "rgba(0,0,0,.28)";
          ctx.fillRect(-W / 2 + 1.5, -Hh / 2 + 2, W, Hh);
          ctx.fillStyle = "#f8efd8";
          ctx.strokeStyle = "#b59a6a";
          ctx.lineWidth = 0.9;
          ctx.fillRect(-W / 2, -Hh / 2, W, Hh);
          ctx.strokeRect(-W / 2, -Hh / 2, W, Hh);
          ctx.beginPath();
          ctx.moveTo(-W / 2, -Hh / 2);
          ctx.lineTo(0, Hh * 0.12);
          ctx.lineTo(W / 2, -Hh / 2);
          ctx.stroke();
          // la toppa col nome del destinatario sulla busta
          disegnaToppaNome(ctx, q.l.per, STOFFE_LETTERE[(q.l.per.length + q.i) % STOFFE_LETTERE.length], 0, Hh * 0.2, Hh * 0.52, W * 0.86);
          ctx.restore();
          // gli aghi davanti: la busta resta incastrata
          ctx.save();
          ciuffo(ctx, q.x - W * 0.5 * fx, q.y + Hh * 0.55, 1, sc, buio);
          ciuffo(ctx, q.x + W * 0.5 * fx, q.y + Hh * 0.5, -1, sc, buio);
          ciuffo(ctx, q.x + (rot > 0 ? -1 : 1) * W * 0.12 * fx, q.y + Hh * 0.58, rot > 0 ? 1 : -1, sc * 0.8, buio);
          ctx.restore();
        }
      };
      const luci = d?.luci ?? [];
      const tins = d?.tinsel ?? [];
      const filiPass = (dietro: boolean) => {
        g.sent.forEach((s, i) => {
          const luce = i % 2 === 0;
          const idx = i >> 1;
          if (!luce && idx >= TINSEL) return; // i fili di tinsel sono 4: gli ultimi due posti non esistono più
          const forte = !!mira && mira.tipo === (luce ? "luce" : "tinsel") && mira.indice === idx;
          const mia = !!(luce ? mie?.luci[idx] : mie?.tinsel[idx]);
          if (luce) disegnaLuci(s, Pf[i], luci[idx], vL, dietro, buio, crema, forte, soloMie && mia, idx);
          else disegnaTinsel(s, Pf[i], tins[idx], vT, dietro, buio, crema, forte, soloMie && mia);
        });
      };
      const pallinePass = (dietro: boolean) => {
        const lista = sl.filter((s) => (dietro ? s.z < 0 : s.z >= 0)).sort((a, b) => a.z - b.z);
        for (const s of lista) {
          const pal = d?.palline[s.i];
          const sc = 0.82 + 0.18 * s.z;
          const forte = !!mira && mira.tipo === "pallina" && mira.indice === s.i;
          if (pal) {
            const mia = !!mie?.palline[s.i];
            ctx.save();
            const sw = ang[s.i] ?? 0;
            const bx = s.x + Math.sin(sw) * 8 * sc;
            const by = s.y - (1 - Math.cos(sw)) * 3;
            // il filo dal fianco dell'albero al cappuccio
            ctx.strokeStyle = "rgba(243,232,207,.9)";
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(s.ax, s.ay);
            ctx.lineTo(bx, by - cimaDi(pal.forma) * RP * sc - RP * 0.45 * sc);
            ctx.stroke();
            ctx.fillStyle = "#c9a24f";
            ctx.beginPath();
            ctx.arc(s.ax, s.ay, 1.6, 0, 7);
            ctx.fill();
            disegnaPallina(ctx, pal, bx, by, RP * sc, { ora: fermo ? 1200 : ora, fase: s.i * 0.37, buio, filo: false, contorno: soloMie && mia });
            ctx.restore();
          } else if (vP || forte) {
            if (dietro) continue;
            ctx.strokeStyle = forte ? "#ffcf4a" : crema;
            ctx.lineWidth = forte ? 2.6 : 1.4;
            ctx.setLineDash(forte ? [] : [2.4, 2.4]);
            ctx.fillStyle = forte ? "rgba(255,207,74,.35)" : buio ? "rgba(255,255,255,.1)" : "rgba(243,232,207,.14)";
            ctx.beginPath();
            ctx.ellipse(s.x, s.y, (forte ? 9.5 : 6.4) * sc * Math.max(0.4, s.z), (forte ? 9.5 : 6.4) * sc, 0, 0, 7);
            ctx.fill();
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      };
      filiPass(true);
      pallinePass(true);
      letterePass(true);

      // ----- corpo: i piani, dal basso in alto
      const verdi = buio ? ["#16301d", "#122818"] : ["#3f7d4a", "#356e41"];
      for (let t = n - 1; t >= 0; t--) {
        const p = g.ps[t];
        const m = Math.max(7, Math.round((2 * Math.PI * p.r) / 22)); // festoni sull'orlo
        const orlo = (phi: number, sag: number) => `${CX + p.r * Math.cos(phi)} ${p.yb + EL * p.r * Math.sin(phi) + sag * Math.pow(Math.abs(Math.sin((m * (phi - stato.rot)) / 2)), 0.7)}`;
        let d2 = `M${CX} ${p.yb - H}C${CX + p.r * 0.25} ${p.yb - H * 0.55} ${CX + p.r * 0.8} ${p.yb - H * 0.25} ${CX + p.r} ${p.yb}`;
        const N = 48;
        for (let i = 1; i <= N; i++) d2 += `L${orlo((Math.PI * i) / N, 7)}`;
        d2 += `C${CX - p.r * 0.8} ${p.yb - H * 0.25} ${CX - p.r * 0.25} ${p.yb - H * 0.55} ${CX} ${p.yb - H}Z`;
        const pa = new Path2D(d2);
        const gr = ctx.createLinearGradient(CX - p.r, 0, CX + p.r, 0);
        gr.addColorStop(0, buio ? "#1a3822" : "#4f9558");
        gr.addColorStop(0.45, verdi[p.t % 2]);
        gr.addColorStop(1, buio ? "#0f2215" : "#2c5f37");
        ctx.fillStyle = gr;
        ctx.fill(pa);
        ctx.strokeStyle = buio ? "#0b160e" : "#2a5a34";
        ctx.lineWidth = 1.2;
        ctx.lineJoin = "round";
        ctx.stroke(pa);
        // cucitura: scorre con la rotazione
        let c2 = "";
        const rr = p.r * 0.9;
        for (let i = 0; i <= 40; i++) {
          const phi = (Math.PI * i) / 40;
          c2 += `${i ? "L" : "M"}${CX + rr * Math.cos(phi)} ${p.yb - H * 0.16 + EL * rr * Math.sin(phi)}`;
        }
        ctx.strokeStyle = buio ? "rgba(160,190,170,.3)" : "rgba(243,232,207,.7)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = -stato.rot * rr;
        ctx.stroke(new Path2D(c2));
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
      }

      for (const g of regaliPos.filter((g) => g.z >= 0)) disegnaRegalo(ctx, { ...g.r }, g.x, g.y, REGALO_S * g.sc, buio);
      filiPass(false);
      pallinePass(false);
      letterePass(false);

      // stella in cima
      if (n > 0) {
        const cy = g.ps[0].yb - H - 14;
        const forma = (r1: number, r2: number) => {
          const pa = new Path2D();
          for (let i = 0; i < 16; i++) {
            const a = (Math.PI * 2 * i) / 16 - Math.PI / 2;
            const r = i % 2 === 0 ? r1 : r2;
            if (i) pa.lineTo(CX + Math.cos(a) * r, cy + Math.sin(a) * r);
            else pa.moveTo(CX + Math.cos(a) * r, cy + Math.sin(a) * r);
          }
          pa.closePath();
          return pa;
        };
        if (vS && d) {
          ctx.strokeStyle = buio ? "#8fb299" : "#2a5a34";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([3, 3]);
          ctx.stroke(forma(20, 8));
          ctx.setLineDash([]);
        }
      }
    };

    // ---- movimento
    const passo = (dt: number) => {
      const { giraDaSolo: auto, riduciMovimento: fermo } = prop.current;
      if (stato.mira !== null) {
        // un passo dei tasti: morbido (a scatto con riduci movimento)
        stato.rot = fermo ? stato.mira : stato.rot + (stato.mira - stato.rot) * Math.min(1, dt * 9);
        if (Math.abs(stato.mira - stato.rot) < 0.002) {
          stato.rot = stato.mira;
          stato.mira = null;
        }
      } else if (!stato.giu) {
        if (!fermo && auto && stato.auto) stato.vel = 0.5 * dt;
        stato.rot += stato.vel;
        if (!(auto && stato.auto && !fermo)) stato.vel *= Math.pow(0.12, dt); // inerzia
        if (Math.abs(stato.vel) < 0.0002 || fermo) stato.vel = 0;
      }
      const omega = (stato.rot - stato.rotPrima) / Math.max(dt, 0.001); // rad/s
      stato.rotPrima = stato.rot;
      const g = cache;
      if (!g) return;
      // pendoli: la pallina si inclina all'indietro rispetto al moto (sta ferma per inerzia) e poi oscilla
      for (let i = 0; i < ang.length; i++) {
        if (fermo) {
          ang[i] = 0;
          vang[i] = 0;
          continue;
        }
        const p = g.slot[i];
        const vx = -p.Rb * Math.sin(p.th + stato.rot) * omega; // velocità della pallina sullo schermo
        const bersaglio = Math.max(-0.7, Math.min(0.7, -vx * 0.0045));
        vang[i] += ((bersaglio - ang[i]) * 38 - vang[i] * 1.8) * dt;
        ang[i] += vang[i] * dt;
        if (Math.abs(ang[i]) > 1) ang[i] = Math.sign(ang[i]);
      }
    };
    const attivo = () => {
      const { giraDaSolo: auto, decorazioni: d, riduciMovimento: fermo } = prop.current;
      if (stato.giu || stato.vel !== 0 || stato.mira !== null || (!fermo && auto && stato.auto)) return true;
      if (!fermo && ang.some((a, i) => Math.abs(a) > 0.003 || Math.abs(vang[i]) > 0.01)) return true;
      return !fermo && (!!d?.palline.some((p) => p?.colore === "olo") || !!d?.luci.some(Boolean)); // l'olografica cambia colore e le luci lampeggiano: la brina è ferma
    };
    const ciclo = (ora: number) => {
      raf = 0;
      const dt = Math.min(0.05, ultimo ? (ora - ultimo) / 1000 : 0.016);
      ultimo = ora;
      passo(dt);
      disegna(ora);
      if (attivo()) raf = requestAnimationFrame(ciclo);
      else ultimo = 0;
    };
    richiedi.current = () => {
      if (!raf) raf = requestAnimationFrame(ciclo);
    };

    const ro = new ResizeObserver(misura);
    ro.observe(cv);
    misura();

    // ---- coordinate del dito → coordinate dell'albero
    const logico = (cx: number, cy: number) => {
      const r = cv.getBoundingClientRect();
      return { x: ((cx - r.left) / r.width) * LARGHEZZA, y: ((cy - r.top) / r.height) * (ALTEZZA - alto) + alto };
    };
    const trova = (tipo: Tipo, cx: number, cy: number): number | null => {
      const p = logico(cx, cy);
      const d = prop.current.decorazioni;
      let meglio: number | null = null;
      let dist = tipo === "pallina" ? 40 : 34;
      if (tipo === "pallina") {
        visti.slot.forEach((s, i) => {
          if (s.z < 0 || d?.palline[i]) return;
          const dd = Math.hypot(s.x - p.x, s.y - p.y);
          if (dd < dist) {
            dist = dd;
            meglio = i;
          }
        });
      } else {
        const pari = tipo === "luce" ? 0 : 1;
        const arr = tipo === "luce" ? d?.luci : d?.tinsel;
        visti.fili.forEach((P, i) => {
          if (i % 2 !== pari || arr?.[i >> 1] || (pari === 1 && i >> 1 >= TINSEL)) return;
          for (const q of P) {
            if (q.z < 0) continue;
            const dd = Math.hypot(q.x - p.x, q.y - p.y);
            if (dd < dist) {
              dist = dd;
              meglio = i >> 1;
            }
          }
        });
      }
      return meglio;
    };
    // cosa c'è appeso sotto il dito (per toglierlo)
    const cosaTocchi = (cx: number, cy: number): Toccato | null => {
      const p = logico(cx, cy);
      const d = prop.current.decorazioni;
      let migliore: Toccato | null = null;
      // regali e lettere: ognuno ha la sua area precisa (solo i suoi contorni); se ce ne sono sovrapposti vince quello davanti
      let davanti = -Infinity;
      visti.regali.forEach((r, i) => {
        if (Math.abs(p.x - r.x) <= r.w / 2 && p.y >= r.y - r.h / 2 && p.y <= r.y + r.h / 2 && r.z > davanti) {
          davanti = r.z;
          migliore = { tipo: "regalo", indice: i };
        }
      });
      visti.lettere.forEach((r, i) => {
        if (r.z >= 0 && Math.abs(p.x - r.x) <= r.w / 2 && Math.abs(p.y - r.y) <= r.h / 2 && r.z + 0.5 > davanti) {
          davanti = r.z + 0.5; // le lettere stanno sull'albero, davanti ai regali sotto
          migliore = { tipo: "lettera", indice: i };
        }
      });
      if (migliore) return migliore;
      let dist = RP + 6;
      visti.slot.forEach((s, i) => {
        if (s.z < 0 || !d?.palline[i]) return;
        const dd = Math.hypot(s.x - p.x, s.y - p.y);
        if (dd < dist) {
          dist = dd;
          migliore = { tipo: "pallina", indice: i };
        }
      });
      if (migliore) return migliore;
      dist = 7;
      visti.fili.forEach((P, i) => {
        const luce = i % 2 === 0;
        if (!(luce ? d?.luci : d?.tinsel)?.[i >> 1]) return;
        for (const q of P) {
          if (q.z < 0) continue;
          const dd = Math.hypot(q.x - p.x, q.y - p.y);
          if (dd < dist) {
            dist = dd;
            migliore = { tipo: luce ? "luce" : "tinsel", indice: i >> 1 };
          }
        }
      });
      return migliore;
    };

    // ---- dito: la parte davanti dell'albero segue il dito (trascini a sinistra → si vede girare verso sinistra)
    let ultimoX = 0;
    let partenza = { x: 0, y: 0, t: 0, mosso: false };
    const giu = (e: PointerEvent) => {
      if (!interattivo) return;
      stato.giu = true;
      stato.auto = false;
      stato.mira = null;
      ultimoX = e.clientX;
      partenza = { x: e.clientX, y: e.clientY, t: performance.now(), mosso: false };
      stato.vel = 0;
      cv.setPointerCapture(e.pointerId);
      richiedi.current();
    };
    const muovi = (e: PointerEvent) => {
      if (!stato.giu) return;
      if (Math.hypot(e.clientX - partenza.x, e.clientY - partenza.y) > 6) partenza.mosso = true;
      const dr = -((e.clientX - ultimoX) / k) / 100; // 100 px dell'albero = 1 radiante
      ultimoX = e.clientX;
      stato.rot += dr;
      stato.vel = dr * 0.6;
      richiedi.current();
    };
    const su = (e: PointerEvent) => {
      const tocco = stato.giu && !partenza.mosso && performance.now() - partenza.t < 500 && e.type === "pointerup";
      stato.giu = false;
      if (tocco) {
        const c = cosaTocchi(e.clientX, e.clientY);
        if (c) prop.current.onTocca?.(c);
      }
      richiedi.current();
    };
    cv.addEventListener("pointerdown", giu);
    cv.addEventListener("pointermove", muovi);
    cv.addEventListener("pointerup", su);
    cv.addEventListener("pointercancel", su);

    const ruota = (delta: number) => {
      stato.auto = false;
      stato.mira = (stato.mira ?? stato.rot) + delta;
      richiedi.current();
    };
    const tasti = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") ruota(-Math.PI / 4);
      else if (e.key === "ArrowRight") ruota(Math.PI / 4);
      else return;
      e.preventDefault();
    };
    cv.addEventListener("keydown", tasti);

    // ---- scuotere il telefono
    const dondola = (forza: number) => {
      if (prop.current.riduciMovimento) return;
      for (let i = 0; i < vang.length; i++) vang[i] += (Math.random() - 0.5) * 2 * forza * (0.6 + Math.random() * 0.8);
      richiedi.current();
    };
    const scuoti = (e: DeviceMotionEvent) => {
      const a = e.acceleration ?? e.accelerationIncludingGravity;
      if (!a) return;
      const f = Math.hypot(a.x ?? 0, a.y ?? 0);
      if (f > 3) dondola(Math.min(10, f * 0.5));
    };
    window.addEventListener("devicemotion", scuoti);
    registraComandi?.({
      dondola: () => dondola(8),
      gira: (r) => {
        stato.auto = false;
        stato.rot = r;
        richiedi.current();
      },
      ruota,
      trova,
      rot: () => stato.rot,
    });

    richiedi.current();
    void document.fonts?.ready.then(() => richiedi.current());
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("devicemotion", scuoti);
      cv.removeEventListener("pointerdown", giu);
      cv.removeEventListener("pointermove", muovi);
      cv.removeEventListener("pointerup", su);
      cv.removeEventListener("pointercancel", su);
      cv.removeEventListener("keydown", tasti);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alto, interattivo]);

  const stile = adatta ? { height: altezza ?? "100%", width: "auto", flexShrink: 0 } : { width: "100%" };
  return (
    <canvas
      ref={ref}
      className={className}
      tabIndex={interattivo ? 0 : -1}
      style={{ ...stile, aspectRatio: `${LARGHEZZA} / ${ALTEZZA - alto}`, display: "block", touchAction: "pan-y", cursor: interattivo ? "grab" : "default" }}
      role="img"
      aria-label="Albero del gruppo: trascina per girarlo, oppure usa le frecce"
    />
  );
}
