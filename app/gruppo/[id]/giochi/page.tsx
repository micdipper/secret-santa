"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AvvisoStella } from "@/components/avviso-stella";
import { AvviaGiochi } from "@/components/avvia-giochi";
import { AnnunciVincitori } from "@/components/giochi/annuncio";
import { Benvenuto, type Finestra } from "@/components/giochi/calendario";
import { CalendarioAvvento, type GiornoAvvento } from "@/components/giochi/calendario-avvento";
import { infoGioco } from "@/lib/giochi/elenco";
import { Feltro, TastoLink, TestataInterna, TitoloRiquadro } from "@/components/ui";
import { caricaGiochi, caricaPersone, finestreDa, vittorieDa } from "@/lib/giochi/dati";
import { benvenutoVisto, GIORNO, segnaBenvenuto } from "@/lib/giochi/avvento";
import { scartoDa, statoDa, useOraServer } from "@/lib/giochi/ora";
import { clientSoloBrowser } from "@/lib/supabase/client";

// Mini giochi dell'avvento del gruppo: l'organizzatore li avvia (sezione aperta subito), il primo gioco parte alla mezzanotte, poi un regalo (gioco) al giorno.
export default function PaginaCalendario() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [nomeGruppo, setNomeGruppo] = useState("");
  const [organizzatore, setOrganizzatore] = useState(false);
  const [dati, setDati] = useState<{ attivi: boolean; finestre: Finestra[]; scarto: number } | null>(null);
  const [stellaPronta, setStellaPronta] = useState(false);

  const carica = useCallback(async () => {
    const supabase = clientSoloBrowser();
    const { data: s } = await supabase.auth.getSession();
    if (!s.session) return router.replace("/");
    const [g, giochi, persone, stella] = await Promise.all([
      supabase.from("groups").select("name, organizer_id").eq("id", id).maybeSingle(),
      caricaGiochi(supabase, id),
      caricaPersone(supabase, id),
      supabase.rpc("stella_luminosa", { p_group: id }),
    ]);
    if (!g.data || !giochi) return router.replace(`/gruppo/${id}`);
    setStellaPronta(!!stella.data?.pronta && !stella.data?.messa);
    setNomeGruppo(g.data.name);
    setOrganizzatore(g.data.organizer_id === s.session.user.id);
    setDati({ attivi: giochi.attivi, finestre: finestreDa(giochi, persone), scarto: scartoDa(giochi.ora_server) });
  }, [id, router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dati dal database (asincrono)
    carica();
    const torna = () => document.visibilityState === "visible" && carica();
    document.addEventListener("visibilitychange", torna);
    return () => document.removeEventListener("visibilitychange", torna);
  }, [carica]);

  const ora = useOraServer(dati?.scarto ?? 0);
  // a mezzanotte una finestrella si apre o si chiude: ricarico. Finché un vincitore non è deciso, ricarico ogni 8 s.
  const stati = dati?.finestre.map((f) => statoDa(f.apre, f.chiude, ora)).join() ?? "";
  const statiPrima = useRef(stati);
  useEffect(() => {
    if (statiPrima.current && stati !== statiPrima.current) carica();
    statiPrima.current = stati;
  }, [stati, carica]);
  const inAttesa = dati?.finestre.some((f) => statoDa(f.apre, f.chiude, ora) === "chiuso" && !f.deciso);
  useEffect(() => {
    if (!inAttesa) return;
    const t = setInterval(carica, 8000);
    return () => clearInterval(t);
  }, [inAttesa, carica]);

  // benvenuto: la prima volta che si apre il calendario (una volta per gruppo, ricordato nel telefono)
  const [benvenuto, setBenvenuto] = useState(false);
  const aperto = !!dati?.attivi && dati.finestre.length > 0; // avviati dall'organizzatore = calendario aperto
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memoria del telefono (solo nel browser)
    if (aperto && !benvenutoVisto(id)) setBenvenuto(true);
  }, [aperto, id]);

  if (!dati || !ora) return <main className="flex-1" />;
  // un giorno del calendario per ogni gioco: stato dall'orologio del server, esito da come è andata a chi guarda
  const giorni: GiornoAvvento[] = dati.finestre.map((f) => {
    const s = statoDa(f.apre, f.chiude, ora);
    return {
      n: f.n,
      data: f.apre,
      tra: Math.max(1, Math.ceil((f.apre - ora) / GIORNO)),
      stato: s === "chiuso" ? "passato" : s === "aperto" ? "oggi" : "futuro",
      nome: infoGioco(f.n)?.nome ?? `Gioco ${f.n}`,
      vincitore: f.vincitore?.nome ?? null,
      esito: f.vincitore?.mio ? "vinto" : f.mieiTentativi > 0 ? "perso" : "neutro",
      href: `/gruppo/${id}/giochi/${f.n}`,
    };
  });
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-16">
      <TestataInterna
        indietro={`/gruppo/${id}`}
        etichettaIndietro="Torna al gruppo"
        contesto={nomeGruppo}
        titolo="Mini giochi dell'avvento"
        sottotitolo="Un regalo da scartare ogni giorno."
      />
      <div className="mt-6">
        {aperto ? (
          <CalendarioAvvento giorni={giorni} gruppo={id} />
        ) : organizzatore ? (
          <Feltro>
            <TitoloRiquadro>I giochi non sono ancora partiti</TitoloRiquadro>
            <p className="mt-2">
              Quando li avvii si apre la sezione per tutto il gruppo, il primo gioco parte alla mezzanotte e poi ce n&apos;è uno al giorno per 25 giorni.
            </p>
            <div className="mt-5">
              <AvviaGiochi groupId={id} onAvviati={carica} />
            </div>
          </Feltro>
        ) : (
          <Feltro>
            <TitoloRiquadro>I giochi non sono ancora partiti</TitoloRiquadro>
            <p className="mt-2">Li avvia l&apos;organizzatore, quando vuole: appena parte il calendario lo trovi qui.</p>
          </Feltro>
        )}
      </div>
      {aperto && (
        <Feltro className="mt-6">
          <TitoloRiquadro>Come ottenere i doni</TitoloRiquadro>
          <p className="mt-2">Palline, luci, tinsel e doni per il personaggio: scopri con che probabilità arrivano e come sbloccare le luci arcobaleno.</p>
          <TastoLink href={`/gruppo/${id}/giochi/doni`} tipo="secondario" className="mt-5">
            Guarda le probabilità
          </TastoLink>
        </Feltro>
      )}
      <AvvisoStella groupId={id} pronta={stellaPronta && !benvenuto} />
      {/* chi ha vinto i giochi chiusi (dopo il benvenuto, se c'è) */}
      {!benvenuto && <AnnunciVincitori gruppo={id} vittorie={vittorieDa(dati.finestre)} />}
      {aperto && (
        <Benvenuto
          aperto={benvenuto}
          onChiudi={() => {
            segnaBenvenuto(id);
            setBenvenuto(false);
          }}
        />
      )}
    </main>
  );
}
