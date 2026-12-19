"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Campo, Errore, Tasto } from "@/components/ui";
import { estraiCodiceInvito } from "@/lib/codice-invito";

// «Entra in un gruppo»: serve soprattutto all'app aggiunta alla Home dell'iPhone, che ha una memoria separata da Safari
// (non conosce i gruppi già aperti) e non può aprire i link d'invito: si incolla il link e si va alla pagina dell'invito.
export function EntraInGruppo() {
  const router = useRouter();
  const [aperto, setAperto] = useState(false);
  const [testo, setTesto] = useState("");
  const [errore, setErrore] = useState("");

  function vai(e: React.FormEvent) {
    e.preventDefault();
    const codice = estraiCodiceInvito(testo);
    if (!codice) {
      setErrore("Non riconosco questo link. Incolla il link d'invito che ti hanno mandato.");
      return;
    }
    router.push(`/invito/${codice}`);
  }

  if (!aperto)
    return (
      <Tasto tipo="secondario" className="mt-3" onClick={() => setAperto(true)}>
        Entra in un gruppo
      </Tasto>
    );
  return (
    <form onSubmit={vai} className="mt-5 flex flex-col gap-3">
      <Campo
        id="link-invito"
        etichetta="Link d'invito"
        aiuto="Incolla qui il link che ti ha mandato l'organizzatore o un amico. Se sei già nel gruppo, toccherai il tuo nome e metterai la tua password."
        value={testo}
        onChange={(e) => {
          setTesto(e.target.value);
          setErrore("");
        }}
        placeholder="https://…/invito/…"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />
      {errore && <Errore>{errore}</Errore>}
      <Tasto type="submit" tipo="secondario">
        Apri il gruppo
      </Tasto>
    </form>
  );
}
