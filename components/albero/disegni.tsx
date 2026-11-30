// Disegni dell'albero del gruppo (BOZZA grafica: serve a farli approvare prima di costruire il 3D).
// Tutto in SVG nostro, stile feltro con cuciture tratteggiate. Un solo viewBox (300 × 360) per tutti gli alberi,
// così alberi di taglie diverse si confrontano alla stessa scala.
import type { CSSProperties, ReactNode } from "react";

export const LARGHEZZA = 300;
export const ALTEZZA = 360;
export const SOPRA = 36; // spazio sopra l'albero per la stella
const CX = 150;
const BASE_Y = 304; // fondo del piano più basso
const POT_Y = 318; // bordo del vaso
const ALTEZZA_PIANO = 58;
const PASSO = 38; // quanto si sovrappongono i piani

export type Taglia = { nome: string; palline: number; luci: number; tinsel: number; piani: number };
// Gli slot seguono le annaffiate ricevute (10 annaffiate = 1 slot pallina), non le persone del gruppo.
export const TAGLIE = {
  minuscolo: { nome: "Minuscolo", palline: 6, luci: 2, tinsel: 2, piani: 3 },
  piccolo: { nome: "Piccolo", palline: 10, luci: 2, tinsel: 2, piani: 4 },
  medio: { nome: "Medio", palline: 20, luci: 2, tinsel: 2, piani: 5 },
  grande: { nome: "Grande", palline: 40, luci: 4, tinsel: 4, piani: 7 },
} satisfies Record<string, Taglia>;

export const COLORI_PALLINE = { vermiglio: "#e5481e", senape: "#e9a81c", rosa: "#f4a9c4", crema: "#f3e8cf", azzurro: "#7fb8d8" } as const;
export const COLORI_LUCI = { verde: "#5fd16a", rosso: "#ff4b3a", oro: "#ffcf4a", bianco: "#fffbe8" } as const;
export const COLORI_TINSEL = { rosso: "#e5481e", verde: "#7bd36a", argento: "#d7dde3", oro: "#f0c24a" } as const;
export type ColorePallina = keyof typeof COLORI_PALLINE;
export type ColoreLuce = keyof typeof COLORI_LUCI;
export type ColoreTinsel = keyof typeof COLORI_TINSEL;
export type FormaPallina = "tonda" | "goccia" | "stella" | "cuore" | "campana";
export type Pallina = { forma: FormaPallina; colore: ColorePallina | "olo" | "luminosa" };
export const FORME: FormaPallina[] = ["tonda", "goccia", "stella", "cuore", "campana"];

// Da mettere UNA volta nella pagina: gradienti e aloni usati da tutti i disegni.
export function DefsAlbero() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        <linearGradient id="alb-olo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff9ad1" />
          <stop offset=".3" stopColor="#8fe3ff" />
          <stop offset=".55" stopColor="#fff39a" />
          <stop offset=".8" stopColor="#c9a4ff" />
          <stop offset="1" stopColor="#ff9ad1" />
        </linearGradient>
        <radialGradient id="alb-alone">
          <stop offset="0" stopColor="#fff7c8" stopOpacity=".95" />
          <stop offset=".45" stopColor="#ffd45a" stopOpacity=".45" />
          <stop offset="1" stopColor="#ffd45a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="alb-neve" cx=".5" cy=".4" r=".7">
          <stop offset="0" stopColor="#fffdf6" />
          <stop offset="1" stopColor="#e9dfc6" />
        </radialGradient>
      </defs>
    </svg>
  );
}

// ---------------------------------------------------------------- geometria
type Piano = { t: number; w: number; yb: number; yt: number; ombra: boolean };

function piani(n: number): Piano[] {
  return Array.from({ length: n }, (_, t) => {
    const yb = BASE_Y - (n - 1 - t) * PASSO;
    return { t, w: 28 + t * 13, yb, yt: yb - ALTEZZA_PIANO, ombra: t % 2 === 1 };
  });
}

// mezza larghezza del piano all'altezza y (la curva dei fianchi)
function mezza(p: Piano, y: number) {
  const f = Math.min(1, Math.max(0, (y - p.yt) / ALTEZZA_PIANO));
  return p.w * Math.pow(f, 0.85);
}

function tracciatoPiano(p: Piano) {
  const { w, yb, yt } = p;
  const h = ALTEZZA_PIANO;
  const m = Math.max(3, Math.round(w / 11));
  let d = `M${CX} ${yt} C${CX + w * 0.25} ${yb - h * 0.55} ${CX + w * 0.8} ${yb - h * 0.25} ${CX + w} ${yb}`;
  const passo = (2 * w) / m;
  for (let k = 0; k < m; k++) {
    const x1 = CX + w - passo * (k + 1);
    d += ` Q${x1 + passo / 2} ${yb + 8} ${x1} ${yb}`;
  }
  d += ` C${CX - w * 0.8} ${yb - h * 0.25} ${CX - w * 0.25} ${yb - h * 0.55} ${CX} ${yt}Z`;
  return d;
}

export function slotPalline(n: number, quante: number) {
  const ps = piani(n);
  const somma = ps.reduce((s, p) => s + p.w, 0);
  const conti = ps.map((p) => Math.floor((quante * p.w) / somma));
  let resto = quante - conti.reduce((s, c) => s + c, 0);
  for (let t = n - 1; resto > 0; t = t === 0 ? n - 1 : t - 1, resto--) conti[t]++;
  const punti: { x: number; y: number }[] = [];
  ps.forEach((p, i) => {
    const c = conti[i];
    const riga2 = Math.ceil(c / 2);
    const righe = [
      { y: p.yb - 8, k: riga2 },
      { y: p.yb - 28, k: c - riga2 },
    ];
    righe.forEach(({ y, k }, r) => {
      const u = mezza(p, y) * 0.8;
      for (let j = 0; j < k; j++) punti.push({ x: CX - u + (2 * u * (j + 0.5)) / k + (r ? 0 : 0), y });
    });
  });
  return punti;
}

function pianiPer(n: number, quanti: number, spostamento: number) {
  const visti = new Set<number>();
  return Array.from({ length: quanti }, (_, s) => {
    let t = Math.min(n - 1, Math.max(1, Math.round(((s + 0.5) / quanti) * (n - 1) + spostamento)));
    while (visti.has(t) && t < n - 1) t++;
    visti.add(t);
    return t;
  });
}

// festone di luci: curva che pende da un lato all'altro del piano
function festone(p: Piano, quota: number) {
  const y = p.yt + ALTEZZA_PIANO * quota;
  const u = mezza(p, y) * 0.86;
  return { x0: CX - u, x1: CX + u, y, cedimento: 14 };
}
function puntoFestone(f: ReturnType<typeof festone>, s: number) {
  const x = f.x0 + (f.x1 - f.x0) * s;
  const y = f.y + 2 * f.cedimento * s * (1 - s) * 1; // curva quadratica (controllo a metà cedimento ×2)
  return { x, y };
}

// ---------------------------------------------------------------- pezzi
function Cappuccio({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <>
      <path d={`M${x} ${y - r}v${-r * 0.45}`} stroke="#f3e8cf" strokeOpacity=".75" strokeWidth="1" fill="none" />
      <rect x={x - r * 0.32} y={y - r * 1.2} width={r * 0.64} height={r * 0.4} rx="1" fill="#c9a24f" />
    </>
  );
}

// Una pallina. (x, y) è il centro; r il raggio. `cucita` aggiunge il filo tratteggiato (solo se grande).
export function PallinaSvg({ x, y, r, p, cucita = false, spenta = false }: { x: number; y: number; r: number; p: Pallina; cucita?: boolean; spenta?: boolean }) {
  const fill = p.colore === "olo" ? "url(#alb-olo)" : p.colore === "luminosa" ? "#ffe27a" : COLORI_PALLINE[p.colore];
  const scuro = p.colore === "crema" || p.colore === "luminosa" || p.colore === "olo" ? "#7a5b1d" : "#000";
  const forma = (() => {
    switch (p.forma) {
      case "goccia":
        return <path d={`M${x} ${y - r * 1.05}C${x + r * 0.5} ${y - r * 0.4} ${x + r * 0.95} ${y - r * 0.1} ${x + r * 0.95} ${y + r * 0.3}A${r * 0.95} ${r * 0.95} 0 0 1 ${x - r * 0.95} ${y + r * 0.3}C${x - r * 0.95} ${y - r * 0.1} ${x - r * 0.5} ${y - r * 0.4} ${x} ${y - r * 1.05}Z`} fill={fill} />;
      case "stella": {
        const pts = Array.from({ length: 16 }, (_, i) => {
          const a = (Math.PI * 2 * i) / 16 - Math.PI / 2;
          const rr = i % 2 === 0 ? r * 1.15 : r * 0.55;
          return `${x + Math.cos(a) * rr},${y + Math.sin(a) * rr}`;
        }).join(" ");
        return <polygon points={pts} fill={fill} strokeLinejoin="round" stroke={fill} strokeWidth={r * 0.1} />;
      }
      case "cuore":
        return <path d={`M${x} ${y + r}C${x - r * 1.6} ${y - r * 0.1} ${x - r * 0.9} ${y - r * 1.1} ${x} ${y - r * 0.35}C${x + r * 0.9} ${y - r * 1.1} ${x + r * 1.6} ${y - r * 0.1} ${x} ${y + r}Z`} fill={fill} />;
      case "campana":
        return <path d={`M${x - r * 0.35} ${y - r * 0.9}h${r * 0.7}C${x + r * 0.7} ${y - r * 0.5} ${x + r * 0.8} ${y + r * 0.3} ${x + r * 1.05} ${y + r * 0.75}h${-r * 2.1}C${x - r * 0.8} ${y + r * 0.3} ${x - r * 0.7} ${y - r * 0.5} ${x - r * 0.35} ${y - r * 0.9}Z`} fill={fill} />;
      default:
        return <circle cx={x} cy={y} r={r} fill={fill} />;
    }
  })();
  return (
    <g opacity={spenta ? 0.4 : 1}>
      {p.colore === "luminosa" && <circle cx={x} cy={y} r={r * 3.2} fill="url(#alb-alone)" />}
      {forma}
      <ellipse cx={x - r * 0.35} cy={y - r * 0.3} rx={r * 0.28} ry={r * 0.45} transform={`rotate(30 ${x - r * 0.35} ${y - r * 0.3})`} fill="#fff" opacity=".55" />
      <circle cx={x} cy={y} r={r * 0.62} fill="none" stroke={scuro} strokeOpacity={cucita ? 0.35 : 0} strokeWidth="1" strokeDasharray="3 3" />
      <Cappuccio x={x} y={y} r={r} />
    </g>
  );
}

function Lampadina({ x, y, colore, notte }: { x: number; y: number; colore: ColoreLuce; notte: boolean }) {
  return (
    <g>
      <circle cx={x} cy={y} r={notte ? 8 : 5.5} fill={COLORI_LUCI[colore]} opacity={notte ? 0.22 : 0.2} />
      <ellipse cx={x} cy={y} rx="2.8" ry="3.4" fill={COLORI_LUCI[colore]} stroke="#1c241d" strokeOpacity=".6" strokeWidth=".6" />
    </g>
  );
}

function Tinsel({ d, colore, notte }: { d: string; colore: ColoreTinsel; notte: boolean }) {
  const c = COLORI_TINSEL[colore];
  return (
    <g opacity={notte ? 0.55 : 1}>
      <path d={d} fill="none" stroke="#000" strokeOpacity=".25" strokeWidth="8" strokeLinecap="round" transform="translate(0 1.5)" />
      <path d={d} fill="none" stroke={c} strokeWidth="7" strokeLinecap="round" />
      <path d={d} fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="1.5 4" />
    </g>
  );
}

// ---------------------------------------------------------------- l'albero
export type StatoAlbero = {
  palline?: (Pallina | null)[]; // una per slot (null = slot vuoto)
  luci?: (ColoreLuce | null)[];
  tinsel?: (ColoreTinsel | null)[];
};

export function Vaso({ notte = false }: { notte?: boolean }) {
  return (
    <g>
      <ellipse cx={CX} cy={ALTEZZA - 6} rx="118" ry="11" fill={notte ? "#1b3324" : "url(#alb-neve)"} />
      <rect x={CX - 6} y={BASE_Y - 4} width="12" height="22" fill={notte ? "#3b2c1a" : "#8a6b3f"} />
      <ellipse cx={CX} cy={POT_Y} rx="46" ry="7" fill={notte ? "#e8e0c8" : "#fffdf6"} opacity={notte ? 0.8 : 1} />
      <path d={`M${CX - 44} ${POT_Y + 2}h88l-5 14h-78z`} fill="#c93b14" />
      <path d={`M${CX - 38} ${POT_Y + 16}h76l-6 26h-64z`} fill="#e5481e" />
      <path d={`M${CX - 35} ${POT_Y + 24}h70`} stroke="#f3e8cf" strokeWidth="1.6" strokeDasharray="4 3.5" opacity=".85" />
      <path d={`M${CX - 33} ${POT_Y + 33}h66`} stroke="#f3e8cf" strokeWidth="1.6" strokeDasharray="4 3.5" opacity=".85" />
      <path d={`M${CX - 40} ${POT_Y + 8}h80`} stroke="#f3e8cf" strokeWidth="1.2" strokeDasharray="4 3.5" opacity=".6" />
    </g>
  );
}

export function Albero({
  piani: n,
  taglia,
  stato,
  notte = false,
  stella = false,
  mostraSlot = true,
  className,
  style,
  ritaglia = false,
}: {
  ritaglia?: boolean | number; // alberi piccoli: inquadra solo la parte che serve (un numero = come se avesse quei piani)
  piani: number; // 0 = appena piantato
  taglia?: Taglia; // se c'è, mostra gli slot (palline, luci, tinsel)
  stato?: StatoAlbero;
  notte?: boolean;
  stella?: boolean;
  mostraSlot?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const ps = piani(n);
  const verdi = notte ? ["#16301d", "#122818"] : ["#3f7d4a", "#356e41"];
  const filo = notte ? "#6c9a76" : "#f3e8cf";
  const slot = taglia && n > 0 ? slotPalline(n, taglia.palline) : [];
  const tLuci = taglia && n > 0 ? pianiPer(n, taglia.luci, 0) : [];
  const tTins = taglia && n > 0 ? pianiPer(n, taglia.tinsel, 0.6) : [];
  const apice = ps[0];
  const ref = typeof ritaglia === "number" ? ritaglia : n;
  const alto = ritaglia ? Math.max(-SOPRA, BASE_Y - Math.max(0, ref - 1) * PASSO - ALTEZZA_PIANO - 70) : -SOPRA;
  return (
    <svg viewBox={`0 ${alto} ${LARGHEZZA} ${ALTEZZA - alto}`} className={className} style={style} role="img" aria-label="Albero del gruppo">
      <Vaso notte={notte} />
      {n === 0 && (
        <g>
          <path d={`M${CX} ${POT_Y} q-2 -22 3 -34`} stroke="#8a6b3f" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d={`M${CX + 2} ${POT_Y - 30} q-16 -2 -20 -16 q16 -2 20 16z`} fill="#4f9a5a" />
          <path d={`M${CX + 3} ${POT_Y - 34} q14 -4 22 -18 q-18 -2 -22 18z`} fill="#3f7d4a" />
        </g>
      )}
      {[...ps].reverse().map((p) => (
        <g key={p.t}>
          <path d={tracciatoPiano(p)} fill={verdi[p.ombra ? 1 : 0]} stroke={notte ? "#0b160e" : "#2a5a34"} strokeWidth="1.2" strokeLinejoin="round" />
          <path d={tracciatoPiano(p)} fill="none" stroke={filo} strokeOpacity={notte ? 0.25 : 0.55} strokeWidth="1.5" strokeDasharray="4 4" transform={`translate(${CX} ${p.yb - ALTEZZA_PIANO * 0.5}) scale(.88) translate(${-CX} ${-(p.yb - ALTEZZA_PIANO * 0.5)})`} />
        </g>
      ))}
      {/* tinsel (sull'orlo dei piani) */}
      {taglia &&
        n > 0 &&
        tTins.map((t, i) => {
          const p = ps[t];
          const u = mezza(p, p.yb - 6) * 0.95;
          const d = `M${CX - u} ${p.yb - 12} C${CX - u / 2} ${p.yb + 4} ${CX + u / 4} ${p.yb - 24} ${CX + u} ${p.yb - 6}`;
          const c = stato?.tinsel?.[i];
          return c ? (
            <Tinsel key={`t${i}`} d={d} colore={c} notte={notte} />
          ) : mostraSlot ? (
            <path key={`t${i}`} d={d} fill="none" stroke={notte ? "#8fb299" : "#f3e8cf"} strokeOpacity=".85" strokeWidth="2.4" strokeDasharray="2 5" strokeLinecap="round" />
          ) : null;
        })}
      {/* luci (festoni a metà piano) */}
      {taglia &&
        n > 0 &&
        tLuci.map((t, i) => {
          const f = festone(ps[t], 0.5);
          const c = stato?.luci?.[i];
          const d = `M${f.x0} ${f.y} Q${(f.x0 + f.x1) / 2} ${f.y + f.cedimento * 2} ${f.x1} ${f.y}`;
          const lampade = Array.from({ length: 7 }, (_, k) => puntoFestone(f, (k + 0.7) / 7.4));
          return c ? (
            <g key={`l${i}`}>
              <path d={d} fill="none" stroke="#1c241d" strokeOpacity=".7" strokeWidth="1.2" />
              {lampade.map((q, k) => (
                <Lampadina key={k} x={q.x} y={q.y + 3} colore={c} notte={notte} />
              ))}
            </g>
          ) : mostraSlot ? (
            <g key={`l${i}`}>
              <path d={d} fill="none" stroke={notte ? "#8fb299" : "#f3e8cf"} strokeOpacity=".85" strokeWidth="1.4" />
              {lampade.map((q, k) => (
                <circle key={k} cx={q.x} cy={q.y + 3} r="3" fill="none" stroke={notte ? "#8fb299" : "#f3e8cf"} strokeWidth="1.3" strokeDasharray="1.6 1.6" />
              ))}
            </g>
          ) : null;
        })}
      {/* palline */}
      {slot.map((q, i) => {
        const b = stato?.palline?.[i];
        return b ? (
          <PallinaSvg key={i} x={q.x} y={q.y} r={7} p={b} spenta={notte && b.colore !== "luminosa"} />
        ) : mostraSlot ? (
          <circle key={i} cx={q.x} cy={q.y} r="6.2" fill={notte ? "#ffffff" : "#f3e8cf"} fillOpacity=".12" stroke={notte ? "#8fb299" : "#f3e8cf"} strokeWidth="1.4" strokeDasharray="2.4 2.4" />
        ) : null;
      })}
      {stella && apice && <StellaCima x={CX} y={apice.yt + 2} notte={notte} />}
      {mostraSlot && !stella && apice && taglia && <polygon points={Array.from({ length: 16 }, (_, i) => { const a = (Math.PI * 2 * i) / 16 - Math.PI / 2; const rr = i % 2 === 0 ? 20 : 8; return `${CX + Math.cos(a) * rr},${apice.yt - 16 + Math.sin(a) * rr}`; }).join(" ")} fill="none" stroke={notte ? "#8fb299" : "#2a5a34"} strokeWidth="1.6" strokeDasharray="3 3" strokeLinejoin="round" />}
    </svg>
  );
}

// La stella luminosa in cima (dono di chi ha perso di più: non di consolazione, meritato)
export function StellaCima({ x, y, notte }: { x: number; y: number; notte: boolean }) {
  const pts = Array.from({ length: 16 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 16 - Math.PI / 2;
    const rr = i % 2 === 0 ? 22 : 9;
    return `${x + Math.cos(a) * rr},${y - 18 + Math.sin(a) * rr}`;
  }).join(" ");
  return (
    <g>
      <circle cx={x} cy={y - 18} r={notte ? 60 : 38} fill="url(#alb-alone)" />
      <polygon points={pts} fill="#ffd45a" stroke="#e9a81c" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx={x} cy={y - 18} r="5.500" fill="#fff7c8" />
    </g>
  );
}

// ---------------------------------------------------------------- annaffiatoio
export function Annaffiatoio({ className, gocce = true }: { className?: string; gocce?: boolean }) {
  return (
    <svg viewBox="0 0 150 110" className={className} aria-hidden="true">
      <g transform="rotate(-18 60 60)">
        <path d="M96 52 C112 46 118 34 124 22 l8 4 c-4 16 -12 34 -30 42z" fill="#e9a81c" stroke="#b97f0b" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M122 14l14 8-4 10-14-8z" fill="#c9890f" stroke="#b97f0b" strokeWidth="1.4" />
        <path d="M32 40 C14 38 12 66 34 70" fill="none" stroke="#e5481e" strokeWidth="7" strokeLinecap="round" />
        <path d="M30 28 C48 20 76 20 98 30 L94 88 C74 96 48 96 34 88z" fill="#f1e4c8" stroke="#b59a6a" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M37 40 C54 34 74 34 90 40" fill="none" stroke="#e5481e" strokeWidth="1.6" strokeDasharray="4 3.5" />
        <path d="M37 78 C54 84 74 84 91 78" fill="none" stroke="#e5481e" strokeWidth="1.6" strokeDasharray="4 3.5" />
        <path d="M63 52l3.500 7.500 8 .5 -6 5 2 8 -7.500 -4 -7.500 4 2 -8 -6 -5 8 -.5z" fill="#e5481e" />
      </g>
      {gocce && (
        <g fill="#4f9dc9">
          <path d="M120 54c3 5 5 8 5 11a5 5 0 0 1 -10 0c0-3 2-6 5-11z" />
          <path d="M132 70c2.500 4 4 6.500 4 9a4 4 0 0 1 -8 0c0-2.500 1.500-5 4-9z" opacity=".85" />
          <path d="M112 78c2 3.500 3.500 5.500 3.500 7.500a3.500 3.500 0 0 1 -7 0c0-2 1.500-4 3.500-7.500z" opacity=".7" />
        </g>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- scatolone "per natale"
const KRAFT = "#cdb48a";
const KRAFT_SCURO = "#a98f62";
const KRAFT_CHIARO = "#e0cba3";

export function ScatoloneChiuso({ className, taglio = 0, aperto = false }: { className?: string; taglio?: number; aperto?: boolean }) {
  // taglio 0..1: quanto scotch è già tagliato (la parte tagliata si arriccia)
  const y = 62 + taglio * 78;
  return (
    <svg viewBox="0 0 280 230" className={className} role="img" aria-label="Scatolone chiuso con scritto per natale">
      <ellipse cx="140" cy="214" rx="118" ry="10" fill="#000" opacity=".25" />
      <path d="M30 70 L140 44 L250 70 L250 190 L140 214 L30 190z" fill={KRAFT} stroke={KRAFT_SCURO} strokeWidth="2" strokeLinejoin="round" />
      <path d="M30 70 L140 96 L140 214 L30 190z" fill={KRAFT} />
      <path d="M140 96 L250 70 L250 190 L140 214z" fill="#bfa579" />
      {aperto ? (
        <g strokeLinejoin="round" stroke={KRAFT_SCURO} strokeWidth="2">
          <path d="M30 70 L140 44 L250 70 L140 96z" fill="#5d4a2a" />
          <path d="M30 70 L140 96 L128 40 L16 18z" fill={KRAFT_CHIARO} />
          <path d="M250 70 L140 96 L152 40 L264 18z" fill="#d3bb90" />
        </g>
      ) : (
        <>
          <path d="M30 70 L140 44 L250 70 L140 96z" fill={KRAFT_CHIARO} stroke={KRAFT_SCURO} strokeWidth="2" strokeLinejoin="round" />
          <path d="M140 44 L140 96" stroke={KRAFT_SCURO} strokeWidth="1.4" strokeDasharray="3 3" />
        </>
      )}
      {/* scotch */}
      <path d="M128 49 L152 49 L152 101 L128 101z" transform="translate(0 0)" fill="none" />
      {!aperto && <path d="M126 52 L154 46 L154 98 L126 104z" fill="#f4e7b8" opacity=".92" stroke="#c9a24f" strokeWidth="1" />}
      {!aperto && <path d={`M128 ${y} l24 -5`} stroke="#e5481e" strokeWidth="2" strokeDasharray="3 3" />}
      {aperto && <path d="M128 98 q-4 8 -12 8 M152 98 q4 8 12 8" fill="none" stroke="#c9a24f" strokeWidth="5" strokeLinecap="round" />}
      {!aperto && <path d="M126 104 L154 98 L154 205 L126 212z" fill="#f4e7b8" opacity=".9" stroke="#c9a24f" strokeWidth="1" />}
      {/* scritta a mano */}
      <g transform="rotate(-6 70 150) translate(8 0) scale(.92)">
        <text x="40" y="146" fontSize="23" fill="#1c241d" style={{ fontFamily: "var(--font-basteleur), Georgia, serif" }}>per</text>
        <text x="40" y="172" fontSize="26" fill="#e5481e" style={{ fontFamily: "var(--font-basteleur), Georgia, serif" }}>natale</text>
        <path d="M40 178 q22 -6 52 0" stroke="#e5481e" strokeWidth="2.200" fill="none" strokeLinecap="round" />
      </g>
      <path d="M205 140l3 8 8 .5 -6.500 5 2.500 8 -7 -4.500 -7 4.500 2.500 -8 -6.500 -5 8 -.5z" fill="#e9a81c" />
    </svg>
  );
}

// Visto dall'alto, aperto: scomparti di cartone con dentro le cose.
export function ScatoloneAperto({ className, extra = true }: { className?: string; extra?: boolean }) {
  return (
    <svg viewBox="0 0 300 250" className={className} role="img" aria-label="Scatolone aperto con gli scomparti">
      <ellipse cx="150" cy="236" rx="128" ry="9" fill="#000" opacity=".25" />
      {/* falde aperte */}
      <path d="M30 40 L60 6 L240 6 L270 40z" fill={KRAFT_CHIARO} stroke={KRAFT_SCURO} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M270 40 L292 60 L292 190 L270 210z" fill="#bfa579" stroke={KRAFT_SCURO} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M30 40 L8 60 L8 190 L30 210z" fill="#bfa579" stroke={KRAFT_SCURO} strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="30" y="40" width="240" height="170" rx="6" fill="#8d7449" stroke={KRAFT_SCURO} strokeWidth="2" />
      {/* divisori */}
      <rect x="36" y="46" width="228" height="158" rx="3" fill="#7a6339" />
      <path d="M150 46 V204 M36 125 H264" stroke={KRAFT} strokeWidth="6" strokeLinecap="round" />
      {/* palline */}
      <PallinaSvg x={74} y={92} r={16} p={{ forma: "tonda", colore: "vermiglio" }} cucita />
      <PallinaSvg x={116} y={84} r={16} p={{ forma: "stella", colore: "senape" }} cucita />
      {/* luce */}
      <g>
        <path d="M172 98 q28 22 62 -2" fill="none" stroke="#1c241d" strokeWidth="1.600" />
        {[0, 1, 2, 3, 4].map((k) => (
          <Lampadina key={k} x={176 + k * 14} y={104 + Math.sin((k / 4) * Math.PI) * 10} colore="rosso" notte={false} />
        ))}
      </g>
      {/* tinsel arrotolato */}
      <g>
        <ellipse cx="82" cy="170" rx="34" ry="19" fill="none" stroke={COLORI_TINSEL.verde} strokeWidth="9" />
        <ellipse cx="82" cy="170" rx="34" ry="19" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2.400" strokeDasharray="1.5 4" />
        <ellipse cx="82" cy="170" rx="20" ry="10" fill="none" stroke={COLORI_TINSEL.verde} strokeWidth="7" />
      </g>
      {/* scomparto sorprese */}
      {extra ? (
        <g>
          <rect x="166" y="138" width="86" height="56" rx="8" fill="none" stroke="#f3e8cf" strokeOpacity=".7" strokeWidth="2" strokeDasharray="5 5" />
          <path d="M209 150l4 9 10 .6 -8 6 3 10 -9 -5.500 -9 5.500 3 -10 -8 -6 10 -.6z" fill="#f3e8cf" opacity=".55" />
        </g>
      ) : null}
    </svg>
  );
}

// ---------------------------------------------------------------- tasselli del catalogo
export function Campione({ children, nome, nota }: { children: ReactNode; nome: string; nota?: string }) {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <svg viewBox="0 0 60 60" className="size-14">{children}</svg>
      <span className="text-[13px] leading-tight text-inchiostro">{nome}</span>
      {nota && <span className="text-[12px] leading-tight text-inchiostro/60">{nota}</span>}
    </div>
  );
}
