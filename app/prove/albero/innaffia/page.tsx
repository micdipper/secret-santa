"use client";

// Sala prove: la pagina VERA dell'albero con un database finto in memoria (niente viene salvato).
// Parte con l'albero quasi cresciuto: annaffia (prima le due di oggi, poi i bonus) fino al 100%, compare il pop-up
// di congratulazioni e «Aggiorna la pagina» la trasforma nella versione con gli addobbi.
// ?v=cresciuto parte direttamente con l'albero cresciuto; ?v=stella-attesa è lo stesso ma la stella si sblocca dopo 30 secondi; ?v=stella anche con la stella luminosa accesa (la porti tu: sei Marzia). Per ricominciare ricarica la pagina del browser.
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import AlberoPagina, { type Persona } from "@/components/albero/albero-pagina";
import { lookIniziale } from "@/components/avatar";
import { creaRpcProva } from "@/lib/albero-prova";

const NOMI = ["Marzia", "Anna", "Bruno", "Carla"];
const PERSONE: Persona[] = NOMI.map((nome, i) => ({ id: `m${i}`, nome, look: lookIniziale(nome) }));

function Prova() {
  const v = useSearchParams().get("v");
  const stella = v === "stella" || v === "stella-attesa";
  const cresciuto = v === "cresciuto" || stella;
  const rpc = useMemo(() => creaRpcProva({ persone: PERSONE.length, crescita: cresciuto ? 1 : 0.95, bonus: 5, stella: stella ? "m0" : undefined, sbloccaTra: v === "stella-attesa" ? 30 : 0 }), [cresciuto, stella, v]);
  const [versione, setVersione] = useState(0); // «Aggiorna la pagina»: si rimonta la pagina e riparte dallo stato attuale
  return <AlberoPagina key={versione} groupId="prova" nomeGruppo="Sala prove" io="m0" persone={PERSONE} rpc={rpc} indietro="/prove" onAggiorna={() => setVersione((v) => v + 1)} />;
}

export default function Pagina() {
  return (
    <Suspense>
      <Prova />
    </Suspense>
  );
}
