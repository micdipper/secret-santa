"use client";

// Le palline disegnate su canvas (stessa grafica nell'albero, nello scatolone e nel catalogo).
import { useEffect, useRef } from "react";
import { FINITURE, type FormaPallina, type MotivoPallina, type Pallina } from "@/lib/albero";

// forme a raggio 1, centrate nell'origine (per ora: rotonda, goccia, ghiacciolo, pigna; il fiocco di neve è speciale)
const DISEGNI: Record<FormaPallina, string> = {
  tonda: "M0 -1A1 1 0 1 1 0 1A1 1 0 1 1 0 -1Z",
  goccia: "M0 -1.2C.55 -.5 1 -.1 1 .35A1 1 0 0 1 -1 .35C-1 -.1 -.55 -.5 0 -1.2Z",
  ghiacciolo: "M-.5 -1Q0 -1.3 .5 -1L0 1.4Z",
  pigna: "M0 -1.1C.85 -.9 .95 .5 0 1.2C-.95 .5 -.85 -.9 0 -1.1Z",
  fiocco: "", // fatto di linee (vedi sotto)
};
const CIMA: Record<FormaPallina, number> = { tonda: 1, goccia: 1.2, fiocco: 1, ghiacciolo: 1.2, pigna: 1.1 };
const FIOCCO = (() => {
  let d = "";
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k;
    const c = Math.cos(a);
    const s = Math.sin(a);
    d += `M0 0L${c} ${s}`;
    // due rametti per braccio
    d += `M${c * 0.55} ${s * 0.55}L${Math.cos(a + 0.7) * 0.9} ${Math.sin(a + 0.7) * 0.9}M${c * 0.55} ${s * 0.55}L${Math.cos(a - 0.7) * 0.9} ${Math.sin(a - 0.7) * 0.9}`;
  }
  return d;
})();

let cache: Record<string, Path2D> | null = null;
function paths() {
  if (!cache) {
    cache = {};
    for (const [k, d] of Object.entries(DISEGNI)) cache[k] = new Path2D(k === "fiocco" ? FIOCCO : d);
  }
  return cache;
}

export const cimaDi = (f: FormaPallina) => CIMA[f];

// ---- i motivi, semplici (ispirati alle palline vere: pois, righe, spirale a girandola, rete, stelline, squame, quadri)
// Si disegnano nel colore d'accento, ritagliati dentro la forma. Coordinate della forma (raggio 1).
const stellina = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.28, y - r * 0.28);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x + r * 0.28, y + r * 0.28);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.28, y + r * 0.28);
  ctx.lineTo(x - r, y);
  ctx.lineTo(x - r * 0.28, y - r * 0.28);
  ctx.closePath();
  ctx.fill();
};
function motivo(ctx: CanvasRenderingContext2D, m: MotivoPallina, col: string) {
  ctx.fillStyle = col;
  ctx.strokeStyle = col;
  ctx.lineCap = "butt";
  if (m === "rete") {
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    for (let t = -2; t <= 2; t += 0.55) {
      ctx.moveTo(t, -2);
      ctx.lineTo(t + 4, 2);
      ctx.moveTo(t, -2);
      ctx.lineTo(t - 4, 2);
    }
    ctx.stroke();
  } else if (m === "stelline") {
    [[-0.42, -0.4], [0.4, -0.3], [0, 0.12], [-0.4, 0.55], [0.42, 0.55]].forEach(([x, y]) => stellina(ctx, x, y, 0.19));
  } else if (m === "squame") {
    ctx.lineWidth = 0.07;
    for (let j = 0; j < 6; j++) {
      const y = -1.1 + j * 0.42;
      for (let x = -1.6 + (j % 2) * 0.3; x < 1.8; x += 0.6) {
        ctx.beginPath();
        ctx.arc(x, y, 0.3, 0, Math.PI);
        ctx.stroke();
      }
    }
  }
}

// piccole scintille che si accendono e si spengono (olografica e brina): l'effetto «particellare»
const SCINTILLE: [number, number][] = [[-0.5, -0.3], [0.3, -0.55], [0.55, 0.15], [-0.2, 0.4], [0.05, -0.1], [-0.55, 0.55], [0.4, 0.65]];
function scintille(ctx: CanvasRenderingContext2D, ora: number, fase: number) {
  ctx.fillStyle = "rgba(255,255,255,.95)";
  SCINTILLE.forEach(([x, y], k) => {
    const lampo = Math.max(0, Math.sin(ora / 260 + fase * 3 + k * 1.9));
    if (lampo > 0.05) stellina(ctx, x, y, 0.2 * lampo);
  });
}

// colore (o sfumatura) di fondo di una pallina: finitura normale, metallizzata (oro, argento) o speciale
const ORO = "#e4b43a";
function fondo(ctx: CanvasRenderingContext2D, p: Pallina, ora: number, fase: number): CanvasGradient | string {
  if (p.colore === "olo") {
    // l'olografia dei capelli del personaggio (rosa, azzurro, viola, giallo, verde): cangiante, le bande scorrono
    const cols = ["#ff4fae", "#2fb8ff", "#8a5cff", "#ffc92e", "#1fd69a"];
    const off = ((ora / 2600 + fase * 0.3) % 1) * 2;
    const g = ctx.createLinearGradient(-3 + off, -3, 3 + off, 3);
    for (let rip = 0; rip < 3; rip++) cols.forEach((c, i) => g.addColorStop(Math.min(1, (rip + i / cols.length) / 3), c));
    return g;
  }
  if (p.colore === "brina") {
    // ghiaccio cangiante: bianco, azzurro e lilla pallidi che scorrono piano
    const cols = ["#ffffff", "#cfe8ff", "#e6dcff", "#d6f5ff", "#ffffff"];
    const off = ((ora / 3200 + fase * 0.3) % 1) * 2;
    const g = ctx.createLinearGradient(-3 + off, -3, 3 + off, 3);
    for (let rip = 0; rip < 3; rip++) cols.forEach((c, i) => g.addColorStop(Math.min(1, (rip + i / cols.length) / 3), c));
    return g;
  }
  if (p.colore === "neon") {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.2);
    g.addColorStop(0, "#ffd6f7");
    g.addColorStop(0.5, "#ff6be3");
    g.addColorStop(1, "#ff2bd6");
    return g;
  }
  const base = FINITURE[p.colore].base;
  if (base === ORO) {
    // la pallina dorata è metallizzata
    const g = ctx.createLinearGradient(-0.8, -0.9, 0.8, 0.9);
    g.addColorStop(0, "#f6dc8a");
    g.addColorStop(0.5, ORO);
    g.addColorStop(1, "#b98a1e");
    return g;
  }
  return base;
}

// alone morbido (luci, stella, palline illuminate)
const aloni: Record<string, HTMLCanvasElement> = {};
export function alone(colore: string) {
  if (aloni[colore]) return aloni[colore];
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, colore);
  g.addColorStop(0.3, colore + "99");
  g.addColorStop(1, colore + "00");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return (aloni[colore] = c);
}

// Disegna una pallina con centro (x, y) e raggio r. Se `appesa`, anche il filo e il cappuccio sopra.
export function disegnaPallina(ctx: CanvasRenderingContext2D, p: Pallina, x: number, y: number, r: number, { appesa = true, ora = 0, fase = 0, buio = false, filo = true, contorno = false }: { appesa?: boolean; ora?: number; fase?: number; buio?: boolean; filo?: boolean; contorno?: boolean } = {}) {
  // la brina è FERMA (non fa ridisegnare l'albero): scintille e sfumatura in un momento fisso
  if (p.colore === "brina") ora = 900;
  const neon = p.colore === "neon";
  ctx.save();
  if (neon) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = buio ? 1 : 0.6;
    const s = r * (buio ? 6 : 4);
    ctx.drawImage(alone("#ff2bd6"), x - s / 2, y - s / 2, s, s);
    ctx.globalCompositeOperation = "source-over";
  }
  // olografica, brina e fiocco: un alone leggero e freddo (molto meno del neon)
  const lucida = p.colore === "olo" || p.colore === "brina" || p.forma === "fiocco";
  if (lucida) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = buio ? 0.6 : 0.28;
    const s = r * 3;
    ctx.drawImage(alone(p.colore === "olo" ? "#e2d4ff" : "#d6eeff"), x - s / 2, y - s / 2, s, s);
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.globalAlpha = buio && !neon && !lucida ? 0.5 : 1;
  if (appesa) {
    const top = y - CIMA[p.forma] * r;
    if (filo) {
      ctx.strokeStyle = "#f3e8cf";
      ctx.globalAlpha *= 0.8;
      ctx.lineWidth = Math.max(0.6, r * 0.07);
      ctx.beginPath();
      ctx.moveTo(x, top - r * 0.55);
      ctx.lineTo(x, top);
      ctx.stroke();
      ctx.globalAlpha = buio && !neon && !lucida ? 0.5 : 1;
    }
    ctx.fillStyle = "#c9a24f";
    ctx.fillRect(x - r * 0.3, top - r * 0.32, r * 0.6, r * 0.34);
  }
  ctx.translate(x, y);
  ctx.scale(r, r);
  const path = paths()[p.forma];
  if (p.forma === "fiocco") {
    // il fiocco di neve è sempre brina: ghiaccio chiaro con un contorno azzurro per staccarsi dal fondo
    ctx.lineCap = "round";
    ctx.strokeStyle = contorno ? "#000" : "#8fb4cf";
    ctx.lineWidth = contorno ? 0.4 : 0.42;
    ctx.stroke(path);
    ctx.strokeStyle = "#f4faff";
    ctx.lineWidth = 0.3;
    ctx.stroke(path);
    ctx.fillStyle = "#f4faff";
    ctx.beginPath();
    ctx.arc(0, 0, 0.3, 0, 7);
    ctx.fill();
  } else {
    ctx.fillStyle = fondo(ctx, p, ora, fase);
    ctx.fill(path);
    // il motivo: nel colore d'accento (le speciali non ce l'hanno, tranne la brina che ha i suoi cristalli)
    ctx.save();
    ctx.clip(path);
    if (p.colore === "brina") {
      ctx.strokeStyle = "rgba(255,255,255,.95)";
      ctx.lineWidth = 0.06;
      ctx.lineCap = "round";
      for (const [cx, cy, k] of [[-0.35, -0.2, 0.38], [0.4, 0.28, 0.32], [0.02, 0.75, 0.24]]) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(k, k);
        ctx.lineWidth = 0.06 / k;
        ctx.stroke(paths().fiocco);
        ctx.restore();
      }
      // gelo: un bordo chiaro dentro la forma e qualche puntino di brina
      ctx.strokeStyle = "rgba(120,170,215,.55)";
      ctx.lineWidth = 0.1;
      ctx.stroke(path);
      ctx.fillStyle = "rgba(255,255,255,.9)";
      for (const [x, y, k] of [[-0.6, 0.1, 0.05], [0.65, -0.2, 0.06], [0.2, 0.9, 0.05], [-0.3, -0.75, 0.06], [0.5, 0.55, 0.04]]) {
        ctx.beginPath();
        ctx.arc(x, y, k, 0, 7);
        ctx.fill();
      }
      scintille(ctx, ora, fase);
    } else if (p.colore === "olo") {
      scintille(ctx, ora, fase);
    } else if (p.colore !== "neon" && p.motivo && p.motivo !== "tinta" && FINITURE[p.colore].accento) {
      motivo(ctx, p.motivo, FINITURE[p.colore].accento!);
    }
    ctx.restore();
    // il contorno nero (le mie cose, quando le evidenzio) è un po' più spesso di quello normale
    ctx.strokeStyle = contorno ? "#000" : "rgba(0,0,0,.22)";
    ctx.lineWidth = contorno ? 0.16 : 0.07;
    ctx.stroke(path);
    // riflesso
    ctx.fillStyle = "rgba(255,255,255,.5)";
    ctx.beginPath();
    ctx.ellipse(-0.35, -0.3, 0.2, 0.36, 0.5, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

// Una pallina da mettere in una pagina (catalogo, scatolone). `dimensione` in pixel.
export function PallinaCanvas({ p, dimensione = 48, appesa = true, sfondo, className }: { p: Pallina; dimensione?: number; appesa?: boolean; sfondo?: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    c.width = dimensione * dpr;
    c.height = dimensione * dpr;
    const ctx = c.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, dimensione, dimensione);
    if (sfondo) {
      ctx.fillStyle = sfondo;
      ctx.beginPath();
      ctx.roundRect(0, 0, dimensione, dimensione, 12);
      ctx.fill();
    }
    const r = dimensione * 0.27;
    disegnaPallina(ctx, p, dimensione / 2, dimensione * 0.56, r, { appesa, ora: p.colore === "olo" ? 1200 : 0 });
  }, [p, dimensione, appesa, sfondo]);
  return <canvas ref={ref} style={{ width: dimensione, height: dimensione }} className={className} aria-hidden="true" />;
}
