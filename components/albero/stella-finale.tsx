"use client";

// La scena della stella luminosa: velo leggero (l'albero si vede ancora), rotazione bloccata dal velo, un giro finale
// dell'albero, coriandoli, chi riceve la stella e gli altri che guardano insieme.
import confetti from "canvas-confetti";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Comandi } from "@/components/albero/albero-gira";
import { ToppaAvatar } from "@/components/avatar";
import type { Persona } from "@/components/albero/albero-pagina";
import { Tasto } from "@/components/ui";
import { fotoStella, motivoStella, titoloStella } from "@/lib/stella";

export default function StellaFinale({ aperto, chi, guardano, nomeGruppo, comandi, fermo, onChiudi }: { aperto: boolean; chi: Persona | null; guardano: Persona[]; nomeGruppo: string; comandi: React.RefObject<Comandi | null>; fermo: boolean; onChiudi: () => void }) {
  const [errore, setErrore] = useState<string | null>(null);
  const giro = useRef(0);

  // giro finale dell'albero (2 giri che rallentano) e coriandoli; con "riduci movimento" niente giro
  useEffect(() => {
    if (!aperto || fermo) return;
    const inizio = performance.now();
    const durata = 3200;
    const passo = (t: number) => {
      const p = Math.min(1, (t - inizio) / durata);
      comandi.current?.gira(Math.PI * 4 * (1 - Math.pow(1 - p, 3)));
      if (p < 1) giro.current = requestAnimationFrame(passo);
      else confetti({ particleCount: 90, spread: 80, origin: { y: 0.35 }, colors: ["#ffd45a", "#e5481e", "#f1e4c8"] });
    };
    giro.current = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(giro.current);
  }, [aperto, fermo, comandi]);

  const nome = chi?.nome ?? null;
  const condividi = async () => {
    setErrore(null);
    const blob = await fotoStella(nomeGruppo, nome);
    if (!blob) return setErrore("Non riesco a preparare la foto.");
    const file = new File([blob], "stella-luminosa.png", { type: "image/png" });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: titoloStella(nome) });
      else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "stella-luminosa.png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setErrore("Non sono riuscito a condividere la foto.");
    }
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {aperto && (
        <motion.div className="fixed inset-0 z-[400] flex flex-col justify-end bg-gradient-to-t from-[#0d1a11]/95 via-[#0d1a11]/70 to-transparent px-5" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 16px)" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-labelledby="stella-titolo">
          <motion.div className="mx-auto flex w-full max-w-sm flex-col items-center gap-3 text-center" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: fermo ? 0 : 3.2, type: "spring", stiffness: 200, damping: 20 }}>
            {chi && <span className="rounded-full ring-4 ring-[#ffd45a]"><ToppaAvatar look={chi.look} dimensione={88} nome={chi.nome} /></span>}
            <h2 id="stella-titolo" className="font-titolo text-[32px] leading-tight text-crema">{titoloStella(nome)}</h2>
            <p className="text-[16px] text-crema">{motivoStella(nome)}</p>
            {guardano.length > 0 && (
              <div className="flex flex-col items-center gap-1" aria-label="Stanno guardando con te">
                <div className="flex">{guardano.slice(0, 5).map((p, i) => <span key={p.id} className={`${i ? "-ml-2" : ""} rounded-full ring-2 ring-[#0d1a11]`}><ToppaAvatar look={p.look} dimensione={32} nome={p.nome} /></span>)}</div>
                <span className="text-[14px] text-crema">{guardano.length === 1 ? "Un'altra persona guarda con te" : `${guardano.length} persone guardano con te`}</span>
              </div>
            )}
            {errore && <p role="alert" className="text-[14px] text-[#ffb4a0]">{errore}</p>}
            <Tasto onClick={condividi} tipo="secondario">Condividi la foto</Tasto>
            <Tasto onClick={onChiudi}>Ho finito</Tasto>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
