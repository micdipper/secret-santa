"use client";

import { useState } from "react";
import { normalizzaLook } from "@/components/avatar";
import { AnnunciVincitori } from "@/components/giochi/annuncio";
import { Benvenuto } from "@/components/giochi/calendario";
import { CalendarioAvvento, type GiornoAvvento } from "@/components/giochi/calendario-avvento";
import { GIORNO } from "@/lib/giochi/avvento";
import { GIOCHI, GIOCHI_NUOVI } from "@/lib/giochi/elenco";
import { Tasto, TestataInterna } from "@/components/ui";
import { useOraServer } from "@/lib/giochi/ora";
import { NOMI_PROVA } from "@/lib/prove";

// Sala prove del calendario a 25 giorni: come se oggi fosse il 6° giorno.
// Si scartano tutti i regali (anche quelli futuri); i giochi già pronti (giorni 16-25) si giocano senza limiti
// e non si salva niente; gli altri dicono "presto".
const OGGI = 6;
const NOMI_NUOVI = [
  "Il barattolo delle palline", "La tombola", "Il vetro appannato", "Biscotti allo zenzero", "Dolcetti in fila",
  "Le tre tazze", "Il trenino", "Il vassoio dell'elfo", "Rompi il ghiaccio", "Luci sull'albero",
  "Pacchi sul nastro", "Parole ricamate", "Il gomitolo", "Il francobollo", "Il conto dell'elfo",
];

function giorniFinti(): GiornoAvvento[] {
  const mezzanotte = new Date();
  mezzanotte.setHours(0, 0, 0, 0);
  return Array.from({ length: 25 }, (_, i) => {
    const n = i + 1;
    const pronto = n >= 16; // 16-20 = blocco E, 21-25 = i 5 già sul sito (nel database ancora 1-5 fino a F8)
    const numero = n > 20 ? n - 20 : n; // numero del gioco nella sala prove
    return {
      n,
      data: mezzanotte.getTime() + (n - OGGI) * GIORNO,
      stato: n < OGGI ? "passato" : n === OGGI ? "oggi" : "futuro",
      nome: n > 20 ? GIOCHI[n - 21].nome : n >= 16 ? GIOCHI_NUOVI[n - 16].nome : NOMI_NUOVI[n - 1],
      vincitore: n < OGGI ? (n === 2 || n === 5 ? "Tu" : NOMI_PROVA[(n - 1) % NOMI_PROVA.length]) : null,
      // in prova: il 2 e il 5 li "vinci" tu, l'1 e il 3 li perdi, il 4 non l'hai giocato
      esito: n === 2 || n === 5 ? "vinto" : n === 4 ? "neutro" : "perso",
      href: pronto ? `/prove/giochi/${numero}` : null,
    };
  });
}

export default function ProvaCalendario() {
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
        sottotitolo="Qui si scartano tutti i regali, anche quelli dei giorni che devono ancora arrivare. Si giocano già i giorni 16-25; gli altri sono in arrivo. Niente viene salvato."
      />
      <div className="mt-6">
        <CalendarioAvvento giorni={giorni} gruppo={null} sempreAperti />
      </div>
      <Tasto tipo="secondario" className="mt-6" onClick={() => setAnnunci((a) => a + 1)}>
        Prova l&apos;annuncio dei vincitori
      </Tasto>
      {annunci > 0 && (
        <AnnunciVincitori
          key={annunci}
          gruppo={null}
          vittorie={[
            { n: 1, nome: NOMI_PROVA[0], look: normalizzaLook(null, NOMI_PROVA[0]), mio: false },
            { n: 5, nome: "Tu", look: normalizzaLook(null, "tu-prova"), mio: true },
          ]}
          onFinito={() => setAnnunci(0)}
        />
      )}
      <Benvenuto giorni={25 - OGGI} aperto={benvenuto} onChiudi={() => setBenvenuto(false)} />
    </main>
  );
}
