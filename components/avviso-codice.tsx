"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { PopUp } from "@/components/pop-up";
import { Tasto, TastoLink } from "@/components/ui";
import { oggiRoma } from "@/lib/date";
import { leggi, scrivi } from "@/lib/memoria";
import { clientSoloBrowser } from "@/lib/supabase/client";

// Per chi non ha ancora il codice di recupero (es. è entrato prima che esistesse): promemoria nella pagina
// principale del gruppo. "Più tardi" lo rimanda a domani. Si controlla ogni volta che si arriva in quella
// pagina: il layout del gruppo non si ricarica navigando, quindi un dato letto lì resterebbe vecchio.
export function AvvisoCodice({ groupId }: { groupId: string }) {
  const nellaPagina = usePathname() === `/gruppo/${groupId}`;
  const chiave = `codice-recupero-rimandato:${groupId}`;
  const [aperto, setAperto] = useState(false);

  useEffect(() => {
    if (!nellaPagina || leggi<string>(chiave, "") === oggiRoma()) return;
    let attivo = true;
    clientSoloBrowser()
      .rpc("ho_codice_recupero")
      .then(({ data }) => attivo && setAperto(data === false));
    return () => {
      attivo = false;
      setAperto(false);
    };
  }, [nellaPagina, chiave]);

  return (
    <PopUp aperto={aperto} etichetta="titolo-avviso-codice">
      <h2 id="titolo-avviso-codice" className="font-titolo text-2xl leading-tight text-balance text-abete">
        Crea il tuo codice di recupero
      </h2>
      <p className="mt-3 text-inchiostro/80">
        Se dimentichi la password, il codice è l&apos;unico modo per rientrare in questo gruppo: nessuno può recuperare l&apos;accesso al posto tuo. Ci
        vuole un minuto.
      </p>
      <div className="mt-5 flex flex-col gap-3">
        <TastoLink href={`/gruppo/${groupId}/sicurezza`}>Crea il codice</TastoLink>
        <Tasto
          tipo="secondario"
          onClick={() => {
            scrivi(chiave, oggiRoma());
            setAperto(false);
          }}
        >
          Più tardi
        </Tasto>
      </div>
    </PopUp>
  );
}
