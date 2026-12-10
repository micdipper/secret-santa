"use client";

import { useEffect, useState } from "react";
import { attesaStella, contoBreve, quandoStella } from "@/lib/stella";

// Nella scheda dell'albero: chi potrà mettere la stella, quando, e quanto manca. Senza secondi: si aggiorna ogni 20 secondi
// (con i secondi andrebbe ridisegnato ogni secondo per una cosa che nella scheda non serve; i secondi stanno nella scena).
export function ContoStella({ nome, tra }: { nome: string; tra: number }) {
  const [inizio, setInizio] = useState<number | null>(null);
  const [ora, setOra] = useState(0);
  useEffect(() => {
    const adesso = Date.now();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- l'orologio del telefono si legge solo dopo il caricamento (come il server non lo sa)
    setInizio(adesso);
    setOra(adesso);
    const t = setInterval(() => setOra(Date.now()), 20000);
    return () => clearInterval(t);
  }, []);
  if (inizio === null) return <>{nome} potrà mettere la stella tra poco</>;
  const resto = tra - (ora - inizio) / 1000;
  if (resto <= 0) return <>{nome} deve portare la stella fino in cima</>;
  return (
    <>
      {attesaStella(nome, quandoStella(new Date(inizio + tra * 1000), new Date(ora)))} · <span className="tabular-nums">tra {contoBreve(resto)}</span>
    </>
  );
}
