"use client";

// Sala prove: la card "Il tuo regalo è per…" con l'occhio e il pop-up delle novità del sito (non si salva niente).
import { useState } from "react";
import { CardRegalo } from "@/components/card-regalo";
import { Scribble } from "@/components/carta";
import { ToppaAvatar } from "@/components/avatar";
import { NovitaSito } from "@/components/novita-sito";
import { Tasto, TastoLink, TestataInterna } from "@/components/ui";

export default function ProvaAggiornamenti() {
  const [giro, setGiro] = useState(0);
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-16">
      <TestataInterna
        indietro="/prove"
        etichettaIndietro="Torna alla sala prove"
        contesto="Sala prove · niente viene salvato"
        titolo="Card e novità"
        sottotitolo="L'occhio sulla card di chi hai pescato e il pop-up con le novità dell'ultimo aggiornamento."
      />
      <CardRegalo
        groupId="prova"
        toppa={<ToppaAvatar look={null} nome="Giulia Rossi" />}
        titolo={<Scribble tipo="sottolineato">Giulia Rossi</Scribble>}
        azioni={
          <>
            <TastoLink href="/prove/aggiornamenti">Guarda la sua bacheca</TastoLink>
            <TastoLink href="/prova-busta" tipo="secondario" className="mt-3">
              Rivedi la sua card
            </TastoLink>
          </>
        }
      />
      <Tasto tipo="secondario" className="mt-6" onClick={() => setGiro((g) => g + 1)}>
        Rivedi le novità
      </Tasto>
      <NovitaSito key={giro} prova />
    </main>
  );
}
