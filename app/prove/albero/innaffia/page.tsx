"use client";

// Sala prove: la pagina dell'annaffio e i pop-up dei doni, con dati inventati (niente viene salvato).
// ?v=pannello (due annaffiate, bonus) · ?v=bonus (finite le due: si usa un bonus) · ?v=finite (tutto finito)
// ?v=doni (dono con cose + bonus, albero cresciuto) · ?v=doni-presto (stesso dono, albero ancora piccolo) · ?v=solo-bonus
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import AlberoGira, { ALTEZZA } from "@/components/albero/albero-gira";
import { AnimazioneAnnaffia, PannelloAnnaffia, PopUpDoni, ALTEZZA_PANNELLO, type Dono } from "@/components/albero/annaffia";
import { SfondoBaita } from "@/components/albero/sfondo-baita";
import { Icone } from "@/components/ui";
import { pianiDa } from "@/lib/albero";

const DONI: Dono[] = [
  { gioco: 8, posizione: 1, oggetti: ["p|fiocco|brina", "l|oro", "t|argento"], bonus: 3 },
  { gioco: 9, posizione: 5, oggetti: ["p|goccia|verde-oro|stelline"], bonus: 0 },
];
const SOLO_BONUS: Dono[] = [{ gioco: 12, posizione: 2, oggetti: [], bonus: 2 }];

function Prova() {
  const v = useSearchParams().get("v") ?? "pannello";
  const [aperti, setAperti] = useState(true);
  const [pioggia, setPioggia] = useState(0);
  const presto = v === "doni-presto" || v === "solo-bonus";
  const crescita = presto ? 0.18 : 0.43;
  const fatte = v === "pannello" || v.startsWith("doni") || v === "solo-bonus" ? 0 : 2;
  const bonus = v === "bonus" ? 3 : v === "finite" ? 0 : v === "solo-bonus" ? 2 : v.startsWith("doni") ? 3 : 3;
  const doni = !aperti ? [] : v === "doni" || v === "doni-presto" ? DONI : v === "solo-bonus" ? SOLO_BONUS : [];
  return (
    <main className="relative mx-auto h-[100dvh] w-full max-w-md overflow-clip bg-feltro" style={{ "--testata": "calc(env(safe-area-inset-top) + 80px)" } as React.CSSProperties}>
      <SfondoBaita notte={false} />
      <div className="absolute inset-x-0 top-0 flex items-end justify-center" style={{ bottom: ALTEZZA_PANNELLO - 8 }}>
        <div className="relative" style={{ height: "min(calc((100dvh - 230px) * 1.2), calc((100% - var(--testata) - 8px) / 0.955), calc(100vw * 1.32))" }}>
          <AlberoGira adatta altezza="100%" piani={pianiDa({ sbloccato: true, crescita })} notte={false} riduciMovimento />
          <div className="pointer-events-none absolute inset-x-0 bottom-0" style={{ height: `${((ALTEZZA - 102) / ALTEZZA) * 100}%` }}>
            <AnimazioneAnnaffia chiave={pioggia} valore="+1" alto={102} />
          </div>
        </div>
      </div>
      <header className="absolute inset-x-0 top-0 z-20 flex items-center px-5" style={{ paddingTop: "calc(env(safe-area-inset-top) + 24px)" }}>
        <Link href="/prove/albero/decora" aria-label="Indietro" className="tasto-tondo cucitura cliccabile stoffa-chiara">{Icone.indietro}</Link>
      </header>
      <PannelloAnnaffia crescita={crescita} fatteOggi={fatte} bonus={bonus} occupato={false} onAnnaffia={() => setPioggia((n) => n + 1)} />
      <PopUpDoni doni={doni} finito={v === "doni"} onChiudi={() => setAperti(false)} />
    </main>
  );
}

export default function Pagina() {
  return <Suspense><Prova /></Suspense>;
}
