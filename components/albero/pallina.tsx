"use client";

// Le palline disegnate su canvas (stessa grafica nell'albero, nello scatolone e nel catalogo).
import { useEffect, useRef } from "react";
import { COLORI_PALLINE, type FormaPallina, type Pallina } from "@/lib/albero";

const stella = (n: number, e: number, i: number) =>
  Array.from({ length: n * 2 }, (_, k) => {
    const a = (Math.PI * k) / n - Math.PI / 2;
    const r = k % 2 === 0 ? e : i;
    return `${k ? "L" : "M"}${(Math.cos(a) * r).toFixed(3)} ${(Math.sin(a) * r).toFixed(3)}`;
  }).join("") + "Z";

// forme a raggio 1, centrate nell'origine
const DISEGNI: Record<FormaPallina, string> = {
  tonda: "M0 -1A1 1 0 1 1 0 1A1 1 0 1 1 0 -1Z",
  goccia: "M0 -1.2C.55 -.5 1 -.1 1 .35A1 1 0 0 1 -1 .35C-1 -.1 -.55 -.5 0 -1.2Z",
  stella: stella(8, 1.25, 0.55),
  cuore: "M0 1C-1.6 -.1 -.9 -1.1 0 -.35C.9 -1.1 1.6 -.1 0 1Z",
  campana: "M-.35 -.9h.7C.7 -.5 .8 .3 1.05 .75h-2.1C-.8 .3 -.7 -.5 -.35 -.9Z",
  rombo: "M0 -1.3L.85 0L0 1.3L-.85 0Z",
  fiocco: "", // fatto di linee (vedi sotto)
  ghiacciolo: "M-.5 -1Q0 -1.3 .5 -1L0 1.4Z",
  pigna: "M0 -1.1C.85 -.9 .95 .5 0 1.2C-.95 .5 -.85 -.9 0 -1.1Z",
};
const CIMA: Record<FormaPallina, number> = { tonda: 1, goccia: 1.2, stella: 1.25, cuore: 0.7, campana: 0.9, rombo: 1.3, fiocco: 1, ghiacciolo: 1.2, pigna: 1.1 };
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

export function coloreDi(p: Pallina, ora = 0, fase = 0) {
  if (p.colore === "olo") return `hsl(${((ora / 14 + fase * 90) % 360).toFixed(0)} 85% 72%)`;
  if (p.colore === "luminosa") return "#ffe27a";
  return COLORI_PALLINE[p.colore];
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
  const colore = coloreDi(p, ora, fase);
  const luminosa = p.colore === "luminosa";
  ctx.save();
  if (luminosa) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = buio ? 1 : 0.6;
    const s = r * (buio ? 6 : 4);
    ctx.drawImage(alone("#ffd45a"), x - s / 2, y - s / 2, s, s);
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.globalAlpha = buio && !luminosa ? 0.5 : 1;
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
      ctx.globalAlpha = buio && !luminosa ? 0.5 : 1;
    }
    ctx.fillStyle = "#c9a24f";
    ctx.fillRect(x - r * 0.3, top - r * 0.32, r * 0.6, r * 0.34);
  }
  ctx.translate(x, y);
  ctx.scale(r, r);
  const path = paths()[p.forma];
  if (p.forma === "fiocco") {
    if (contorno) {
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 0.56;
      ctx.lineCap = "round";
      ctx.stroke(path);
    }
    ctx.strokeStyle = colore;
    ctx.lineWidth = 0.3;
    ctx.lineCap = "round";
    ctx.stroke(path);
    ctx.fillStyle = colore;
    ctx.beginPath();
    ctx.arc(0, 0, 0.3, 0, 7);
    ctx.fill();
  } else {
    ctx.fillStyle = colore;
    ctx.fill(path);
    // il contorno nero (le mie cose, quando le evidenzio) è un po' più spesso di quello normale
    ctx.strokeStyle = contorno ? "#000" : "rgba(0,0,0,.22)";
    ctx.lineWidth = contorno ? 0.24 : 0.07;
    ctx.stroke(path);
    if (p.forma === "pigna") {
      ctx.strokeStyle = "rgba(0,0,0,.3)";
      ctx.lineWidth = 0.09;
      ctx.beginPath();
      for (const yy of [-0.5, 0, 0.5]) {
        ctx.moveTo(-0.6, yy + 0.2);
        ctx.lineTo(0, yy - 0.15);
        ctx.lineTo(0.6, yy + 0.2);
      }
      ctx.stroke();
    }
    // riflesso
    ctx.fillStyle = "rgba(255,255,255,.55)";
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
