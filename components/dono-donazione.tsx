"use client";

// Pop-up di ringraziamento per chi ha donato al sito (assegnato a mano nel database: group_members.dono_oro).
// Si vede una volta sola per posto nel gruppo (ricordato nel telefono). Il personaggio ha lo sfondo di feltro
// e, con una transizione morbida che sale dal basso a sinistra verso l'alto a destra, diventa oro olografico.

import { animate, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { PopUp } from "@/components/pop-up";
import { SFONDO_ORO, ToppaAvatar, normalizzaLook } from "@/components/avatar";
import { Tasto, TitoloRiquadro } from "@/components/ui";
import { leggi, scrivi } from "@/lib/memoria";

export const chiaveDonoVisto = (memberId: string) => `dono-oro-visto:${memberId}`;

// Maschera a fascia diagonale: p = 0 (tutto feltro) … 100 (tutto oro). Il bordo morbido è largo 30 punti.
export const mascheraOro = (p: number) =>
  `linear-gradient(to top right, #000 ${p - 30}%, transparent ${p}%)`;

// Nel pop-up il fondo parte di feltro (anche se lo sfondo oro è già acceso nel personaggio) e poi diventa oro.
const senzaOro = <T extends { accessori: string[] }>(l: T): T => ({ ...l, accessori: l.accessori.filter((a) => a !== SFONDO_ORO) });

export function DonoDonazione({ memberId, look, prova = false }: { memberId: string; look: unknown; prova?: boolean }) {
  const [aperto, setAperto] = useState(false);
  const strato = useRef<HTMLSpanElement>(null);
  const [ferma, setFerma] = useState(false);

  useEffect(() => {
    if (!prova && leggi<boolean>(chiaveDonoVisto(memberId), false)) return;
    const t = setTimeout(() => setAperto(true), prova ? 0 : 900); // dopo il caricamento della pagina
    return () => clearTimeout(t);
  }, [memberId, prova]);

  // il personaggio si anima: dopo un attimo il fondo diventa oro, da sotto a sinistra verso sopra a destra
  useEffect(() => {
    if (!aperto) return;
    const el = strato.current;
    if (!el) return;
    const imposta = (p: number) => {
      const m = mascheraOro(p);
      el.style.maskImage = m;
      el.style.setProperty("-webkit-mask-image", m);
    };
    const poco = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (poco) {
      imposta(130);
      return;
    }
    imposta(0);
    const c = animate(0, 130, { duration: 2.4, delay: 0.9, ease: [0.45, 0, 0.25, 1], onUpdate: imposta });
    return () => c.stop();
  }, [aperto]);

  const chiudi = () => {
    if (!prova) scrivi(chiaveDonoVisto(memberId), true);
    setAperto(false);
  };

  return (
    <PopUp aperto={aperto} etichetta="dono-titolo" className="text-center">
      <TitoloRiquadro>
        <span id="dono-titolo">Ti ringrazio</span>
      </TitoloRiquadro>
      <p className="mt-3">
        Grazie per aver donato qualcosa al sito: mi aiuta a tenerlo in piedi e a farlo crescere. Per ringraziarti ho preparato un dono tutto tuo: il fondo del tuo
        personaggio diventa oro olografico, e nessun altro ce l&apos;ha. Lo trovi nel guardaroba: puoi metterlo e toglierlo quando vuoi.
      </p>
      <p className="mt-3 font-titolo text-xl text-vermiglio">Marzia</p>
      <motion.div
        className="mt-6 flex justify-center"
        initial={{ scale: 0.7, rotate: -8, opacity: 0 }}
        animate={ferma ? { scale: 1, rotate: 0, opacity: 1 } : { scale: [0.7, 1.12, 1], rotate: [-8, 4, 0], opacity: 1 }}
        transition={{ duration: 0.9, delay: 0.2, ease: "easeOut" }}
        onAnimationComplete={() => setFerma(true)}
      >
        <ToppaAvatar look={senzaOro(normalizzaLook(look, memberId))} dimensione={144} oroRif={strato} nome="Il tuo personaggio" />
      </motion.div>
      <Tasto className="mt-6" onClick={chiudi}>
        Grazie a te!
      </Tasto>
    </PopUp>
  );
}
