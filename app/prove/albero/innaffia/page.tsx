"use client";

// Sala prove: la pagina dell'annaffio e i pop-up dei doni, con dati inventati (niente viene salvato).
// ?v=pannello (2 annaffiate + 5 bonus) · ?v=bonus (finite le due, restano i bonus) · ?v=finite (tutto finito)
// ?v=doni&s=bloccato|cresce|finito (più doni, si scorre) · ?v=dono-uno&s=… (un dono solo) · ?v=annaffia (animazione)
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import AlberoGira, { ALTEZZA } from "@/components/albero/albero-gira";
import { AnimazioneAnnaffia, BarraCrescita, ContaGocce } from "@/components/albero/annaffia";
import { SfondoBaita } from "@/components/albero/sfondo-baita";
import { DoniAlbero, type DonoAlbero, type StatoAlbero } from "@/components/giochi/doni-albero";
import { Icone, Tasto } from "@/components/ui";
import { pianiDa } from "@/lib/albero";

const DONI: DonoAlbero[] = [{ gioco: 8, posizione: 1, oggetti: ["p|fiocco|brina|", "l|oro", "t|argento"], bonus: 3 }];
const DONO_UNO: DonoAlbero[] = [{ gioco: 9, posizione: 5, oggetti: ["p|goccia|verde-oro|stelline"], bonus: 0 }];

function Prova() {
  const q = useSearchParams();
  const v = q.get("v") ?? "pannello";
  const stato = (q.get("s") ?? "cresce") as StatoAlbero;
  const [pioggia, setPioggia] = useState(0);
  useEffect(() => {
    if (v !== "annaffia") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- parte da sola l'animazione
    setPioggia(1);
  }, [v]);
  const restano = v === "pannello" || v === "annaffia" ? 2 : v === "finite" ? 0 : v === "bonus" ? 0 : 2;
  const bonus = v === "finite" ? 0 : 5;
  const nulla = restano + bonus === 0;
  const doni = v === "doni" ? DONI : v === "dono-uno" ? DONO_UNO : [];
  return (
    <main className="relative mx-auto h-[100dvh] w-full max-w-md overflow-clip bg-feltro" style={{ "--testata": "calc(env(safe-area-inset-top) + 80px)" } as React.CSSProperties}>
      <SfondoBaita notte={false} />
      <div className="absolute inset-x-0 top-0 bottom-[104px] flex items-end justify-center">
        <div className="relative" style={{ height: "min(calc((100dvh - 230px) * 1.2), calc((100% - var(--testata) - 8px) / 0.955), calc(100vw * 1.32))" }}>
          <AlberoGira adatta altezza="100%" piani={pianiDa({ sbloccato: true, crescita: 0.43 })} notte={false} riduciMovimento />
          <div className="pointer-events-none absolute inset-x-0 bottom-0" style={{ height: `${((ALTEZZA - 102) / ALTEZZA) * 100}%` }}>
            <AnimazioneAnnaffia chiave={pioggia} valore="+1" alto={102} />
          </div>
        </div>
      </div>
      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5" style={{ paddingTop: "calc(env(safe-area-inset-top) + 24px)" }}>
        <Link href="/prove/albero/decora" aria-label="Indietro" className="tasto-tondo cucitura cliccabile stoffa-chiara">{Icone.indietro}</Link>
        <BarraCrescita crescita={0.43} />
        <span className="size-14" aria-hidden="true" />
      </header>
      <div className="absolute top-[100px] left-5 z-20 flex flex-col items-start gap-2">
        <ContaGocce n={restano} etichetta="Annaffiate di oggi" />
        <ContaGocce n={bonus} oro etichetta="Annaffiate bonus" />
      </div>
      <section className="absolute inset-x-0 bottom-0 z-30 px-5" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 16px)" }}>
        <Tasto onClick={() => setPioggia((n) => n + 1)} disabled={nulla}>{nulla ? "A domani!" : "Annaffia"}</Tasto>
      </section>
      {doni.length > 0 && <DoniAlbero key={v + stato} gruppo={null} prova={{ doni, stato }} />}
    </main>
  );
}

export default function Pagina() {
  return <Suspense><Prova /></Suspense>;
}
