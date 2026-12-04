"use client";

// I doni dell'albero che arrivano dai minigiochi: stesso pop-up dell'annuncio del vincitore (feltro, coriandoli, fanfara).
// Ogni gioco chiuso a cui hai giocato ti dà delle cose per l'albero (e ai primi tre delle annaffiate bonus):
// ognuna è una scheda; con più doni si scorre col dito e ogni scheda ha il suo tasto.
// Quelli già mostrati sono ricordati nel telefono (doni-visti:<gruppo>); gruppo = null (sala prove) = non si ricorda niente.
import confetti from "canvas-confetti";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Goccia } from "@/components/albero/annaffia";
import {
  FiguraVoce,
  nomeVoce,
  voceDaChiave,
} from "@/components/albero/scatolone";
import { Tasto, TitoloRiquadro } from "@/components/ui";
import { infoGioco } from "@/lib/giochi/elenco";
import { leggi, scrivi } from "@/lib/memoria";
import { suoni } from "@/lib/suoni";
import { clientSoloBrowser } from "@/lib/supabase/client";

export type DonoAlbero = {
  gioco: number;
  posizione: number;
  oggetti: string[];
  bonus: number;
};
export type StatoAlbero = "bloccato" | "cresce" | "finito"; // piantina non ancora sbloccata · si annaffia · cresciuto

const chiave = (gruppo: string) => `doni-visti:${gruppo}`;

type Scheda =
  | { tipo: "cosa"; chiave: string; nome: string }
  | { tipo: "bonus"; n: number; nome: string };

// le schede di un gioco: una per ogni cosa, e una per le annaffiate bonus (che ad albero già cresciuto non servono più)
export function schedeDi(d: DonoAlbero, stato: StatoAlbero): Scheda[] {
  const cose: Scheda[] = d.oggetti.map((c) => ({
    tipo: "cosa",
    chiave: c,
    nome: nomeVoce(voceDaChiave("x", c)),
  }));
  if (d.bonus > 0 && stato !== "finito")
    cose.push({
      tipo: "bonus",
      n: d.bonus,
      nome:
        d.bonus === 1 ? "Un'annaffiata bonus" : `${d.bonus} annaffiate bonus`,
    });
  return cose;
}

function Testo({ s, stato }: { s: Scheda; stato: StatoAlbero }) {
  const t =
    s.tipo === "cosa"
      ? stato === "finito"
        ? "La trovi nel tuo scatolone, sotto l'albero."
        : stato === "cresce"
          ? "Potrai appenderla quando l'albero sarà cresciuto: annaffialo ogni giorno per farlo crescere."
          : "Per addobbare l'albero deve prima crescere: appena la piantina si sveglia, annaffiala ogni giorno."
      : stato === "cresce"
        ? "Si aggiungono alle tue due annaffiate di ogni giorno: usale per far crescere l'albero più in fretta."
        : "Ti aspettano: quando la piantina si sveglia, comincia ad annaffiarla dalla sezione dell'albero e usale per farla crescere.";
  return <p className="mt-3 text-[16px] leading-snug text-inchiostro">{t}</p>;
}

function Figura({ s }: { s: Scheda }) {
  return (
    <motion.span
      className="mt-2 inline-flex h-28 min-w-28 items-center justify-center"
      initial={{ scale: 0.5, rotate: -10 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 11, delay: 0.15 }}
    >
      {s.tipo === "cosa" ? (
        <FiguraVoce v={voceDaChiave("x", s.chiave)} dim={84} />
      ) : (
        <span className="flex items-center justify-center gap-1">
          {Array.from({ length: Math.min(s.n, 3) }, (_, i) => (
            <Goccia key={i} oro dim={s.n > 1 ? 44 : 64} />
          ))}
        </span>
      )}
    </motion.span>
  );
}

// Il pop-up di un gioco: le schede si scorrono con il dito
export function PopUpDoniGioco({
  dono,
  stato,
  onVai,
  onChiudi,
}: {
  dono: DonoAlbero;
  stato: StatoAlbero;
  onVai: (s: Scheda) => void;
  onChiudi: () => void;
}) {
  const schede = schedeDi(dono, stato);
  const info = infoGioco(dono.gioco);
  const [corrente, setCorrente] = useState(0);
  const corsia = useRef<HTMLDivElement>(null);
  const molti = schede.length > 1;
  return (
    <motion.div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-inchiostro/60 px-5"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label={`Doni del gioco ${dono.gioco}`}
    >
      <motion.div
        className="feltro max-h-[calc(100dvh-32px)] w-full max-w-sm overflow-y-auto p-6 text-center"
        initial={{ scale: 0.7, y: 40, rotate: -4 }}
        animate={{ scale: 1, y: 0, rotate: 0 }}
        exit={{ scale: 0.8, opacity: 0 }}
        transition={{ type: "spring", stiffness: 220, damping: 16 }}
      >
        <p className="text-sm text-inchiostro/70">
          Gioco {dono.gioco}
          {info ? ` · ${info.nome}` : ""}
        </p>
        <TitoloRiquadro className="mt-1">
          {molti
            ? `Hai ricevuto ${schede.length} doni!`
            : "Hai ricevuto un dono!"}
        </TitoloRiquadro>
        <div
          ref={corsia}
          className="-mx-6 mt-2 flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onScroll={(e) =>
            setCorrente(
              Math.round(
                e.currentTarget.scrollLeft / e.currentTarget.clientWidth,
              ),
            )
          }
        >
          {schede.map((s, i) => (
            <div
              key={i}
              className="w-full flex-none snap-center px-6 pb-3"
              aria-label={`Dono ${i + 1} di ${schede.length}`}
            >
              <Figura s={s} />
              <p className="mt-2">
                Ricevi in dono:{" "}
                <span className="etichetta-stoffa bg-senape font-titolo text-inchiostro">
                  {s.nome}
                </span>
              </p>
              <Testo s={s} stato={stato} />
              <Tasto
                tipo={stato === "bloccato" ? "grigio" : "primario"}
                className="mt-4"
                disabled={stato === "bloccato"}
                onClick={() => onVai(s)}
              >
                {s.tipo === "bonus" ? "Vai ad annaffiare" : "Vai all'albero"}
              </Tasto>
            </div>
          ))}
        </div>
        {molti && (
          <>
            <div className="mt-2 flex justify-center gap-2" aria-hidden="true">
              {schede.map((_, i) => (
                <span
                  key={i}
                  className={`size-2.5 rounded-full transition-colors ${i === corrente ? "bg-vermiglio" : "bg-inchiostro/25"}`}
                />
              ))}
            </div>
            <p className="mt-2 text-[14px] text-inchiostro/70">
              Scorri con il dito per vederli tutti
            </p>
          </>
        )}
        <Tasto tipo="secondario" className="mt-4" onClick={onChiudi}>
          Chiudi
        </Tasto>
      </motion.div>
    </motion.div>
  );
}

// Da mettere nelle pagine dei giochi: riscuote i doni dei giochi chiusi e li mostra uno dopo l'altro, dal più vecchio.
export function DoniAlbero({
  gruppo,
  prova,
}: {
  gruppo: string | null;
  prova?: { doni: DonoAlbero[]; stato: StatoAlbero };
}) {
  const router = useRouter();
  const [doni, setDoni] = useState<DonoAlbero[]>(prova?.doni ?? []);
  const [stato, setStato] = useState<StatoAlbero>(prova?.stato ?? "bloccato");
  const [chiusi, setChiusi] = useState<number[]>([]);

  useEffect(() => {
    if (!gruppo) return;
    let vivo = true;
    (async () => {
      const supabase = clientSoloBrowser();
      const { data: elenco } = await supabase.rpc("riscuoti_tutti_doni", {
        p_group: gruppo,
      });
      const { data: albero } = await supabase.rpc("get_albero", {
        p_group: gruppo,
      });
      if (!vivo || !Array.isArray(elenco)) return;
      const visti = leggi<number[]>(chiave(gruppo), []);
      setStato(
        !albero?.albero?.sbloccato
          ? "bloccato"
          : albero.albero.finito
            ? "finito"
            : "cresce",
      );
      setChiusi(visti);
      setDoni(elenco as DonoAlbero[]);
    })();
    return () => {
      vivo = false;
    };
  }, [gruppo]);

  const ora = [...doni]
    .sort((a, b) => a.gioco - b.gioco)
    .find((d) => !chiusi.includes(d.gioco));
  const vuoto = !!ora && schedeDi(ora, stato).length === 0;
  const quale = ora && !vuoto ? ora.gioco : null;

  useEffect(() => {
    if (quale === null) return;
    suoni.fanfara();
    confetti({
      particleCount: 90,
      spread: 80,
      origin: { y: 0.4 },
      colors: ["#e5481e", "#e9a81c", "#f3e8cf", "#2c4a32"],
      zIndex: 80,
    });
  }, [quale]);

  function chiudi(gioco: number) {
    if (gruppo)
      scrivi(chiave(gruppo), [
        ...new Set([...leggi<number[]>(chiave(gruppo), []), gioco]),
      ]);
    setChiusi((c) => [...c, gioco]);
  }
  // un gioco senza niente da mostrare si salta da solo
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- si passa al gioco dopo
    if (ora && vuoto) chiudi(ora.gioco);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ora?.gioco, vuoto]);

  return (
    <AnimatePresence>
      {ora && !vuoto && (
        <PopUpDoniGioco
          key={ora.gioco}
          dono={ora}
          stato={stato}
          onChiudi={() => chiudi(ora.gioco)}
          onVai={() => {
            chiudi(ora.gioco);
            router.push(
              gruppo ? `/gruppo/${gruppo}/albero` : "/prove/albero/decora",
            );
          }}
        />
      )}
    </AnimatePresence>
  );
}
