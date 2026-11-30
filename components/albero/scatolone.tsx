"use client";

// Lo scatolone «per natale», sempre visto dall'alto. Lo scotch si taglia passando il dito (dall'alto in basso);
// poi le falde si aprono e le cose dentro galleggiano, un po' storte e sparse, ognuna col suo scomparto.
import { useRef, useState } from "react";
import { PallinaSvg } from "./disegni";
import { TinselSvg } from "./tinsel";

const KRAFT = "#cdb48a";
const KRAFT_CHIARO = "#e0cba3";
const KRAFT_SCURO = "#a98f62";
const FONT = { fontFamily: "var(--font-basteleur), Georgia, serif" } as const;

// un elemento che galleggia: ombra spostata e leggero dondolo
function Fluttua({ x, y, rot, ritardo = 0, durata = 3.4, children }: { x: number; y: number; rot: number; ritardo?: number; durata?: number; children: React.ReactNode }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <ellipse cx="7" cy="17" rx="19" ry="6" fill="#000" opacity=".28" />
      <g className="fluttua" style={{ animationDelay: `${ritardo}s`, animationDuration: `${durata}s` }}>
        {children}
      </g>
    </g>
  );
}

export function Scatolone({ aperto: apertoIniziale = false, className }: { aperto?: boolean; className?: string }) {
  const [taglio, setTaglio] = useState(apertoIniziale ? 1 : 0); // 0..1: quanto scotch è tagliato
  const aperto = taglio >= 1;
  const svg = useRef<SVGSVGElement>(null);
  const attivo = useRef(false);

  const aggiorna = (e: React.PointerEvent) => {
    if (!attivo.current || aperto) return;
    const r = svg.current!.getBoundingClientRect();
    const y = ((e.clientY - r.top) / r.height) * 300;
    const p = Math.min(1, Math.max(0, (y - 6) / 288));
    setTaglio((t) => (p > t ? (p > 0.93 ? 1 : p) : t)); // solo in avanti: si taglia, non si ricuce
  };

  const yTaglio = 6 + taglio * 288;
  return (
    <div className={`select-none ${className ?? ""}`}>
      <style>{`@keyframes fluttua{0%,100%{transform:translate(0,0) rotate(0)}50%{transform:translate(1.5px,-4px) rotate(2.5deg)}}.fluttua{animation:fluttua 3.4s ease-in-out infinite;transform-box:fill-box;transform-origin:center}@media (prefers-reduced-motion:reduce){.fluttua{animation:none}}`}</style>
      <svg
        ref={svg}
        viewBox="0 0 300 300"
        className="w-full touch-none select-none"
        role="img"
        aria-label={aperto ? "Scatolone aperto con gli scomparti" : "Scatolone chiuso con lo scotch da tagliare"}
        onPointerDown={(e) => {
          attivo.current = true;
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
          aggiorna(e);
        }}
        onPointerMove={aggiorna}
        onPointerUp={() => (attivo.current = false)}
        onPointerCancel={() => (attivo.current = false)}
      >
        <ellipse cx="150" cy="290" rx="130" ry="8" fill="#000" opacity=".22" />
        {/* scatola vista dall'alto */}
        <rect x="6" y="6" width="288" height="288" rx="10" fill={KRAFT_SCURO} />
        {/* interno con gli scomparti */}
        <rect x="14" y="14" width="272" height="272" rx="6" fill="#7a6339" />
        <path d="M150 14 V286 M14 150 H286" stroke={KRAFT} strokeWidth="7" strokeLinecap="round" />
        <path d="M150 14 V286 M14 150 H286" stroke="#000" strokeOpacity=".15" strokeWidth="1.500" transform="translate(2 2)" />
        {aperto && (
          <g>
            <Fluttua x={62} y={58} rot={-14}><PallinaSvg x={0} y={0} r={17} p={{ forma: "tonda", colore: "vermiglio" }} /></Fluttua>
            <Fluttua x={108} y={102} rot={22} ritardo={0.8}><PallinaSvg x={0} y={0} r={15} p={{ forma: "stella", colore: "senape" }} /></Fluttua>
            <Fluttua x={196} y={74} rot={8} ritardo={0.4} durata={4.1}>
              <g transform="rotate(-18)">
                <path d="M-30 6 q14 -22 30 -6 t30 -4" fill="none" stroke="#1c241d" strokeWidth="1.500" />
                {[-24, -8, 8, 24].map((x, k) => (
                  <g key={k}>
                    <circle cx={x} cy={k % 2 ? -5 : -9 + (k === 3 ? 4 : 0)} r="9" fill="#ff4b3a" opacity=".3" />
                    <ellipse cx={x} cy={k % 2 ? -5 : -9 + (k === 3 ? 4 : 0)} rx="3.200" ry="4.200" fill="#ff4b3a" stroke="#1c241d" strokeOpacity=".5" strokeWidth=".6" />
                  </g>
                ))}
                <path d="M30 -2 q8 6 18 4 t14 12" fill="none" stroke="#1c241d" strokeWidth="1.500" />
              </g>
            </Fluttua>
            <Fluttua x={84} y={214} rot={-8} ritardo={1.2} durata={4.6}>
              <TinselSvg colore="verde" anello className="h-[88px] w-[110px]" x={-55} y={-44} />
            </Fluttua>
            <g transform="translate(210 212)">
              <rect x="-52" y="-40" width="104" height="80" rx="10" fill="none" stroke="#f3e8cf" strokeOpacity=".75" strokeWidth="2.200" strokeDasharray="6 6" />
              <path d="M0 -14l5 11 12 1 -9 7.500 3 12 -11 -6.500 -11 6.500 3 -12 -9 -7.500 12 -1z" fill="#f3e8cf" opacity=".6" />
            </g>
          </g>
        )}
        {/* falde chiuse (si aprono verso l'esterno, in prospettiva) */}
        <g style={{ transition: "transform 700ms cubic-bezier(.3,1.4,.5,1)", transformOrigin: "6px 150px", transform: aperto ? "scaleX(.16)" : "none" }}>
          <rect x="6" y="6" width="146" height="288" rx="10" fill={KRAFT} stroke={KRAFT_SCURO} strokeWidth="2" />
          <rect x="6" y="6" width="146" height="288" rx="10" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="1" transform="translate(4 4) scale(.97)" />
        </g>
        <g style={{ transition: "transform 700ms cubic-bezier(.3,1.4,.5,1)", transformOrigin: "294px 150px", transform: aperto ? "scaleX(.16)" : "none" }}>
          <rect x="148" y="6" width="146" height="288" rx="10" fill={KRAFT_CHIARO} stroke={KRAFT_SCURO} strokeWidth="2" />
        </g>
        {/* scritta a mano sulla falda sinistra */}
        {!aperto && (
          <g transform="translate(-4 0) scale(.82) rotate(-7 70 150)" style={FONT}>
            <text x="22" y="140" fontSize="28" fill="#1c241d" style={FONT}>per</text>
            <text x="22" y="176" fontSize="34" fill="#e5481e" style={FONT}>natale</text>
            <path d="M22 184 q38 -9 90 0" stroke="#e5481e" strokeWidth="2.600" fill="none" strokeLinecap="round" />
            <path d="M104 118l4 9 9 .6 -7 6 2.500 9 -8.500 -5 -8.500 5 2.500 -9 -7 -6 9 -.6z" fill="#e9a81c" />
          </g>
        )}
        {/* scotch: la parte già tagliata si apre in due e si arriccia */}
        {!aperto && (
          <g>
            <rect x="130" y={yTaglio} width="40" height={296 - yTaglio} fill="#f4e7b8" stroke="#c9a24f" strokeWidth="1" opacity=".95" />
            <path d={`M130 ${yTaglio} h40`} stroke="#e5481e" strokeWidth="2" strokeDasharray="4 3" />
            {taglio > 0 && (
              <g>
                <path d={`M130 4 V${yTaglio} q-9 -3 -10 -12 V4z`} fill="#f4e7b8" stroke="#c9a24f" strokeWidth="1" />
                <path d={`M170 4 V${yTaglio} q9 -3 10 -12 V4z`} fill="#f4e7b8" stroke="#c9a24f" strokeWidth="1" />
              </g>
            )}
            <g stroke="#f3e8cf" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={taglio > 0.06 ? 0 : 1}>
              <path d="M150 48 V104 M138 92 l12 14 12 -14" strokeDasharray="1 9" />
              <path d="M138 92 l12 14 12 -14" />
            </g>
          </g>
        )}
      </svg>
      {!aperto && <p className="mt-2 text-center text-[14px] text-crema/80">Passa il dito sullo scotch, dall&apos;alto verso il basso.</p>}
    </div>
  );
}
