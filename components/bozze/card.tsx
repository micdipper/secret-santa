"use client";

// BOZZE delle 3 card "Il tuo regalo è per…" (nordica, vintage, olografica) + quella di oggi per confronto.
// Non collegate al sito: servono a far approvare lo stile a Marzia.
import { Avatar, LOOK_BASE } from "@/components/avatar";

const look = { ...LOOK_BASE, pelle: 2, capelli: 2, coloreCapelli: 2, maglione: 3 };

function Contenuto({ colore, secondario, sfondoToppa }: { colore: string; secondario: string; sfondoToppa: string }) {
  return (
    <div className="relative flex items-center gap-4">
      <span className="relative block size-[76px] shrink-0 overflow-hidden rounded-full" style={{ background: sfondoToppa, boxShadow: "0 0 0 3px rgba(255,255,255,.25)" }}>
        <Avatar look={look} className="absolute inset-[8%] h-[84%] w-[84%]" />
      </span>
      <div className="min-w-0">
        <p className="text-sm" style={{ color: secondario }}>Il tuo regalo è per</p>
        <p className="font-titolo text-[30px] leading-[1.05]" style={{ color: colore }}>Giulia Rossi</p>
      </div>
    </div>
  );
}

// Una fascia a maglia nordica (stelle a 8 punte e rombi) per la card nordica
function FasciaNordica({ y }: { y: number }) {
  const cell = 16;
  const n = 22;
  return (
    <g transform={`translate(0 ${y})`}>
      <rect x="0" y="0" width={n * cell} height="18" fill="#c0361a" />
      {Array.from({ length: n }, (_, i) => {
        const cx = i * cell + cell / 2;
        return i % 2 === 0 ? (
          <path key={i} d={`M${cx} 2l1.7 5.3 5.4-1.7-3.3 4.5 3.3 4.5-5.4-1.7-1.7 5.3-1.7-5.3-5.4 1.7 3.3-4.5-3.3-4.5 5.4 1.7z`} fill="#f3e8cf" />
        ) : (
          <path key={i} d={`M${cx} 3l4.5 6-4.5 6-4.5-6z`} fill="#2c4a32" />
        );
      })}
    </g>
  );
}

export function CardNordica() {
  return (
    <div className="relative overflow-hidden rounded-[28px] p-6 pt-9 pb-9" style={{ background: "#2c4a32", boxShadow: "0 5px 0 #1e3826" }}>
      <svg className="absolute inset-x-0 top-0 w-full" height="18" viewBox="0 0 352 18" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <FasciaNordica y={0} />
      </svg>
      <svg className="absolute inset-x-0 bottom-0 w-full" height="18" viewBox="0 0 352 18" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <FasciaNordica y={0} />
      </svg>
      <div className="absolute inset-x-3 bottom-[22px] top-[22px] rounded-[18px] border-[1.5px] border-dashed" style={{ borderColor: "rgba(243,232,207,.45)" }} />
      <div className="relative px-3 py-1">
        <Contenuto colore="#f6edd6" secondario="rgba(243,232,207,.8)" sfondoToppa="#f3e8cf" />
      </div>
    </div>
  );
}

export function CardVintage() {
  // bordo dentellato come un francobollo (cerchietti scuri lungo i lati)
  const W = 352;
  const H = 150;
  const pallini: [number, number][] = [];
  for (let x = 6; x < W; x += 13) pallini.push([x, 0], [x, H]);
  for (let y = 6; y < H; y += 13) pallini.push([0, y], [W, y]);
  return (
    <div className="relative overflow-hidden" style={{ background: "#efe2bf", borderRadius: 6, boxShadow: "0 5px 0 #b7a26f", padding: "28px 28px" }}>
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
        <rect x="9" y="9" width={W - 18} height={H - 18} fill="none" stroke="#8a6a3a" strokeWidth="1.2" />
        <rect x="13" y="13" width={W - 26} height={H - 26} fill="none" stroke="#b9442b" strokeWidth=".8" />
        {pallini.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4.6" fill="#1e3826" />)}
        {/* timbro postale */}
        <g transform={`translate(${W - 58} 74)`} opacity=".8" stroke="#7a3b2a" fill="none" strokeWidth="1.2">
          <circle r="25" />
          <circle r="20" />
        </g>
        <text x={W - 58} y="77" textAnchor="middle" fontSize="6.8" fill="#7a3b2a" opacity=".85" fontFamily="Georgia, serif" letterSpacing="1">NATALE 26</text>
      </svg>
      <div className="relative pr-24">
        <Contenuto colore="#3a2415" secondario="#7a5b38" sfondoToppa="#f7efd8" />
      </div>
    </div>
  );
}

export function CardOlografica() {
  return (
    <div className="relative overflow-hidden rounded-[28px] p-6" style={{ background: "conic-gradient(from 210deg at 30% 20%, #ff9bd2, #8fd0ff, #b8a2ff, #ffe27a, #8dffc9, #ff9bd2)", boxShadow: "0 5px 0 rgba(60,40,120,.45), inset 0 0 0 3px rgba(255,255,255,.55)" }}>
      <div className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(115deg, transparent 30%, rgba(255,255,255,.7) 46%, rgba(255,255,255,.1) 54%, transparent 66%)" }} />
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 352 150" preserveAspectRatio="none" aria-hidden>
        {[[30, 22, 1], [300, 30, 1.3], [250, 120, 0.9], [60, 128, 1.1], [180, 18, 0.8], [330, 100, 1]].map(([x, y, s], i) => (
          <path key={i} d={`M${x} ${y - 7 * s}l${1.8 * s} ${5.2 * s} ${5.2 * s} ${1.8 * s}-${5.2 * s} ${1.8 * s}-${1.8 * s} ${5.2 * s}-${1.8 * s}-${5.2 * s}-${5.2 * s}-${1.8 * s} ${5.2 * s}-${1.8 * s}z`} fill="#fff" opacity=".9" />
        ))}
      </svg>
      <div className="relative">
        <Contenuto colore="#1d2350" secondario="rgba(29,35,80,.8)" sfondoToppa="rgba(255,255,255,.65)" />
      </div>
    </div>
  );
}

export function CardAttuale() {
  return (
    <div className="rounded-[28px] p-6" style={{ background: "#f3e8cf", boxShadow: "0 5px 0 #cdbb94", outline: "1.5px dashed rgba(229,72,30,.6)", outlineOffset: "-9px" }}>
      <Contenuto colore="#1e3826" secondario="rgba(30,56,38,.7)" sfondoToppa="#fbf6ea" />
    </div>
  );
}
