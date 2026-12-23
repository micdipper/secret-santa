"use client";

import { useState } from "react";
import { normalizzaLook } from "@/components/avatar";
import { AnnunciVincitori } from "@/components/giochi/annuncio";
import { type DonoAlbero, type StatoAlbero } from "@/components/giochi/doni-albero";
import { Benvenuto } from "@/components/giochi/calendario";
import { CalendarioAvvento, type GiornoAvvento } from "@/components/giochi/calendario-avvento";
import { GIORNO } from "@/lib/giochi/avvento";
import { infoGioco } from "@/lib/giochi/elenco";
import { Tasto, TastoLink, TestataInterna } from "@/components/ui";
import { useOraServer } from "@/lib/giochi/ora";
import { NOMI_PROVA } from "@/lib/prove";

// Sala prove del calendario a 25 giorni: come se oggi fosse il 6° giorno.
// Si scartano tutti i regali (anche quelli futuri); i giochi già pronti si giocano senza limiti
// e non si salva niente; gli altri dicono "presto".
const OGGI = 6;
const NOMI_IN_ARRIVO = [
  "Il barattolo delle palline", "La tombola", "Il vetro appannato", "Biscotti allo zenzero", "Dolcetti in fila",
  "Le tre tazze", "Il trenino", "Il vassoio dell'elfo", "Rompi il ghiaccio", "Luci sull'albero",
  "Pacchi sul nastro", "Parole ricamate", "Il gomitolo", "Il francobollo", "Il conto dell'elfo",
];

function giorniFinti(): GiornoAvvento[] {
  const mezzanotte = new Date();
  mezzanotte.setHours(0, 0, 0, 0);
  return Array.from({ length: 25 }, (_, i) => {
    const n = i + 1;
    const info = infoGioco(n); // senza = ancora da fare
    return {
      n,
      data: mezzanotte.getTime() + (n - OGGI) * GIORNO,
      stato: n < OGGI ? "passato" : n === OGGI ? "oggi" : "futuro",
      nome: info?.nome ?? NOMI_IN_ARRIVO[n - 1],
      vincitore: n < OGGI ? (n === 2 || n === 5 ? "Tu" : NOMI_PROVA[(n - 1) % NOMI_PROVA.length]) : null,
      // in prova: il 2 e il 5 li "vinci" tu, l'1 e il 3 li perdi, il 4 non l'hai giocato
      esito: n === 2 || n === 5 ? "vinto" : n === 4 ? "neutro" : "perso",
      href: info ? `/prove/giochi/${n}` : null,
    };
  });
}

// doni di prova: il 1° posto del gioco 8 (3 cose + 3 annaffiate bonus) il 5° del gioco 9 (una pallina) e il 1° del gioco 10 (7ª vittoria: luci arcobaleno)
const DONI_PROVA: DonoAlbero[] = [
  { gioco: 8, posizione: 1, oggetti: ["p|fiocco|brina|", "l|oro", "t|argento"], bonus: 3 },
  { gioco: 9, posizione: 5, oggetti: ["p|goccia|verde-oro|stelline"], bonus: 0 },
  // la 7ª vittoria: oltre ai soliti doni, le luci arcobaleno (una scheda in più)
  { gioco: 10, posizione: 1, oggetti: ["p|goccia|verde-oro|stelline", "l|arcobaleno"], bonus: 3 },
];
const STATI_PROVA: { stato: StatoAlbero; testo: string }[] = [
  { stato: "bloccato", testo: "Doni: albero non ancora sbloccato" },
  { stato: "cresce", testo: "Doni: albero che sta crescendo" },
  { stato: "finito", testo: "Doni: albero cresciuto" },
];

export default function ProvaCalendario() {
  const [doni, setDoni] = useState<{ n: number; stato: StatoAlbero } | null>(null);
  const [giorni] = useState(giorniFinti);
  const [benvenuto, setBenvenuto] = useState(true); // in sala prove si vede ogni volta
  const [annunci, setAnnunci] = useState(0); // 0 = nessuno; ogni prova rimonta gli annunci
  const ora = useOraServer(0);
  if (!ora) return <main className="flex-1" />;
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-16">
      <TestataInterna
        indietro="/prove"
        etichettaIndietro="Torna alla sala prove"
        contesto="Sala prove · come se oggi fosse il 6° giorno"
        titolo="Mini giochi dell'avvento"
        sottotitolo="Qui si scartano tutti i regali, anche quelli dei giorni che devono ancora arrivare. I giochi già pronti si aprono; gli altri sono in arrivo. Niente viene salvato."
      />
      <TastoLink href="/prove/giochi/26" className="mt-6">
        Prova la bozza «Notte al Polo»
      </TastoLink>
      <div className="mt-6">
        <CalendarioAvvento giorni={giorni} gruppo={null} sempreAperti />
      </div>
      <Tasto tipo="secondario" className="mt-6" onClick={() => setAnnunci((a) => a + 1)}>
        Prova i doni con i vincitori
      </Tasto>
      {STATI_PROVA.map((x) => (
        <Tasto key={x.stato} tipo="secondario" className="mt-3" onClick={() => setDoni((d) => ({ n: (d?.n ?? 0) + 1, stato: x.stato }))}>
          {x.testo}
        </Tasto>
      ))}
      {doni && <AnnunciVincitori key={`d${doni.n}`} gruppo={null} vittorie={[]} prova={{ doni: DONI_PROVA, stato: doni.stato }} />}
      {annunci > 0 && (
        <AnnunciVincitori
          key={annunci}
          gruppo={null}
          prova={{ doni: DONI_PROVA, stato: "cresce" }}
          vittorie={[
            { n: 1, nome: NOMI_PROVA[0], look: normalizzaLook(null, NOMI_PROVA[0]), mio: false },
            { n: 5, nome: "Tu", look: normalizzaLook(null, "tu-prova"), mio: true },
          ]}
          onFinito={() => setAnnunci(0)}
        />
      )}
      <Benvenuto aperto={benvenuto} onChiudi={() => setBenvenuto(false)} />
    </main>
  );
}
