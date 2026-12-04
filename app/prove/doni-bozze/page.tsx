"use client";

import { LOOK_BASE, ToppaAvatar } from "@/components/avatar";
import { CardRegalo, type StileCard } from "@/components/card-regalo";
import { Scribble } from "@/components/carta";
import { SchedeDoni } from "@/components/bozze/doni";
import { TastoLink, TestataInterna } from "@/components/ui";

// Bozze dei doni nuovi e delle card (PIANO-GIOCHI.md sezione 12): da far approvare a Marzia, NON collegate al sito.
const STILI: [StileCard, string][] = [
  ["classica", "Oggi (nuovo schema)"],
  ["nordica", "Nordica · gioco 8 (Il vassoio dell'elfo)"],
  ["vintage", "Vintage · gioco 14 (Il francobollo)"],
  ["olografica", "Olografica · gioco 10 (Luci sull'albero)"],
];

export default function BozzeDoni() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-16">
      <TestataInterna indietro="/prove" etichettaIndietro="Torna alla sala prove" contesto="Sala prove · bozze" titolo="Doni nuovi" sottotitolo="Disegni da approvare: non sono ancora nel sito." />
      <div className="mt-6">
        <SchedeDoni />
      </div>
      <h2 className="mt-8 font-titolo text-2xl text-crema">La card del tuo Secret Santa</h2>
      <p className="mt-1 text-sm text-crema/80">Davanti e dietro con lo stesso schema, l&apos;occhio sempre nello stesso punto. Poi le tre versioni nuove (si sceglieranno dal guardaroba).</p>
      {STILI.map(([stile, nome]) => (
        <div key={stile} className="mt-6">
          <p className="text-xs text-crema/70">{nome}</p>
          {(["fronte", "retro"] as const).map((faccia) => (
            <CardRegalo
              key={faccia}
              groupId={`bozza-${stile}-${faccia}`}
              stile={stile}
              forza={faccia}
              toppa={<ToppaAvatar look={{ ...LOOK_BASE, capelli: 2, coloreCapelli: 2, maglione: 4 }} nome="Franka" />}
              titolo={<Scribble tipo="sottolineato">Franka</Scribble>}
              azioni={
                <>
                  <TastoLink href="/prove/doni-bozze">Guarda la sua bacheca</TastoLink>
                  <TastoLink href="/prove/doni-bozze" tipo="secondario" className="mt-3">
                    Rivedi la sua card
                  </TastoLink>
                </>
              }
            />
          ))}
        </div>
      ))}
    </main>
  );
}
