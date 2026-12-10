"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PopUp } from "@/components/pop-up";
import { Tasto, TitoloRiquadro } from "@/components/ui";

// Pop-up nei mini giochi a giochi finiti: la stella luminosa aspetta all'albero (una volta per gruppo su ogni telefono).
// (Testo da confermare con Marzia prima della pubblicazione.)
const memoria = (groupId: string) => `stella-avviso:${groupId}`;

export function AvvisoStella({ groupId, pronta }: { groupId: string; pronta: boolean }) {
  const router = useRouter();
  const [aperto, setAperto] = useState(false);
  useEffect(() => {
    if (!pronta) return;
    try {
      if (localStorage.getItem(memoria(groupId))) return;
    } catch {}
    const t = setTimeout(() => setAperto(true), 900);
    return () => clearTimeout(t);
  }, [pronta, groupId]);

  function chiudi() {
    try {
      localStorage.setItem(memoria(groupId), "1");
    } catch {}
    setAperto(false);
  }

  return (
    <PopUp aperto={aperto} etichetta="stella-avviso-titolo" className="text-center">
      <TitoloRiquadro>
        <span id="stella-avviso-titolo">I giochi sono finiti!</span>
      </TitoloRiquadro>
      <p className="mt-3">Vai a dare un&apos;occhiata all&apos;albero di Natale e aspetta che ci siano tutti: sta per succedere qualcosa.</p>
      <Tasto
        className="mt-6"
        onClick={() => {
          chiudi();
          router.push(`/gruppo/${groupId}/albero`);
        }}
      >
        Vediamo
      </Tasto>
      <Tasto tipo="secondario" className="mt-3" onClick={chiudi}>
        Più tardi
      </Tasto>
    </PopUp>
  );
}
