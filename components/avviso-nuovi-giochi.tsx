"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PopUp } from "@/components/pop-up";
import { Tasto, TitoloRiquadro } from "@/components/ui";
import { NUMERO_GIOCHI } from "@/lib/giochi/avvento";

// Pop-up "Sono arrivati nuovi giochi!": una volta per gruppo su ogni telefono, ai membri dei gruppi che con la data attuale
// dello scambio (a meno di 25 giorni) non farebbero in tempo a giocarli tutti e hanno ancora la data modificabile.
// Nessuna data si sposta da sola. (Testo da confermare con Marzia prima della pubblicazione.)
const memoria = (groupId: string) => `nuovi-giochi-visto:${groupId}`;

export function AvvisoNuoviGiochi({ groupId, organizzatore, persi }: { groupId: string; organizzatore: boolean; persi: number }) {
  const router = useRouter();
  const [aperto, setAperto] = useState(false);
  useEffect(() => {
    if (persi <= 0) return;
    try {
      if (localStorage.getItem(memoria(groupId))) return;
    } catch {}
    const t = setTimeout(() => setAperto(true), 900); // dopo il caricamento della pagina
    return () => clearTimeout(t);
  }, [persi, groupId]);

  function chiudi() {
    try {
      localStorage.setItem(memoria(groupId), "1");
    } catch {}
    setAperto(false);
  }

  return (
    <PopUp aperto={aperto} etichetta="nuovi-giochi-titolo" className="text-center">
      <TitoloRiquadro>
        <span id="nuovi-giochi-titolo">Sono arrivati nuovi giochi!</span>
      </TitoloRiquadro>
      <p className="mt-3">
        Ora i mini giochi sono {NUMERO_GIOCHI}, uno al giorno fino allo scambio. Con la data di adesso {persi === 1 ? "1 gioco non farebbe in tempo a essere giocato" : `${persi} giochi non farebbero in tempo a essere giocati`}.
      </p>
      <p className="mt-3">La data sul sito è solo indicativa: il regalo ve lo scambiate quando preferite, anche prima o dopo.</p>
      {organizzatore ? (
        <>
          <p className="mt-3">Se volete giocarli tutti, sposta la data più avanti.</p>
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
          <p className="mt-3">Se vi va di giocarli tutti, chiedete all&apos;organizzatore di spostare la data più avanti.</p>
          <Tasto className="mt-6" onClick={chiudi}>
            Ho capito
          </Tasto>
        </>
      )}
    </PopUp>
  );
}
