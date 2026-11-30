"use client";

// L'annaffiatoio (semplice, piccolo) e la sua animazione: lo vedi solo tu, non è in diretta per gli altri.
// L'annaffiatoio entra, si inclina, l'acqua cade a gocce, l'albero fa un balzo e spuntano stelline verdi e dorate.
import { AnimatePresence, motion } from "framer-motion";

export function Annaffiatoio({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 72 52" className={className} aria-hidden="true">
      <path d="M10 22C-1 20-1 38 10 36" fill="none" stroke="#e5481e" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M42 28L62 12" stroke="#e9a81c" strokeWidth="6" strokeLinecap="round" />
      <rect x="8" y="14" width="36" height="30" rx="10" fill="#f1e4c8" stroke="#b59a6a" strokeWidth="1.8" />
      <path d="M13 26h26M13 34h26" stroke="#e5481e" strokeWidth="1.6" strokeDasharray="4 3.5" fill="none" />
    </svg>
  );
}

const STELLINE = [
  { x: -34, y: -38, c: "#ffd45a", d: 0.05 },
  { x: 28, y: -46, c: "#7bd36a", d: 0.12 },
  { x: -8, y: -62, c: "#ffd45a", d: 0.18 },
  { x: 44, y: -20, c: "#7bd36a", d: 0.1 },
  { x: -48, y: -14, c: "#7bd36a", d: 0.22 },
];

// Va messa dentro un contenitore `relative`; `chiave` cambia a ogni annaffiata (0 = niente).
export function AnimazioneAnnaffia({ chiave, valore }: { chiave: number; valore: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden="true">
      <AnimatePresence>
        {chiave > 0 && (
          <motion.div key={chiave} className="absolute inset-0" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            {/* l'annaffiatoio entra, si inclina, versa e va via */}
            <motion.div
              className="absolute top-[22%] left-[6%] w-16"
              style={{ transformOrigin: "75% 80%" }}
              initial={{ x: -50, y: -10, rotate: 0, opacity: 0 }}
              animate={{ x: [-50, 0, 0, 0, -50], y: [-10, 0, 0, 0, -10], rotate: [0, 0, -34, -34, 0], opacity: [0, 1, 1, 1, 0] }}
              transition={{ duration: 1.8, times: [0, 0.2, 0.4, 0.82, 1], ease: "easeInOut" }}
            >
              <Annaffiatoio />
            </motion.div>
            {/* le gocce */}
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <motion.span
                key={i}
                className="absolute top-[30%] left-[30%] block h-2.5 w-1.5 rounded-full bg-[#4f9dc9]"
                style={{ borderRadius: "50% 50% 50% 50% / 60% 60% 40% 40%" }}
                initial={{ y: 0, x: 0, opacity: 0 }}
                animate={{ y: [0, 48 + (i % 3) * 14], x: [0, 4 + i * 2], opacity: [0, 1, 1, 0] }}
                transition={{ duration: 0.55, delay: 0.6 + i * 0.09, ease: "easeIn" }}
              />
            ))}
            {/* stelline che spuntano dall'albero */}
            {STELLINE.map((s, i) => (
              <motion.svg
                key={i}
                viewBox="0 0 24 24"
                className="absolute top-[52%] left-1/2 size-4"
                initial={{ x: 0, y: 0, scale: 0, opacity: 0, rotate: 0 }}
                animate={{ x: s.x, y: s.y, scale: [0, 1.2, 0], opacity: [0, 1, 0], rotate: 90 }}
                transition={{ duration: 0.9, delay: 1.05 + s.d, ease: "easeOut" }}
              >
                <path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill={s.c} />
              </motion.svg>
            ))}
            {/* "+1" che sale */}
            <motion.span
              className="absolute top-[40%] left-1/2 -translate-x-1/2 rounded-full bg-abete px-3 py-1 text-sm font-semibold text-crema shadow-md"
              initial={{ y: 10, opacity: 0, scale: 0.6 }}
              animate={{ y: [10, -14, -34], opacity: [0, 1, 0], scale: [0.6, 1.1, 1] }}
              transition={{ duration: 1.1, delay: 1.1, ease: "easeOut" }}
            >
              {valore}
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
