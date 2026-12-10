"use client";

// La parte «annaffia» dell'albero: le gocce che restano, la barra di crescita e l'annaffiatoio animato.
// Le usano sia la pagina vera sia la sala prove.
// L'annaffiatoio (una forma sola, semplice e canonica) e la sua animazione: la vedi solo tu, non è in diretta.
// L'annaffiatoio entra, si inclina, l'acqua scorre in un getto che cade sull'albero con schizzi e cerchi,
// l'albero fa un balzo (lo fa la pagina) e spuntano stelline verdi e dorate con un «+1».
// L'overlay usa le coordinate dell'albero (300 di larghezza, parte alta = `alto`), così va dove deve.
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "framer-motion";
import { useEffect, useRef } from "react";
import { ANNAFFIATE_AL_GIORNO, GIORNI_CRESCITA } from "@/lib/albero";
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


// Una goccia: azzurra (annaffiata del giorno) o dorata (bonus dei giochi); vuota = non ce n'è più
export function Goccia({ piena = true, oro = false, contorno = false, dim = 28 }: { piena?: boolean; oro?: boolean; contorno?: boolean; dim?: number }) {
  const colore = oro ? "#e4b43a" : "#5aa7d8";
  return (
    <svg viewBox="0 0 24 28" width={dim} height={(dim * 28) / 24} aria-hidden="true">
      <path d="M12 2C12 2 4 11.5 4 17.2A8 8 0 0 0 20 17.2C20 11.5 12 2 12 2z" fill={piena && !contorno ? colore : "none"} stroke={piena ? (oro ? "#a97d12" : "#2c6f9e") : "#9a8f78"} strokeWidth={contorno ? 2.4 : 1.8} strokeDasharray={piena ? undefined : "3 2.6"} strokeLinejoin="round" />
      {piena && !contorno && <path d="M8.2 16.4a4 4 0 0 0 2.4 3.6" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.8" strokeLinecap="round" />}
    </svg>
  );
}

// Etichetta di stoffa con una goccia e quante ne restano (piatta: non si tocca)
export function ContaGocce({ n, oro = false, etichetta }: { n: number; oro?: boolean; etichetta: string }) {
  return (
    <span className="etichetta-stoffa inline-flex items-center gap-2 bg-abete px-3 py-1 text-[16px] leading-none text-crema" role="img" aria-label={etichetta}>
      <Goccia oro={oro} piena={n > 0} dim={22} />
      <span>× {n}</span>
    </span>
  );
}

// Quante annaffiate (intere) servono per far crescere l'albero: 10 giorni × 2 al giorno × le persone del gruppo
export const annaffiateTotali = (persone: number) => Math.max(1, persone) * ANNAFFIATE_AL_GIORNO * GIORNI_CRESCITA;

// Un numero di annaffiate scritto all'italiana, senza zeri inutili: 1 · 0,5 · 12,25
export const scriviAnnaffiate = (n: number) => Number(n.toFixed(2)).toLocaleString("it-IT");
const conDueDecimali = (n: number) => n.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// La barra di quanto è cresciuto l'albero, con le annaffiate fatte da tutti (una bonus conta mezza): sta in alto, al posto di chi guarda l'albero.
// Quando il numero sale, scorre veloce da quello di prima a quello nuovo (come un cronometro), poco dopo che l'acqua è caduta sull'albero:
// `chiave` cambia a ogni annaffiata fatta da me (da quel momento si aspetta l'animazione); `fermo` = «riduci movimento», niente scorrimento.
export function BarraCrescita({ crescita, persone, chiave = 0, fermo = false }: { crescita: number; persone: number; chiave?: number; fermo?: boolean }) {
  const totale = annaffiateTotali(persone);
  const arrivo = crescita * totale;
  const mostrato = useMotionValue(arrivo);
  const ultimaChiave = useRef(chiave);
  useEffect(() => {
    const mia = ultimaChiave.current !== chiave; // l'ho appena annaffiata io: aspetto che l'acqua cada
    ultimaChiave.current = chiave;
    if (fermo) {
      mostrato.set(arrivo);
      return;
    }
    const salto = Math.abs(arrivo - mostrato.get());
    const c = animate(mostrato, arrivo, { duration: Math.min(1.4, 0.5 + salto * 0.5), delay: mia ? 1.2 : 0, ease: "easeOut" });
    return () => c.stop();
  }, [arrivo, chiave, fermo, mostrato]);
  const testo = useTransform(mostrato, (v) => conDueDecimali(v));
  const larghezza = useTransform(mostrato, (v) => `${Math.max(4, Math.min(100, (v / totale) * 100))}%`);
  return (
    <div className="cucitura stoffa-chiara relative mx-3 flex h-14 min-w-0 flex-1 items-center gap-3 rounded-full px-5" role="img" aria-label={`L'albero ha bevuto ${scriviAnnaffiate(arrivo)} annaffiate su ${totale}`}>
      <span className="relative h-3 flex-1 overflow-hidden rounded-full bg-abete/20">
        <motion.span className="absolute inset-y-0 left-0 rounded-full bg-abete" style={{ width: larghezza }} />
      </span>
      <span className="flex w-[84px] items-center justify-end gap-1 text-[18px] font-bold text-abete tabular-nums">
        <motion.span>{testo}</motion.span>
        <Goccia contorno dim={18} />
      </span>
    </div>
  );
}
