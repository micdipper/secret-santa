"use client";

import { useEffect, useState } from "react";

// "Riduci movimento" del telefono, letto solo dopo che la pagina è montata e poi tenuto aggiornato:
// se la persona lo cambia mentre la pagina è aperta (o torna dalle Impostazioni) il valore cambia da solo.
// (Prima del montaggio vale null = "non lo so ancora": server e browser disegnano la stessa pagina, niente errore #418.)
export function useRiduciMovimento(): boolean | null {
  const [riduci, setRiduci] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const leggi = () => setRiduci(mq.matches);
    leggi();
    mq.addEventListener("change", leggi);
    document.addEventListener("visibilitychange", leggi); // tornando da Impostazioni
    return () => {
      mq.removeEventListener("change", leggi);
      document.removeEventListener("visibilitychange", leggi);
    };
  }, []);
  return riduci;
}
