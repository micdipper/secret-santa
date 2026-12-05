"use client";

// Pezzi di interfaccia dell'albero condivisi tra la pagina vera e la sala prove.
import { motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { Comandi } from "@/components/albero/albero-gira";
import { NASCONDI_SCROLL } from "@/components/albero/scelte-regalo";
import { ToppaAvatar, type Look } from "@/components/avatar";
import { PopUp } from "@/components/pop-up";
import { Tasto } from "@/components/ui";
import { ATTESA_SALUTO_MS } from "@/lib/albero-presenza";

export const MAX_AVATAR = 5; // nella pillola in alto si vedono al massimo 5 avatar; gli altri sono il «+N»
export const ATTESA_SALUTO = ATTESA_SALUTO_MS / 1000; // secondi tra un saluto e il prossimo (uno al minuto, a testa)

// la pillola in alto: chi sta guardando l'albero ADESSO. Al massimo 5 avatar; se sono di più, un cerchio «+N» ne mostra gli altri.
export function PillolaPresenti({ nomi, look, onClick }: { nomi: string[]; look: (nome: string) => Look | null; onClick: () => void }) {
  const visibili = nomi.slice(0, MAX_AVATAR);
  const altri = nomi.length - visibili.length;
  return (
    <button onClick={onClick} className="cucitura cliccabile stoffa-chiara relative flex h-14 items-center gap-3 rounded-full px-5" aria-label={`${nomi.length} ${nomi.length === 1 ? "persona sta guardando" : "persone stanno guardando"} l'albero ora: vedi chi c'è`}>
      <span className="flex items-center">
        {visibili.map((p, i) => <span key={p} className={`${i ? "-ml-2" : ""} rounded-full ring-2 ring-[#fbf6ea]`}><ToppaAvatar look={look(p)} dimensione={26} nome={p} /></span>)}
        {altri > 0 && <span className="-ml-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-vermiglio px-1 text-[14px] leading-none font-bold text-crema ring-2 ring-[#fbf6ea]">+{altri}</span>}
      </span>
      <span className="relative flex items-baseline gap-1.5 leading-none">
        <span className="text-[18px] font-bold">{nomi.length}</span>
        <span className="text-[16px]">ora</span>
      </span>
    </button>
  );
}

// quando qualcuno ti saluta: una striscia vermiglio grande, con la sua toppa e una mano che saluta (più vistosa dell'avviso bianco)
export function AvvisoSaluto({ chi, look, onChiudi }: { chi: string; look: Look | null; onChiudi: () => void }) {
  useEffect(() => {
    try { navigator.vibrate?.([70, 50, 70]); } catch { /* alcuni telefoni non vibrano */ }
    const t = setTimeout(onChiudi, 5200);
    return () => clearTimeout(t);
  }, [chi, onChiudi]);
  return (
    <motion.button
      onClick={onChiudi}
      role="status"
      aria-label={`${chi} ti ha salutato. Tocca per chiudere`}
      className="cucitura cliccabile stoffa-vermiglio fixed inset-x-4 z-[70] mx-auto flex min-h-[72px] max-w-sm items-center gap-3 rounded-full py-2 pr-6 pl-3 text-left"
      style={{ top: "calc(env(safe-area-inset-top) + 12px)" }}
      initial={{ y: -140, opacity: 0, scale: 0.9 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: -140, opacity: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
    >
      <span className="relative rounded-full ring-4 ring-crema"><ToppaAvatar look={look} dimensione={52} nome={chi} /></span>
      <span className="relative flex-1 leading-tight">
        <span className="block font-titolo text-[18px]">{chi} ti saluta!</span>
        <span className="block text-[14px] opacity-90">Sta guardando l&apos;albero con te</span>
      </span>
      <motion.span className="relative text-[34px] leading-none" style={{ transformOrigin: "70% 80%" }} animate={{ rotate: [0, 22, -14, 22, -8, 0] }} transition={{ duration: 1.1, repeat: 3, ease: "easeInOut" }} aria-hidden="true">👋</motion.span>
    </motion.button>
  );
}

export const Mini = ({ children }: { children: React.ReactNode }) => <span className="etichetta-stoffa bg-abete px-3 py-0.5 text-[14px] leading-snug text-crema">{children}</span>;

// la busta che sbuca dal bordo destro dello schermo: si tocca per scrivere una lettera
export function BustaSporgente({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label="Scrivi una lettera sull'albero" className="absolute top-[63%] -right-5 z-20 block h-[52px] w-[76px] origin-right transition-transform duration-200 hover:-translate-x-1 active:-translate-x-2" style={{ transform: "rotate(-9deg)" }}>
      <svg viewBox="0 0 108 74" className="size-full drop-shadow-[0_4px_5px_rgba(0,0,0,.35)]" aria-hidden="true">
        <rect x="4" y="8" width="100" height="62" fill="#f8efd8" stroke="#b59a6a" strokeWidth="1.6" />
        <path d="M4 8L54 44L104 8" fill="#efe2c2" stroke="#b59a6a" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M4 70L40 38M104 70L68 38" stroke="#b59a6a" strokeWidth="1.2" fill="none" />
        <circle cx="54" cy="44" r="9" fill="#e5481e" stroke="#9e2a0b" strokeWidth="1.2" />
        <path d="M54 39l1.6 3.6 3.9.3-3 2.5 1 3.8-3.5-2.1-3.5 2.1 1-3.8-3-2.5 3.9-.3z" fill="#f3e8cf" />
      </svg>
    </button>
  );
}


// l'avviso a pillola in alto (3 secondi): `dai("testo")` lo mostra, `<Avviso testo={avviso} />` lo disegna
export function useAvviso() {
  const [avviso, setAvviso] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dai = useCallback((t: string) => {
    setAvviso(t);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setAvviso(null), 3200);
  }, []);
  return { avviso, dai };
}
export const Avviso = ({ testo }: { testo: string | null }) =>
  testo ? <div role="status" className="pointer-events-none absolute inset-x-5 top-[84px] z-30 mx-auto w-fit max-w-[90%] rounded-full bg-crema px-4 py-2 text-center text-sm leading-snug text-abete shadow-[0_6px_16px_-6px_rgba(0,0,0,.6)]">{testo}</div> : null;

// le due frecce ai lati dell'albero: lo girano di un ottavo di giro
export function FrecceGira({ comandi, className }: { comandi: RefObject<Comandi | null>; className: string }) {
  const freccia = (verso: 1 | -1) => (
    <svg viewBox="0 0 24 24" className="size-9 fill-none stroke-current stroke-[2.6] drop-shadow-sm" strokeLinecap="round" strokeLinejoin="round"><path d={verso === 1 ? "M9 4l8 8-8 8" : "M15 4l-8 8 8 8"} /></svg>
  );
  return (
    <>
      <button onClick={() => comandi.current?.ruota(-Math.PI / 4)} aria-label="Gira a sinistra" className={`absolute top-[46%] left-0 z-20 flex size-12 items-center justify-center ${className}`}>{freccia(-1)}</button>
      <button onClick={() => comandi.current?.ruota(Math.PI / 4)} aria-label="Gira a destra" className={`absolute top-[46%] right-0 z-20 flex size-12 items-center justify-center ${className}`}>{freccia(1)}</button>
    </>
  );
}

// i saluti: per ognuno si può salutare una volta al minuto; il conto alla rovescia gira solo mentre serve (`attivo` = se ne vede la lista)
export function useSaluti(attivo: boolean, manda?: (chi: string) => void) {
  const [prossimi, setProssimi] = useState<Record<string, number>>({}); // per ognuno: quando posso salutarlo di nuovo (ms)
  const [adesso, setAdesso] = useState(0);
  const [trill, setTrill] = useState<{ chi: string; n: number } | null>(null);
  const inCorso = attivo && Object.values(prossimi).some((t) => t > adesso);
  useEffect(() => {
    if (!inCorso) return;
    const t = setInterval(() => setAdesso(Date.now()), 1000);
    return () => clearInterval(t);
  }, [inCorso]);
  const attesa = (chi: string) => Math.max(0, Math.ceil(((prossimi[chi] ?? 0) - adesso) / 1000));
  const saluta = (chi: string) => {
    const ora = Date.now(); // solo al tocco di un tasto, mai durante il disegno
    if (ora < (prossimi[chi] ?? 0)) return;
    setAdesso(ora);
    setProssimi((m) => ({ ...m, [chi]: ora + ATTESA_SALUTO_MS }));
    setTrill((t) => ({ chi, n: (t?.chi === chi ? t.n : 0) + 1 }));
    manda?.(chi);
  };
  return { attesa, saluta, trill };
}

// il pop-up «Chi guarda l'albero» con i tasti «Saluta»
export function PopUpPresenti({ aperto, persone, io, saluti, onChiudi }: { aperto: boolean; persone: { id: string; nome: string; look: Look | null }[]; io: string; saluti: ReturnType<typeof useSaluti>; onChiudi: () => void }) {
  const { attesa, saluta, trill } = saluti;
  return (
    <PopUp aperto={aperto} etichetta="titolo-presenti">
      <h2 id="titolo-presenti" className="font-titolo text-2xl leading-tight text-abete">Chi guarda l&apos;albero</h2>
      <p className="mt-4 text-[16px] leading-snug text-inchiostro/80">Tocca «Saluta»: a lei o a lui arriva un avviso grande. Puoi salutare ognuno una volta al minuto.</p>
      <ul className={`sfuma-v -mx-6 mt-2 flex max-h-[42dvh] flex-col gap-3 overflow-y-auto px-6 pt-5 pb-9 ${NASCONDI_SCROLL}`}>
        {persone.map((p) => (
          <li key={p.id} className="flex items-center gap-3">
            <motion.span key={`${p.id}-${trill?.chi === p.id ? trill.n : 0}`} animate={trill?.chi === p.id ? { rotate: [0, -14, 14, -10, 10, -5, 0], y: [0, -4, 0] } : {}} transition={{ duration: 0.6 }}><ToppaAvatar look={p.look} dimensione={48} nome={p.nome} /></motion.span>
            <span className="min-w-0 flex-1 truncate text-[16px] text-abete">{p.nome}{p.id === io && " (tu)"}</span>
            {p.id !== io && (
              <button onClick={() => saluta(p.id)} disabled={attesa(p.id) > 0} className="cucitura cliccabile stoffa-chiara relative flex h-14 w-[112px] flex-none items-center justify-center rounded-full font-titolo text-[18px]">
                <span className="relative">{attesa(p.id) > 0 ? `${attesa(p.id)} s` : "Saluta"}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      <Tasto onClick={onChiudi}>Ho finito</Tasto>
    </PopUp>
  );
}
