"use client";

import { CardAttuale, CardNordica, CardOlografica, CardVintage } from "@/components/bozze/card";
import { SchedeDoni } from "@/components/bozze/doni";
import { TestataInterna } from "@/components/ui";

// Bozze dei doni nuovi (PIANO-GIOCHI.md sezione 12): da far approvare a Marzia, NON collegate al sito.
export default function BozzeDoni() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-16">
      <TestataInterna indietro="/prove" etichettaIndietro="Torna alla sala prove" contesto="Sala prove · bozze" titolo="Doni nuovi" sottotitolo="Disegni da approvare: non sono ancora nel sito." />
      <div className="mt-6">
        <SchedeDoni />
      </div>
      <h2 className="mt-8 font-titolo text-2xl text-crema">Le tre card</h2>
      <p className="mt-1 text-sm text-crema/80">La card &quot;Il tuo regalo è per…&quot; di oggi e le tre nuove (si sceglieranno dal guardaroba).</p>
      <div className="mt-4 space-y-5">
        <div><p className="mb-1 text-xs text-crema/70">Oggi</p><CardAttuale /></div>
        <div><p className="mb-1 text-xs text-crema/70">Nordica · gioco 8 (Il vassoio dell&apos;elfo)</p><CardNordica /></div>
        <div><p className="mb-1 text-xs text-crema/70">Vintage · gioco 14 (Il francobollo)</p><CardVintage /></div>
        <div><p className="mb-1 text-xs text-crema/70">Olografica · gioco 10 (Luci sull&apos;albero)</p><CardOlografica /></div>
      </div>
    </main>
  );
}
