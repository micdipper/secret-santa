"use client";

import { useEffect } from "react";

// Le schermate che riempiono tutto lo schermo (l'albero) non devono mai far scorrere la pagina: sui telefoni, scorrendo, il browser
// nasconde la barra in alto e quella in basso, l'altezza dello schermo cambia e tutto si ridimensiona (e nell'app sulla Home
// non ci sono barre, quindi non deve succedere nemmeno lì). Bloccando lo scorrimento della pagina le barre restano dove sono.
export function useBloccaScorrimento() {
  useEffect(() => {
    const h = document.documentElement;
    const b = document.body;
    const prima = [h.style.overflow, b.style.overflow, h.style.overscrollBehavior, b.style.overscrollBehavior];
    h.style.overflow = b.style.overflow = "hidden";
    h.style.overscrollBehavior = b.style.overscrollBehavior = "none";
    return () => {
      [h.style.overflow, b.style.overflow, h.style.overscrollBehavior, b.style.overscrollBehavior] = prima;
    };
  }, []);
}
