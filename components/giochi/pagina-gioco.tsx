"use client";

import confetti from "canvas-confetti";
import { useEffect, useRef, useState } from "react";
import { ToppaAvatar } from "@/components/avatar";
import { AnnunciVincitori } from "@/components/giochi/annuncio";
import { Classifica, Pallini, posizioni, type Riga } from "@/components/giochi/classifica";
import { Partita, type Esito } from "@/components/giochi/partita";
import { PopUp } from "@/components/pop-up";
import { Errore, Feltro, Tasto, TestataInterna, TitoloRiquadro } from "@/components/ui";
import { TENTATIVI, infoGioco, testoPunti, type InfoGioco } from "@/lib/giochi/elenco";
import { nomeVoce, voceDaChiave } from "@/components/albero/scatolone";
import { unisciNomi } from "@/lib/giochi/frasi";
import { durataBreve, giornoGioco, statoDa } from "@/lib/giochi/ora";
import { suoni } from "@/lib/suoni";

export type Avvio =
  | { seme: number; fine: (punteggio: number, stats: Record<string, number> | null) => Promise<Esito> }
  | { errore: string }
  | { manutenzione: true }; // interruttore del database: i giochi sono fermi

/*
  Pagina di un gioco (vera o sala prove): regole, tentativi, "Gioca", partita a tutto schermo,
  classifica in diretta; dopo la chiusura il vincitore.
  I dati arrivano da chi la usa: qui si disegna e basta.
*/
export function PaginaGioco({
  info,
  gruppo = null,
  contesto,
  indietro,
  etichettaIndietro,
  apre,
  chiude,
  ora,
  deciso,
  vincitoriIds,
  mieiDoni,
  righe,
  io,
  mieiTentativi,
  illimitati = false,
  avvia,
}: {
  info: InfoGioco;
  gruppo?: string | null; // per ricordare nel telefono l'annuncio del vincitore già visto
  contesto: string;
  indietro: string;
  etichettaIndietro: string;
  apre: number;
  chiude: number;
  ora: number; // ora del server
  deciso: boolean; // chiuso e senza partite ancora in corso: il vincitore è definitivo
  mieiDoni?: { posizione: number; chiavi: string[]; bonus: number } | null; // i doni dell'albero che ho già riscosso per questo gioco (null = non ancora)
  vincitoriIds?: string[]; // dal database, tutti i pari merito (se manca li calcolo dalla classifica: sala prove)
  righe: Riga[];
  io: string | null;
  mieiTentativi: number;
  illimitati?: boolean; // sala prove
  avvia: () => Promise<Avvio>;
}) {
  const stato = statoDa(apre, chiude, ora);
  const [partita, setPartita] = useState<{ seme: number; fine: Extract<Avvio, { seme: number }>["fine"]; n: number } | null>(null);
  const [errore, setErrore] = useState("");
  const [manutenzione, setManutenzione] = useState(false);
  const avviando = useRef(false);
  const rimasti = TENTATIVI - mieiTentativi;

  async function gioca() {
    if (avviando.current) return;
    avviando.current = true;
    setErrore("");
    const r = await avvia().catch(() => ({ errore: "Non riesco a iniziare la partita: controlla la connessione." }));
    avviando.current = false;
    if ("manutenzione" in r) {
      setPartita(null);
      setManutenzione(true);
      return;
    }
    if ("errore" in r) {
      setPartita(null);
      setErrore(r.errore);
      return;
    }
    setPartita((p) => ({ seme: r.seme, fine: r.fine, n: (p?.n ?? 0) + 1 }));
  }

  // coriandoli quando salgo al primo posto
  const pos = io ? posizioni(righe)[io] : null;
  const posPrima = useRef<number | null | undefined>(undefined);
  useEffect(() => {
    if (posPrima.current !== undefined && pos === 1 && posPrima.current !== 1 && !partita) {
      confetti({ particleCount: 100, spread: 80, origin: { y: 0.55 }, colors: ["#e5481e", "#e9a81c", "#f3e8cf", "#2c4a32"] });
      suoni.fanfara();
    }
    if (!partita) posPrima.current = pos;
  }, [pos, partita]);

  // ex aequo: i vincitori sono tutti quelli col punteggio migliore (> 0)
  const vincitori = !deciso
    ? []
    : vincitoriIds !== undefined
      ? righe.filter((r) => vincitoriIds.includes(r.memberId))
      : righe.filter((r) => (r.migliore ?? 0) > 0 && r.migliore === righe[0].migliore);
  const vincitore = vincitori[0];

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-16">
      <TestataInterna indietro={indietro} etichettaIndietro={etichettaIndietro} contesto={contesto} titolo={info.nome} />

      <Feltro className="mt-6">
        {stato === "bloccato" && (
          <>
            <TitoloRiquadro>Si apre tra {durataBreve(apre - ora)}</TitoloRiquadro>
            <p className="mt-2">
              Si gioca {giornoGioco(apre)}, da mezzanotte a mezzanotte. Il dono? <em>{info.indizio}</em>
            </p>
          </>
        )}

        {stato === "aperto" && (
          <>
            <p>{info.storia}</p>
            <p className="mt-4 text-sm text-inchiostro/80">
              Il dono? <em>{info.indizio}</em> Chiude tra {durataBreve(chiude - ora)}.
            </p>
            {!illimitati && (
              <div className="mt-4 flex items-center gap-3 text-abete">
                <Pallini usati={mieiTentativi} />
                <span className="text-sm text-inchiostro/80">Ogni partita iniziata conta come tentativo.</span>
              </div>
            )}
            <div className="mt-5 flex flex-col gap-3">
              <Errore>{errore}</Errore>
              {illimitati || rimasti > 0 ? (
                <Tasto onClick={gioca}>{mieiTentativi === 0 || illimitati ? "Gioca" : `Riprova (${rimasti} ${rimasti === 1 ? "rimasto" : "rimasti"})`}</Tasto>
              ) : (
                <p className="font-medium text-abete">Hai usato i {TENTATIVI} tentativi: ora fai il tifo dalla classifica.</p>
              )}
            </div>
          </>
        )}

        {stato === "chiuso" &&
          (!deciso ? (
            <>
              <TitoloRiquadro>Gioco chiuso</TitoloRiquadro>
              <p className="mt-2">Aspetto che finisca chi sta ancora giocando l&apos;ultima partita…</p>
            </>
          ) : vincitore ? (
            <div className="flex items-center gap-4">
              <span className="flex flex-none -space-x-4">
                {vincitori.slice(0, 3).map((v) => (
                  <ToppaAvatar key={v.memberId} look={v.look} dimensione={vincitori.length > 1 ? 56 : 72} nome={v.nome} />
                ))}
              </span>
              <div className="min-w-0">
                <p className="text-sm text-inchiostro/70">{vincitori.length > 1 ? "Hanno vinto a pari merito" : "Ha vinto"}</p>
                <TitoloRiquadro>{unisciNomi(vincitori.map((v) => v.nome))}</TitoloRiquadro>
                <p className="text-sm text-inchiostro/80">
                  {testoPunti(info.n, vincitore.migliore ?? 0).filter(Boolean).join(" · ")}{info.formatta ? "" : " punti"} · dono: <strong>{info.nomePremio}</strong>
                </p>
              </div>
            </div>
          ) : (
            <>
              <TitoloRiquadro>Nessun vincitore</TitoloRiquadro>
              <p className="mt-2">Nessuno ha fatto punti: il dono resta nel sacco.</p>
            </>
          ))}
      </Feltro>

      {stato === "chiuso" && deciso && io && (
        <RisultatoMio
          righe={righe}
          io={io}
          n={info.n}
          vinto={vincitori.some((v) => v.memberId === io)}
          nomePremio={info.nomePremio}
          doni={mieiDoni ?? null}
        />
      )}

      <section className="mt-8">
        <div className="flex items-center gap-2">
          <h2 className="font-titolo text-2xl">{stato === "chiuso" ? "Classifica finale" : "Classifica"}</h2>
          {stato === "aperto" && (
            <span className="ml-auto flex items-center gap-2 text-sm text-crema/80">
              <span className="size-2 animate-pulse rounded-full bg-vermiglio" /> in diretta
            </span>
          )}
        </div>
        <div className="mt-4">
          <Classifica righe={righe} io={io} n={info.n} />
        </div>
      </section>

      {vincitore && (
        <AnnunciVincitori
          gruppo={gruppo}
          vittorie={[{ n: info.n, nome: unisciNomi(vincitori.map((v) => v.nome)), look: vincitore.look, mio: vincitori.some((v) => v.memberId === io), pari: vincitori.slice(1).map((v) => ({ nome: v.nome, look: v.look })) }]}
        />
      )}

      <PopUp aperto={manutenzione} etichetta="manutenzione-titolo" tipo="alertdialog">
        <TitoloRiquadro>
          <span id="manutenzione-titolo">Giochi in manutenzione</span>
        </TitoloRiquadro>
        <p className="mt-3">I mini giochi sono in manutenzione: stiamo sistemando alcune cose. Arriveranno presto, promesso!</p>
        <Tasto className="mt-6" onClick={() => setManutenzione(false)}>
          Ok, aspetto
        </Tasto>
      </PopUp>

      {partita && (
        <Partita
          key={partita.n}
          info={info}
          seme={partita.seme}
          onFine={partita.fine}
          onRiprova={gioca}
          onChiudi={() => setPartita(null)}
        />
      )}
    </main>
  );
}

// Com'è andata a me in un gioco già chiuso: posizione, punteggio e doni ricevuti (si trova qui anche nei giorni passati)
function RisultatoMio({ righe, io, n, vinto, nomePremio, doni }: { righe: Riga[]; io: string; n: number; vinto: boolean; nomePremio: string; doni: { posizione: number; chiavi: string[]; bonus: number } | null }) {
  const mia = righe.find((r) => r.memberId === io);
  const pos = posizioni(righe)[io];
  const giocatori = righe.filter((r) => r.migliore !== null).length;
  const cose = doni ? doni.chiavi.map((c) => nomeVoce(voceDaChiave("x", c))) : [];
  return (
    <Feltro className="mt-6">
      <TitoloRiquadro>Il tuo risultato</TitoloRiquadro>
      {mia?.migliore == null || pos == null ? (
        <p className="mt-2">Non hai giocato a questo gioco, quindi niente doni.</p>
      ) : (
        <>
          <p className="mt-2">
            Sei in posizione <strong>{pos}</strong> su {giocatori}, con {testoPunti(n, mia.migliore).filter(Boolean).join(" · ")}
            {infoGioco(n)?.formatta ? "" : " punti"}.
          </p>
          {(vinto || cose.length > 0 || (doni?.bonus ?? 0) > 0) && (
            <ul className="mt-3 flex flex-col gap-2">
              {vinto && (
                <li>
                  <span className="etichetta-stoffa bg-senape font-titolo text-inchiostro">{nomePremio}</span> <span className="text-sm text-inchiostro/80">dono per il tuo personaggio</span>
                </li>
              )}
              {cose.map((c, i) => (
                <li key={i}>
                  <span className="etichetta-stoffa bg-abete font-titolo text-crema">{c}</span> <span className="text-sm text-inchiostro/80">per l&apos;albero</span>
                </li>
              ))}
              {(doni?.bonus ?? 0) > 0 && (
                <li>
                  <span className="etichetta-stoffa bg-abete font-titolo text-crema">{doni!.bonus === 1 ? "Un'annaffiata bonus" : `${doni!.bonus} annaffiate bonus`}</span>
                </li>
              )}
            </ul>
          )}
        </>
      )}
    </Feltro>
  );
}
