"use client";

// La parte «annaffia» dell'albero: l'annaffiatoio animato, il pannello in basso (quante annaffiate restano, quanto è cresciuto)
// e i pop-up dei doni. Li usano sia la pagina vera sia la sala prove.
// L'annaffiatoio (una forma sola, semplice e canonica) e la sua animazione: la vedi solo tu, non è in diretta.
// L'annaffiatoio entra, si inclina, l'acqua scorre in un getto che cade sull'albero con schizzi e cerchi,
// l'albero fa un balzo (lo fa la pagina) e spuntano stelline verdi e dorate con un «+1».
// L'overlay usa le coordinate dell'albero (300 di larghezza, parte alta = `alto`), così va dove deve.
import { AnimatePresence, motion } from "framer-motion";
import { FiguraVoce, voceDaChiave } from "@/components/albero/scatolone";
import { NASCONDI_SCROLL } from "@/components/albero/scelte-regalo";
import { PopUp } from "@/components/pop-up";
import { Tasto } from "@/components/ui";
import { ANNAFFIATE_AL_GIORNO } from "@/lib/albero";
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

export const ALTEZZA_PANNELLO = 244; // spazio che il pannello toglie all'albero (in basso)

// Una goccia: piena (si può usare) o vuota (già usata)
export function Goccia({ piena = true, oro = false, dim = 28 }: { piena?: boolean; oro?: boolean; dim?: number }) {
  const colore = oro ? "#e4b43a" : "#5aa7d8";
  return (
    <svg viewBox="0 0 24 28" width={dim} height={dim * 28 / 24} aria-hidden="true">
      <path d="M12 2C12 2 4 11.5 4 17.2A8 8 0 0 0 20 17.2C20 11.5 12 2 12 2z" fill={piena ? colore : "none"} stroke={piena ? (oro ? "#a97d12" : "#2c6f9e") : "#9a8f78"} strokeWidth="1.8" strokeDasharray={piena ? undefined : "3 2.6"} strokeLinejoin="round" />
      {piena && <path d="M8.2 16.4a4 4 0 0 0 2.4 3.6" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.8" strokeLinecap="round" />}
    </svg>
  );
}

export function PannelloAnnaffia({ crescita, fatteOggi, bonus, occupato, onAnnaffia }: { crescita: number; fatteOggi: number; bonus: number; occupato: boolean; onAnnaffia: () => void }) {
  const restano = Math.max(0, ANNAFFIATE_AL_GIORNO - fatteOggi);
  const perc = Math.min(100, Math.floor(crescita * 100));
  const finite = restano === 0 && bonus === 0;
  return (
    <section className="feltro !absolute inset-x-3 bottom-0 z-30 !rounded-b-none !p-4" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 16px)", minHeight: ALTEZZA_PANNELLO }} aria-label="Annaffia l'albero">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[14px] leading-tight text-inchiostro/75">Annaffiate di oggi</p>
          <p className="mt-1 flex items-center gap-1" aria-label={`Ti restano ${restano} annaffiate su ${ANNAFFIATE_AL_GIORNO} oggi`}>
            {Array.from({ length: ANNAFFIATE_AL_GIORNO }, (_, i) => <Goccia key={i} piena={i < restano} />)}
            <span className="ml-1 text-[16px] font-medium text-abete">{restano} su {ANNAFFIATE_AL_GIORNO}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-[14px] leading-tight text-inchiostro/75">Bonus dai giochi</p>
          <p className="mt-1 flex items-center justify-end gap-1" aria-label={`${bonus} annaffiate bonus`}>
            <Goccia oro piena={bonus > 0} />
            <span className="text-[16px] font-medium text-abete">× {bonus}</span>
          </p>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-3" aria-label={`L'albero è cresciuto al ${perc}%`}>
        <span className="relative h-3 flex-1 overflow-hidden rounded-full bg-abete/20">
          <motion.span className="absolute inset-y-0 left-0 rounded-full bg-abete" initial={false} animate={{ width: `${Math.max(4, perc)}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
        </span>
        <span className="w-12 text-right text-[16px] font-medium text-abete">{perc}%</span>
      </div>
      <Tasto className="mt-4" onClick={onAnnaffia} disabled={finite || occupato}>
        {finite ? "Per oggi hai finito" : restano === 0 ? "Annaffia con un bonus" : "Annaffia"}
      </Tasto>
      <p className="mt-2 text-center text-[14px] leading-snug text-inchiostro/70">
        {finite ? "Domani ne hai altre due." : "Le annaffiate di oggi finiscono a mezzanotte. I bonus restano finché l'albero non è cresciuto."}
      </p>
    </section>
  );
}

// Doni ricevuti dai giochi chiusi: le cose per l'albero e le annaffiate bonus
export type Dono = { gioco: number; posizione: number; oggetti: string[]; bonus: number };

export function PopUpDoni({ doni, finito, onChiudi }: { doni: Dono[]; finito: boolean; onChiudi: () => void }) {
  const cose = doni.reduce((s, d) => s + d.oggetti.length, 0);
  const bonus = doni.reduce((s, d) => s + d.bonus, 0);
  return (
    <PopUp aperto={doni.length > 0} etichetta="titolo-doni">
      <h2 id="titolo-doni" className="font-titolo text-2xl leading-tight text-abete">Hai ricevuto un dono!</h2>
      <p className="mt-3 text-[16px] leading-snug text-inchiostro">
        {cose > 0 && (cose === 1 ? "Una cosa per l'albero" : `${cose} cose per l'albero`)}
        {cose > 0 && bonus > 0 && ", e "}
        {bonus > 0 && (bonus === 1 ? "un'annaffiata bonus" : `${bonus} annaffiate bonus`)}.
      </p>
      <ul className={`sfuma-v -mx-6 mt-2 flex max-h-[38dvh] flex-col gap-4 overflow-y-auto px-6 pt-4 pb-8 ${NASCONDI_SCROLL}`}>
        {doni.map((d) => (
          <li key={d.gioco}>
            <p className="text-[14px] text-inchiostro/70">Dal gioco {d.gioco}{d.posizione <= 3 ? ` · ${d.posizione}° posto` : ""}</p>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              {d.oggetti.map((c, i) => (
                <span key={i} className="flex h-14 min-w-14 items-center justify-center"><FiguraVoce v={voceDaChiave(`d${d.gioco}-${i}`, c)} dim={44} /></span>
              ))}
              {d.bonus > 0 && (
                <span className="flex items-center gap-1" aria-label={`${d.bonus} annaffiate bonus`}>
                  {Array.from({ length: d.bonus }, (_, i) => <Goccia key={i} oro />)}
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
      {cose > 0 && (
        <p className="text-[16px] leading-snug text-inchiostro">
          {finito ? "Le trovi nel tuo scatolone." : "Le userai solo quando l'albero sarà cresciuto: le troverai nel tuo scatolone."}
        </p>
      )}
      {bonus > 0 && (
        <p className="mt-3 text-[16px] leading-snug text-inchiostro">
          Le annaffiate bonus restano tue: le usi dopo le due di ogni giorno.
        </p>
      )}
      <Tasto className="mt-6" onClick={onChiudi}>Che bello</Tasto>
    </PopUp>
  );
}
