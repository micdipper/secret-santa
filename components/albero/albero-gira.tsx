"use client";

// L'albero del gruppo: grafica 2D di feltro che SIMULA il 3D.
// Il corpo ruota (i festoni degli orli e le cuciture scorrono), palline, luci e tinsel girano attorno all'albero:
// davanti sono più grandi, dietro spariscono. Si gira col dito; scuotendo il telefono (o girando) le palline dondolano.
// Un solo canvas, disegnato solo quando qualcosa si muove.
import { useEffect, useRef } from "react";
import { COLORI_LUCI, COLORI_TINSEL, PIANI, type ColoreLuce, type ColoreTinsel, type Pallina } from "@/lib/albero";
import { alone, disegnaPallina } from "./pallina";

export const LARGHEZZA = 300;
export const ALTEZZA = 366;
export const SOPRA = 36; // spazio sopra la cima per la stella
const CX = 150;
const BASE_Y = 304;
const POT_Y = 318;
const H = 58; // altezza di un piano
const PASSO = 38;
const EL = 0.1; // quanto si vede dall'alto (ellissi più o meno schiacciate)
const L = 15; // lunghezza del filo delle palline
const RP = 8; // raggio delle palline

export type Comandi = { dondola: () => void; gira: (rad: number) => void };
export type Decorazioni = { palline: (Pallina | null)[]; luci: (ColoreLuce | null)[]; tinsel: (ColoreTinsel | null)[] };

export type Props = {
  piani?: number; // 0 = appena piantato … 7 = finito
  decorazioni?: Decorazioni;
  notte?: boolean;
  mostraPosti?: boolean;
  stella?: boolean;
  giraDaSolo?: boolean;
  interattivo?: boolean;
  ritaglia?: number; // inquadra solo la parte alta quanto serve a un albero di N piani (miniature)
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

function casuale(seme: number) {
  let a = seme >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- geometria fissa
type Posto = { t: number; th: number; R: number; y: number };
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
      out.push({ t: ti, th: k * 2.39996 + ti * 1.3, R: p.r * (1 - f) + 7 + 0.5 * (p.r / H) * L, y: p.yb - f * H });
    }
  });
  return out;
}

type Filo = { y0: number; y1: number; fase: number; verso: 1 | -1 };
function fili(quanti: number, verso: 1 | -1, fase0: number): Filo[] {
  const tutti: Filo[] = [
    { y0: 0.03, y1: 0.6, fase: fase0, verso },
    { y0: 0.46, y1: 0.97, fase: fase0 + 2.2, verso },
    { y0: 0.18, y1: 0.7, fase: fase0 + 3.3, verso },
    { y0: 0.36, y1: 0.88, fase: fase0 + 5.0, verso },
  ];
  // con 4 fili: due più lunghi e due a metà, così non si accavallano tutti
  return quanti >= 4 ? [tutti[0], tutti[1], tutti[2], tutti[3]] : tutti.slice(0, quanti);
}
type Campione = { y: number; a: number; R: number };
type Setola = { i: number; dR: number; da: number; dy: number; c: 0 | 1 | 2 };
type Sentiero = { cam: Campione[]; set: Setola[] };
function sentiero(ps: Piano[], f: Filo, passoPx: number, extra: number, setole: boolean, seme: number): Sentiero {
  const yBasso = ps[ps.length - 1].yb - 6;
  const yAlto = ps[0].yb - H + 26;
  const y0 = yBasso + (yAlto - yBasso) * f.y0;
  const y1 = yBasso + (yAlto - yBasso) * f.y1;
  const cam: Campione[] = [];
  const passo = 2.6;
  const n = Math.ceil(Math.abs(y1 - y0) / (passo * 0.35)) + 1;
  for (let i = 0; i < n; i++) {
    const y = y0 + ((y1 - y0) * i) / (n - 1);
    cam.push({ y, a: f.fase + f.verso * passoPx * (yBasso - y) * Math.PI * 2, R: raggioOrli(ps, y) + extra });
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
  return { cam, set };
}

// ---------------------------------------------------------------- il componente
export default function AlberoGira({ piani = PIANI, decorazioni, notte = false, mostraPosti = true, stella = false, giraDaSolo = false, interattivo = true, ritaglia, registraComandi, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const prop = useRef({ piani, decorazioni, notte, mostraPosti, stella, giraDaSolo });
  const richiedi = useRef<() => void>(() => {});
  useEffect(() => {
    prop.current = { piani, decorazioni, notte, mostraPosti, stella, giraDaSolo };
    richiedi.current();
  }, [piani, decorazioni, notte, mostraPosti, stella, giraDaSolo]);

  const alto = ritaglia !== undefined ? Math.max(-SOPRA, BASE_Y - Math.max(0, ritaglia - 1) * PASSO - H - 30) : -SOPRA;

  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext("2d")!;
    let k = 1;
    let dpr = 1;
    const stato = { rot: 0.6, vel: 0, giu: false, auto: true };
    let ang: number[] = [];
    let vang: number[] = [];
    let vxPrima: number[] = [];
    let raf = 0;
    let ultimo = 0;
    let cache: { piani: number; quanti: number; ps: Piano[]; slot: Posto[]; luci: Sentiero[]; tins: Sentiero[] } | null = null;

    const geometria = () => {
      const { piani: n, decorazioni: d } = prop.current;
      const quanti = d?.palline.length ?? 0;
      if (!cache || cache.piani !== n || cache.quanti !== quanti) {
        const ps = pianiDi(n);
        const lu = d && n > 0 ? fili(d.luci.length, 1, 0.4).map((f, i) => sentiero(ps, f, 0.55 / 60, 5, false, 11 + i)) : [];
        const ti = d && n > 0 ? fili(d.tinsel.length, -1, 1.1).map((f, i) => sentiero(ps, f, 0.42 / 60, 6, true, 977 + i * 31)) : [];
        cache = { piani: n, quanti, ps, slot: n > 0 && quanti ? posti(ps, quanti) : [], luci: lu, tins: ti };
        ang = new Array(quanti).fill(0);
        vang = new Array(quanti).fill(0);
        vxPrima = new Array(quanti).fill(0);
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

    const disegna = (ora: number) => {
      const { piani: n, decorazioni: d, notte: buio, mostraPosti: vediPosti, stella: conStella } = prop.current;
      const g = geometria();
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, -alto * dpr * k);
      ctx.clearRect(0, alto, LARGHEZZA, ALTEZZA - alto);
      const crema = buio ? "#7d9a85" : "#f3e8cf";

      // suolo, tronco, vaso
      ctx.fillStyle = buio ? "#1b3324" : "#fbf6ea";
      ctx.beginPath();
      ctx.ellipse(CX, ALTEZZA - 12, 118, 11, 0, 0, 7);
      ctx.fill();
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

      // ----- decorazioni DIETRO (nascoste dal corpo, si vedono solo ai bordi)
      const luci = d?.luci ?? [];
      const tins = d?.tinsel ?? [];
      const filiPass = (dietro: boolean) => {
        g.luci.forEach((s, i) => disegnaLuci(s, luci[i], vediPosti, dietro, buio, crema));
        g.tins.forEach((s, i) => disegnaTinsel(s, tins[i], vediPosti, dietro, buio, crema));
      };
      const sporgi = g.slot.map((p, i) => {
        const pr = proietta(p.R, p.th, p.y);
        return { i, p, ...pr };
      });
      const pallinePass = (dietro: boolean) => {
        const lista = sporgi.filter((s) => (dietro ? s.z < 0 : s.z >= 0)).sort((a, b) => a.z - b.z);
        for (const s of lista) {
          const pal = d?.palline[s.i];
          const sc = 0.82 + 0.18 * s.z;
          if (pal) {
            const sw = ang[s.i] ?? 0;
            disegnaPallina(ctx, pal, s.x + Math.sin(sw) * L * sc, s.y + Math.cos(sw) * L * sc, RP * sc, { ora, fase: s.i * 0.37, buio });
          } else if (vediPosti && !dietro) {
            ctx.strokeStyle = crema;
            ctx.lineWidth = 1.4;
            ctx.setLineDash([2.4, 2.4]);
            ctx.fillStyle = buio ? "rgba(255,255,255,.1)" : "rgba(243,232,207,.14)";
            ctx.beginPath();
            ctx.ellipse(s.x, s.y + L * sc, 6.2 * sc * Math.max(0.35, s.z), 6.2 * sc, 0, 0, 7);
            ctx.fill();
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      };
      filiPass(true);
      pallinePass(true);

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
        const base = verdi[p.t % 2];
        gr.addColorStop(0, buio ? "#1a3822" : "#4f9558");
        gr.addColorStop(0.45, base);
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

      // ----- decorazioni DAVANTI
      filiPass(false);
      pallinePass(false);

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
        if (conStella) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = buio ? 1 : 0.55;
          const s = buio ? 150 : 80;
          ctx.drawImage(alone("#ffd45a"), CX - s / 2, cy - s / 2, s, s);
          ctx.restore();
          ctx.fillStyle = "#ffd45a";
          ctx.strokeStyle = "#e9a81c";
          ctx.lineWidth = 1.6;
          const pa = forma(22, 9);
          ctx.fill(pa);
          ctx.stroke(pa);
          ctx.fillStyle = "#fff7c8";
          ctx.beginPath();
          ctx.arc(CX, cy, 5.5, 0, 7);
          ctx.fill();
        } else if (vediPosti && d) {
          ctx.strokeStyle = buio ? "#8fb299" : "#2a5a34";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([3, 3]);
          ctx.stroke(forma(20, 8));
          ctx.setLineDash([]);
        }
      }
    };

    // ---- luci: filo scuro + lampadine con alone
    const sezione = (s: Sentiero, dietro: boolean, fn: (a: number, b: number) => void) => {
      for (let i = 1; i < s.cam.length; i++) {
        const z = (Math.sin(s.cam[i].a + stato.rot) + Math.sin(s.cam[i - 1].a + stato.rot)) / 2;
        if (dietro ? z < 0 : z >= 0) fn(i - 1, i);
      }
    };
    const disegnaLuci = (s: Sentiero, colore: ColoreLuce | null | undefined, vediPosti: boolean, dietro: boolean, buio: boolean, crema: string) => {
      const P = s.cam.map((c) => proietta(c.R, c.a, c.y));
      if (!colore) {
        if (!vediPosti) return;
        ctx.strokeStyle = crema;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        sezione(s, dietro, (a, b) => {
          ctx.moveTo(P[a].x, P[a].y);
          ctx.lineTo(P[b].x, P[b].y);
        });
        ctx.stroke();
        ctx.setLineDash([]);
        return;
      }
      ctx.strokeStyle = buio ? "#0b130d" : "#1c241d";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      sezione(s, dietro, (a, b) => {
        ctx.moveTo(P[a].x, P[a].y);
        ctx.lineTo(P[b].x, P[b].y);
      });
      ctx.stroke();
      // una lampadina ogni ~15 px di filo
      let acc = 0;
      const hex = COLORI_LUCI[colore];
      for (let i = 1; i < s.cam.length; i++) {
        acc += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y) / 0.7;
        if (acc < 15) continue;
        acc = 0;
        const z = P[i].z;
        if (dietro ? z >= 0 : z < 0) continue;
        const sc = 0.85 + 0.15 * z;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = buio ? 0.95 : 0.4;
        const sz = (buio ? 30 : 13) * sc;
        ctx.drawImage(alone(hex), P[i].x - sz / 2, P[i].y + 3 - sz / 2, sz, sz);
        ctx.restore();
        ctx.fillStyle = hex;
        ctx.strokeStyle = "rgba(28,36,29,.6)";
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.ellipse(P[i].x, P[i].y + 3, 2.7 * sc, 3.4 * sc, 0, 0, 7);
        ctx.fill();
        ctx.stroke();
      }
    };
    // ---- tinsel: anima e tante setole
    const disegnaTinsel = (s: Sentiero, colore: ColoreTinsel | null | undefined, vediPosti: boolean, dietro: boolean, buio: boolean, crema: string) => {
      const P = s.cam.map((c) => proietta(c.R, c.a, c.y));
      if (!colore) {
        if (!vediPosti) return;
        ctx.strokeStyle = crema;
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.setLineDash([1.5, 6]);
        ctx.beginPath();
        sezione(s, dietro, (a, b) => {
          ctx.moveTo(P[a].x, P[a].y);
          ctx.lineTo(P[b].x, P[b].y);
        });
        ctx.stroke();
        ctx.setLineDash([]);
        return;
      }
      const hex = COLORI_TINSEL[colore];
      const dim = buio ? 0.5 : 1;
      ctx.save();
      ctx.globalAlpha = dim;
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(0,0,0,.3)";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      sezione(s, dietro, (a, b) => {
        ctx.moveTo(P[a].x + 0.6, P[a].y + 1.2);
        ctx.lineTo(P[b].x + 0.6, P[b].y + 1.2);
      });
      ctx.stroke();
      ctx.strokeStyle = hex;
      ctx.filter = "none";
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      sezione(s, dietro, (a, b) => {
        ctx.moveTo(P[a].x, P[a].y);
        ctx.lineTo(P[b].x, P[b].y);
      });
      ctx.stroke();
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

    // ---- movimento
    const passo = (dt: number, ora: number) => {
      const { giraDaSolo: auto } = prop.current;
      if (!stato.giu) {
        if (auto && stato.auto) stato.vel = 0.5 * dt;
        stato.rot += stato.vel;
        if (!(auto && stato.auto)) stato.vel *= Math.pow(0.12, dt); // inerzia
        if (Math.abs(stato.vel) < 0.0002) stato.vel = 0;
      }
      const g = cache;
      if (!g) return;
      // pendoli: la molla riporta la pallina giù; girando l'albero (accelerazione del punto d'attacco) dondola
      for (let i = 0; i < ang.length; i++) {
        const p = g.slot[i];
        const vx = -p.R * Math.sin(p.th + stato.rot) * (stato.vel / Math.max(dt, 0.001));
        const ax = vx - vxPrima[i];
        vxPrima[i] = vx;
        vang[i] += (-ang[i] * 30 - vang[i] * 1.6) * dt - ax * 0.0012;
        ang[i] += vang[i] * dt;
        if (Math.abs(ang[i]) > 1) ang[i] = Math.sign(ang[i]);
      }
      void ora;
    };
    const attivo = () => {
      const { giraDaSolo: auto, decorazioni: d } = prop.current;
      if (stato.giu || stato.vel !== 0 || (auto && stato.auto)) return true;
      if (ang.some((a, i) => Math.abs(a) > 0.003 || Math.abs(vang[i]) > 0.01)) return true;
      return !!d?.palline.some((p) => p?.colore === "olo"); // l'olografica cambia colore
    };
    const ciclo = (ora: number) => {
      raf = 0;
      const dt = Math.min(0.05, ultimo ? (ora - ultimo) / 1000 : 0.016);
      ultimo = ora;
      passo(dt, ora);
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

    // ---- dito
    let ultimoX = 0;
    const giu = (e: PointerEvent) => {
      if (!interattivo) return;
      stato.giu = true;
      stato.auto = false;
      ultimoX = e.clientX;
      stato.vel = 0;
      cv.setPointerCapture(e.pointerId);
      richiedi.current();
    };
    const muovi = (e: PointerEvent) => {
      if (!stato.giu) return;
      const dx = ((e.clientX - ultimoX) / k) / 100; // 100 px dell'albero = 1 radiante
      ultimoX = e.clientX;
      stato.rot += dx;
      stato.vel = dx * 0.6;
      richiedi.current();
    };
    const su = () => {
      stato.giu = false;
      richiedi.current();
    };
    cv.addEventListener("pointerdown", giu);
    cv.addEventListener("pointermove", muovi);
    cv.addEventListener("pointerup", su);
    cv.addEventListener("pointercancel", su);

    // ---- scuotere il telefono
    const dondola = (forza: number) => {
      for (let i = 0; i < vang.length; i++) vang[i] += (Math.random() - 0.5) * 2 * forza * (0.6 + Math.random() * 0.8);
      richiedi.current();
    };
    const scuoti = (e: DeviceMotionEvent) => {
      const a = e.acceleration ?? e.accelerationIncludingGravity;
      if (!a) return;
      const f = Math.hypot(a.x ?? 0, a.y ?? 0);
      if (f > 3) dondola(Math.min(8, f * 0.35));
    };
    window.addEventListener("devicemotion", scuoti);
    registraComandi?.({ dondola: () => dondola(6), gira: (r) => { stato.auto = false; stato.rot = r; richiedi.current(); } });

    richiedi.current();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("devicemotion", scuoti);
      cv.removeEventListener("pointerdown", giu);
      cv.removeEventListener("pointermove", muovi);
      cv.removeEventListener("pointerup", su);
      cv.removeEventListener("pointercancel", su);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alto, interattivo]);

  return <canvas ref={ref} className={className} style={{ width: "100%", aspectRatio: `${LARGHEZZA} / ${ALTEZZA - alto}`, display: "block", touchAction: "pan-y", cursor: interattivo ? "grab" : "default" }} role="img" aria-label="Albero del gruppo: trascina per girarlo" />;
}
