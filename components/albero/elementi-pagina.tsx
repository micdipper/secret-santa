"use client";

// Pezzi di interfaccia dell'albero condivisi tra la pagina vera e la sala prove.
import { motion } from "framer-motion";
import { useEffect } from "react";
import { ToppaAvatar, type Look } from "@/components/avatar";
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

