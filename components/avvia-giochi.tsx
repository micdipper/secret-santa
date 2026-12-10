"use client";

import { useEffect, useState } from "react";
import { PopUp } from "@/components/pop-up";
import { Tasto, TitoloRiquadro } from "@/components/ui";
import { NUMERO_GIOCHI } from "@/lib/giochi/avvento";
import { clientSoloBrowser } from "@/lib/supabase/client";

// "Avvia i mini giochi" (solo organizzatore): apre la sezione per tutti. Il primo gioco parte alla mezzanotte, poi uno al giorno.
// Il database dice quanti giochi non farebbero in tempo prima della chiusura del sito (31 gennaio): in quel caso si avvisa.
export function AvviaGiochi({ groupId, onAvviati }: { groupId: string; onAvviati: () => void }) {
  const [aperto, setAperto] = useState(false);
  const [persi, setPersi] = useState<number | null>(null);
  const [invio, setInvio] = useState(false);
  const [errore, setErrore] = useState("");

  useEffect(() => {
    if (!aperto) return;
    let attivo = true;
    clientSoloBrowser()
      .rpc("giochi_persi_avvio", { p_group: groupId })
      .then(({ data }) => attivo && setPersi(typeof data === "number" ? data : 0));
    return () => {
      attivo = false;
    };
  }, [aperto, groupId]);

  async function avvia() {
    setInvio(true);
    setErrore("");
    const { error } = await clientSoloBrowser().rpc("avvia_giochi", { p_group: groupId });
    setInvio(false);
    if (error) return setErrore(error.message.includes("già stati avviati") ? "I mini giochi sono già partiti." : "Non sono riuscito ad avviarli. Riprova.");
    setAperto(false);
    onAvviati();
  }

  function chiudi() {
    setAperto(false);
    setPersi(null);
    setErrore("");
  }

  return (
    <>
      <Tasto onClick={() => setAperto(true)}>Avvia i mini giochi</Tasto>
      <PopUp aperto={aperto} etichetta="avvia-giochi-titolo" tipo="alertdialog">
        <TitoloRiquadro>
          <span id="avvia-giochi-titolo">Avviare i mini giochi?</span>
        </TitoloRiquadro>
        <p className="mt-3">
          Da adesso la sezione si apre per tutto il gruppo. Il primo gioco parte alla mezzanotte, poi ce n&apos;è uno al giorno per {NUMERO_GIOCHI} giorni.
        </p>
        <p className="mt-3">Una volta avviati non si possono fermare né rifare.</p>
        {persi !== null && persi > 0 && (
          <p className="mt-3 font-medium text-vermiglio-scuro" role="alert">
            Il sito sta per chiudere: {persi === 1 ? "1 gioco" : `${persi} giochi`} su {NUMERO_GIOCHI} non {persi === 1 ? "riuscirà" : "riusciranno"} a essere {persi === 1 ? "giocato" : "giocati"}, e con {persi === 1 ? "lui" : "loro"} i doni in palio.
          </p>
        )}
        {errore && (
          <p className="mt-3 text-vermiglio-scuro" role="alert">
            {errore}
          </p>
        )}
        <Tasto className="mt-6" onClick={avvia} disabled={invio || persi === null}>
          {invio ? "Avvio…" : "Sì, avvia"}
        </Tasto>
        <Tasto tipo="secondario" className="mt-3" onClick={chiudi} disabled={invio}>
          Non ancora
        </Tasto>
      </PopUp>
    </>
  );
}
