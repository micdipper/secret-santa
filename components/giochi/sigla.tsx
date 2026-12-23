"use client";

import { motion } from "framer-motion";

// Il cartello che compare un attimo prima di un gioco: il logo a lettere grandi e un camino acceso col motto.
// Disegno nostro (font dei titoli e SVG).
export function Sigla({ logo, sotto, riduci }: { logo: string; sotto: string; riduci: boolean }) {
  return (
    <motion.div
      className="absolute inset-0 flex flex-col items-center justify-center gap-8 bg-abete-scuro px-5"
      exit={{ opacity: 0, transition: { duration: 0.35, ease: "easeInOut" } }}
    >
      <motion.p
        className="font-titolo text-[clamp(40px,13vw,58px)] leading-none text-senape"
        style={{ textShadow: "0 3px 0 #e5481e, 0 6px 0 #c2370f, 0 9px 0 #8f2a10, 0 16px 18px rgba(0,0,0,.45)" }}
        initial={riduci ? { opacity: 0 } : { scale: 2.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      >
        {logo}
      </motion.p>
      <motion.div
        className="flex w-full max-w-[280px] flex-col items-center"
        initial={{ opacity: 0, y: riduci ? 0 : 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5, duration: 0.45, ease: "easeOut" }}
      >
        <Camino riduci={riduci} />
        <p className="etichetta-stoffa -mt-3 bg-feltro font-titolo text-2xl text-abete">{sotto}</p>
      </motion.div>
    </motion.div>
  );
}

function Camino({ riduci }: { riduci: boolean }) {
  return (
    <svg viewBox="0 0 200 150" className="w-full" aria-hidden>
      {/* mattoni */}
      <rect x="22" y="30" width="156" height="120" rx="4" fill="#a63a1e" />
      {[44, 62, 80, 98, 116, 134].map((y, r) => (
        <g key={y} stroke="#f3e8cf" strokeOpacity=".35" strokeWidth="1.5">
          <path d={`M22 ${y}H178`} />
          {[0, 1, 2, 3, 4].map((i) => (
            <path key={i} d={`M${38 + i * 32 + (r % 2) * 16} ${y}v18`} />
          ))}
        </g>
      ))}
      {/* bocca del camino e fuoco */}
      <path d="M54 150V96c0-26 20-44 46-44s46 18 46 44v54Z" fill="#1c241d" />
      <motion.g
        style={{ originX: 0.5, originY: 1 }}
        animate={riduci ? undefined : { scaleY: [1, 1.12, 0.94, 1.06, 1] }}
        transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
      >
        <path d="M100 74c6 22 30 30 26 52-3 16-14 22-26 22s-24-6-26-22c-2-14 8-20 10-32 6 6 8 12 8 18 8-10 10-24 8-38Z" fill="#e5481e" />
        <path d="M100 102c4 14 16 18 14 32-2 9-7 13-14 13s-13-4-14-13c-1-8 5-12 7-19 3 3 4 7 4 11 4-7 5-15 3-24Z" fill="#f6c94a" />
      </motion.g>
      <path d="M70 146l60-8M70 138l60 8" stroke="#6b4a2f" strokeWidth="8" strokeLinecap="round" />
      {/* mensola con la neve e due calze */}
      <rect x="10" y="18" width="180" height="14" rx="4" fill="#6b4a2f" />
      <path d="M12 18q14-9 30-3 18-9 36 0 22-8 40 0 20-9 38 0 18-6 32 3Z" fill="#fbf6ea" />
      {[34, 150].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 32h16v26c0 4-2 7-5 9l-10 7c-7 4-13-5-7-10l6-6Z`} fill={i ? "#2c4a32" : "#e9a81c"} />
          <rect x={x - 2} y="30" width="20" height="8" rx="3" fill="#fbf6ea" />
        </g>
      ))}
    </svg>
  );
}
