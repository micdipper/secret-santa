"use client";

import { useState } from "react";
import { ToppaAvatar, lookIniziale } from "@/components/avatar";
import { DonoDonazione } from "@/components/dono-donazione";
import { Tasto, TestataInterna } from "@/components/ui";

// Sala prove del dono per chi ha donato: il pop-up di ringraziamento (si rivede quante volte vuoi) e lo sfondo oro nella lista.
export default function ProvaDonoOro() {
  const [chiave, setChiave] = useState(0);
  const look = lookIniziale("donatore-prova");
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-16">
      <TestataInterna
        indietro="/prove"
        etichettaIndietro="Torna alla sala prove"
        contesto="Sala prove · niente viene salvato"
        titolo="Dono per chi ha donato"
        sottotitolo="Lo sfondo oro olografico accanto a uno normale, e il pop-up di ringraziamento."
      />
      <div className="mt-6 flex justify-center gap-6">
        <ToppaAvatar look={look} dimensione={96} oro />
        <ToppaAvatar look={look} dimensione={96} />
      </div>
      <Tasto className="mt-8" onClick={() => setChiave((k) => k + 1)}>
        Rivedi il pop-up
      </Tasto>
      <DonoDonazione key={chiave} memberId="prova" look={look} prova />
    </main>
  );
}
