"use client";

// L'annaffiatoio (una forma sola, semplice e canonica) e la sua animazione: la vedi solo tu, non è in diretta.
// L'annaffiatoio entra, si inclina, l'acqua scorre in un getto che cade sull'albero con schizzi e cerchi,
// l'albero fa un balzo (lo fa la pagina) e spuntano stelline verdi e dorate con un «+1».
// L'overlay usa le coordinate dell'albero (300 di larghezza, parte alta = `alto`), così va dove deve.
import { AnimatePresence, motion } from "framer-motion";
import { ALTEZZA, LARGHEZZA } from "./albero-gira";

export function CorpoAnnaffiatoio({ colore = "#e5481e" }: { colore?: string }) {
  return (
    <g>
      <path d="M13 20C13 3 37 3 37 20" fill="none" stroke={colore} strokeWidth="5" strokeLinecap="round" />
      <path d="M40 36L61 21L65 27L46 47Z" fill={colore} />
      <ellipse cx="64" cy="24.5" rx="7.5" ry="3.6" transform="rotate(38 64 24.5)" fill={colore} />
      <rect x="6" y="18" width="36" height="32" rx="7" fill={colore} />
    </g>
  );
}
export function Annaffiatoio({ className, colore }: { className?: string; colore?: string }) {
  return (
    <svg viewBox="0 0 76 56" className={className} aria-hidden="true">
      <CorpoAnnaffiatoio colore={colore} />
    </svg>
  );
}

const STELLE = [
  { x: -44, y: -22, c: "#ffd45a", d: 0.05 },
  { x: 40, y: -34, c: "#7bd36a", d: 0.12 },
  { x: -10, y: -50, c: "#ffd45a", d: 0.18 },
  { x: 58, y: -2, c: "#7bd36a", d: 0.1 },
  { x: -60, y: 10, c: "#7bd36a", d: 0.22 },
];
const SCHIZZI = [-1, -0.55, -0.2, 0.2, 0.55, 1];

// Va messo dentro un contenitore `relative` grande quanto l'albero; `chiave` cambia a ogni annaffiata (0 = niente).
export function AnimazioneAnnaffia({ chiave, valore, alto, fermo = false }: { chiave: number; valore: string; alto: number; fermo?: boolean }) {
  const a = alto;
  const getto = `M104 ${a + 103} C124 ${a + 102} 133 ${a + 122} 135 ${a + 150}`;
  const X = 135;
  const Y = a + 152;
  return (
    <svg viewBox={`0 ${a} ${LARGHEZZA} ${ALTEZZA - a}`} className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <AnimatePresence>
        {chiave > 0 && (
          <motion.g key={chiave} initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            {/* l'annaffiatoio: entra da sinistra, si inclina, versa, torna indietro ed esce */}
            <motion.g
              initial={{ opacity: 0, x: -70 }}
              animate={fermo ? { opacity: [0, 1, 1, 0], x: 0 } : { opacity: [0, 1, 1, 1, 1, 0], x: [-70, 0, 0, 0, 0, -70] }}
              transition={{ duration: fermo ? 1.6 : 2, times: fermo ? [0, 0.1, 0.8, 1] : [0, 0.17, 0.32, 0.7, 0.85, 1], ease: "easeInOut" }}
            >
              <g transform={`translate(70 ${a + 106})`}>
                <motion.g animate={{ rotate: fermo ? 40 : [0, 0, 40, 40, 0, 0] }} transition={{ duration: fermo ? 0.01 : 2, times: [0, 0.17, 0.32, 0.7, 0.85, 1], ease: "easeInOut" }}>
                  <g transform="translate(-44 -48)">
                    <CorpoAnnaffiatoio />
                  </g>
                </motion.g>
              </g>
            </motion.g>
            {/* il getto d'acqua */}
            <motion.g initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: 1.1, delay: 0.62, times: [0, 0.1, 0.8, 1] }}>
              <motion.path d={getto} fill="none" stroke="#4f9dc9" strokeWidth="4.5" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: [0, 1, 1], pathOffset: [0, 0, 1] }} transition={{ duration: 1.1, delay: 0.62, times: [0, 0.3, 1], ease: "easeOut" }} />
              <motion.path d={getto} fill="none" stroke="#d8effa" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="4 7" initial={{ pathLength: 0 }} animate={{ pathLength: [0, 1, 1], pathOffset: [0, 0, 1], strokeDashoffset: [0, -30, -60] }} transition={{ duration: 1.1, delay: 0.62, times: [0, 0.3, 1], ease: "easeOut" }} />
            </motion.g>
            {/* schizzi e cerchi dove cade l'acqua */}
            {SCHIZZI.map((s, i) => (
              <motion.circle key={i} cx={X} cy={Y} r="2.4" fill="#7fc0e6" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0], cx: X + s * 26, cy: [Y, Y - 20 - (i % 2) * 8, Y + 4] }} transition={{ duration: 0.55, delay: 0.85 + (i % 3) * 0.1, ease: "easeOut" }} />
            ))}
            {[0, 1].map((i) => (
              <motion.ellipse key={i} cx={X} cy={Y + 3} rx="4" ry="1.6" fill="none" stroke="#7fc0e6" strokeWidth="1.4" initial={{ opacity: 0, rx: 4, ry: 1.6 }} animate={{ opacity: [0, 0.9, 0], rx: 26, ry: 8 }} transition={{ duration: 0.7, delay: 0.9 + i * 0.22, ease: "easeOut" }} />
            ))}
            {/* stelline che spuntano dall'albero */}
            {STELLE.map((s, i) => (
              <motion.path key={i} d="M0 -7C.8 -2.5 2.5 -.8 7 0C2.5 .8 .8 2.5 0 7C-.8 2.5 -2.5 .8 -7 0C-2.5 -.8 -.8 -2.5 0 -7Z" fill={s.c} initial={{ x: 140, y: Y - 30, scale: 0, opacity: 0 }} animate={{ x: 140 + s.x, y: Y - 30 + s.y, scale: [0, 1.3, 0], opacity: [0, 1, 0], rotate: 90 }} transition={{ duration: 0.9, delay: 1.1 + s.d, ease: "easeOut" }} />
            ))}
            {/* «+1» che sale */}
            <motion.g initial={{ y: 8, opacity: 0 }} animate={{ y: [8, -12, -30], opacity: [0, 1, 0] }} transition={{ duration: 1.1, delay: 1.15, ease: "easeOut" }}>
              <rect x="128" y={Y - 84} width="44" height="22" rx="11" fill="#2c4a32" />
              <text x="150" y={Y - 69} textAnchor="middle" fontSize="14" fontWeight="600" fill="#f3e8cf" style={{ fontFamily: "var(--font-bricolage), system-ui, sans-serif" }}>
                {valore}
              </text>
            </motion.g>
          </motion.g>
        )}
      </AnimatePresence>
    </svg>
  );
}
