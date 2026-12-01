// Tinsel disegnato come quello vero: un'anima sottile e tante setole che escono da tutte le parti, con riflessi chiari.
import { COLORI_TINSEL, type ColoreTinsel } from "@/lib/albero";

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

// punti lungo una curva ondulata (da sinistra a destra) o lungo un anello
function curva(anello: boolean, n: number, w: number, h: number): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1);
    if (anello) {
      const a = u * Math.PI * 4.2;
      const k = 0.55 + 0.45 * (1 - u);
      return [w / 2 + Math.cos(a) * (w * 0.38) * k, h / 2 + Math.sin(a) * (h * 0.34) * k] as [number, number];
    }
    return [w * 0.06 + u * w * 0.88, h / 2 + Math.sin(u * Math.PI * 2.4) * h * 0.22] as [number, number];
  });
}

export function TinselSvg({ colore, anello = false, className, style, x = 0, y = 0, seme = 7 }: { colore: ColoreTinsel; anello?: boolean; className?: string; style?: React.CSSProperties; x?: number; y?: number; seme?: number }) {
  const W = 110;
  const H = 88;
  const base = COLORI_TINSEL[colore];
  const pts = curva(anello, anello ? 70 : 46, W, H);
  const rnd = casuale(seme);
  const scuro: string[] = [];
  const chiaro: string[] = [];
  pts.forEach(([px, py], i) => {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const ang = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
    for (let k = 0; k < 6; k++) {
      const a = ang + (rnd() < 0.5 ? 1 : -1) * (Math.PI / 2 + (rnd() - 0.5) * 1.4) + 0.3;
      const l = 5 + rnd() * 6;
      const seg = `M${px.toFixed(1)} ${py.toFixed(1)}l${(Math.cos(a) * l).toFixed(1)} ${(Math.sin(a) * l).toFixed(1)}`;
      (rnd() < 0.32 ? chiaro : scuro).push(seg);
    }
  });
  const d = pts.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} style={style} x={x} y={y} width={style ? undefined : W} height={style ? undefined : H} aria-hidden="true">
      <path d={d} fill="none" stroke="#000" strokeOpacity=".3" strokeWidth="5" strokeLinecap="round" transform="translate(1 2)" />
      <path d={d} fill="none" stroke={base} strokeWidth="4" strokeLinecap="round" style={{ filter: "brightness(.7)" }} />
      <path d={scuro.join("")} stroke={base} strokeWidth="1.3" strokeLinecap="round" fill="none" />
      <path d={chiaro.join("")} stroke="#fff" strokeOpacity=".85" strokeWidth="1.1" strokeLinecap="round" fill="none" />
    </svg>
  );
}
