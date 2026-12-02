"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PopUp } from "@/components/pop-up";
import { Tasto, TitoloRiquadro } from "@/components/ui";
import { NUMERO_GIOCHI } from "@/lib/giochi/avvento";

// Pop-up "Sono arrivati nuovi giochi!": una volta per telefono, ai membri dei gruppi che con la data attuale
// perdono dei giochi e hanno ancora la data modificabile. Nessuna data si sposta da sola.
// (Testo da confermare con Marzia prima della pubblicazione.)
const MEMORIA = "nuovi-giochi-visto";

export function AvvisoNuoviGiochi({ groupId, organizzatore, persi }: { groupId: string; organizzatore: boolean; persi: number }) {
  const router = useRouter();
  const [aperto, setAperto] = useState(false);
  useEffect(() => {
    if (persi <= 0) return;
    try {
      if (localStorage.getItem(MEMORIA)) return;
    } catch {}
    const t = setTimeout(() => setAperto(true), 900); // dopo il caricamento della pagina
    return () => clearTimeout(t);
  }, [persi]);

  function chiudi() {
    try {
      localStorage.setItem(MEMORIA, "1");
    } catch {}
    setAperto(false);
  }

  return (
    <PopUp aperto={aperto} etichetta="nuovi-giochi-titolo" className="text-center">
      <TitoloRiquadro>
        <span id="nuovi-giochi-titolo">Sono arrivati nuovi giochi!</span>
      </TitoloRiquadro>
      <p className="mt-3">
        Il sito è in prova e cresce di giorno in giorno: ora i mini giochi sono {NUMERO_GIOCHI}, uno al giorno fino allo scambio. Con la data di adesso ne perdereste {persi}.
      </p>
      <p className="mt-3">La data è solo un traguardo: il regalo ve lo scambiate quando volete, anche prima o dopo.</p>
      {organizzatore ? (
        <>
          <p className="mt-3">Se vuoi giocarli tutti, sposta la data più in là.</p>
          <Tasto
            className="mt-6"
            onClick={() => {
              chiudi();
              router.push(`/gruppo/${groupId}/organizza`);
            }}
          >
            Cambia la data
          </Tasto>
          <Tasto tipo="secondario" className="mt-3" onClick={chiudi}>
            Lascio così
          </Tasto>
        </>
      ) : (
        <>
          <p className="mt-3">Parlatene tra voi e chiedete all&apos;organizzatore di spostare la data, se vi va di giocarli tutti.</p>
          <Tasto className="mt-6" onClick={chiudi}>
            Ho capito
          </Tasto>
        </>
      )}
    </PopUp>
  );
}
