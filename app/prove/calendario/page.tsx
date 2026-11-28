"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pacchetto } from "@/components/giochi/pacchetto";
import { StellaNordica } from "@/components/ornamenti";
import { Icone, TastoTondo, TestataInterna, TitoloRiquadro } from "@/components/ui";
import { GIORNO } from "@/lib/giochi/avvento";
import { NOMI_PROVA } from "@/lib/prove";

/*
  BOZZE del calendario a 25 giorni (solo sala prove, da far scegliere a Marzia).
  Come se oggi fosse il 6° giorno: 1-5 passati (con chi ha vinto), 6 da scartare, 7-25 da arrivare.
  A) foglio da parete a pagine da 5 che si girano da sole sulla settimana di oggi
  B) griglia 5×5 da calendario dell'avvento
  C) fila di pacchetti che scorre col dito e si ferma su oggi
*/

const TOTALE = 25;
const OGGI = 6;
const ROMA = { timeZone: "Europe/Rome" } as const;

type Giorno = { n: number; data: number; stato: "passato" | "oggi" | "futuro"; vince: string | null };

function giorniFinti(): Giorno[] {
  const mezzanotte = new Date();
  mezzanotte.setHours(0, 0, 0, 0);
  return Array.from({ length: TOTALE }, (_, i) => {
    const n = i + 1;
    return {
      n,
      data: mezzanotte.getTime() + (n - OGGI) * GIORNO,
      stato: n < OGGI ? "passato" : n === OGGI ? "oggi" : "futuro",
      vince: n < OGGI ? NOMI_PROVA[(n - 1) % NOMI_PROVA.length].split(" ")[0] : null,
    };
  });
}

const settimana = (t: number) => new Date(t + GIORNO / 2).toLocaleDateString("it-IT", { ...ROMA, weekday: "short" });
const numero = (t: number) => new Date(t + GIORNO / 2).toLocaleDateString("it-IT", { ...ROMA, day: "numeric" });
const mese = (t: number) => new Date(t + GIORNO / 2).toLocaleDateString("it-IT", { ...ROMA, month: "long" });

// Il pacchetto nei tre stati (in bozza: oggi si scarta al tocco, gli altri non portano da nessuna parte)
function PacchettoGiorno({ g, scartato, onScarta }: { g: Giorno; scartato: boolean; onScarta: () => void }) {
  const riduci = useReducedMotion();
  if (g.stato === "passato")
    return (
      <div className="size-full opacity-45 grayscale" aria-disabled>
        <Pacchetto n={g.n} fase="aperto" className="size-full" />
      </div>
    );
  if (g.stato === "futuro") return <Pacchetto n={g.n} fase="chiuso" className="size-full" />;
  return (
    <motion.button
      type="button"
      onClick={onScarta}
      className="cliccabile block size-full rounded-[12px]"
      aria-label="Scarta il regalo di oggi"
      animate={riduci || scartato ? undefined : { rotate: [0, -4, 4, -2, 0] }}
      transition={{ duration: 0.6, repeat: Infinity, repeatDelay: 2.2 }}
    >
      <Pacchetto n={g.n} fase={scartato ? "apre" : "chiuso"} className="size-full" />
    </motion.button>
  );
}

function piedino(g: Giorno) {
  if (g.stato === "passato") return `vince ${g.vince}`;
  if (g.stato === "oggi") return <span className="font-medium text-vermiglio-scuro">Oggi!</span>;
  return `tra ${g.n - OGGI} g`;
}

// Casella-giorno piatta come nel calendario di oggi
function Casella({ g, children, compatta = false }: { g: Giorno; children: ReactNode; compatta?: boolean }) {
  const scambio = g.n === TOTALE;
  const oggi = g.stato === "oggi";
  return (
    <li
      className={`flex flex-col items-center rounded-[12px] border-[1.5px] border-dashed px-1 pt-2 pb-2 ${
        scambio ? "border-vermiglio/60 bg-[#fbf6ea]" : oggi ? "border-vermiglio/70 bg-[#fbf6ea]" : "border-abete/25 bg-[#fbf6ea]/60"
      }`}
    >
      {!compatta && <span className={`text-sm leading-tight ${scambio ? "font-medium text-vermiglio-scuro" : "text-inchiostro/70"}`}>{scambio ? "scambio!" : settimana(g.data)}</span>}
      <span className={`font-titolo leading-tight ${compatta ? "text-lg" : "text-2xl"} ${scambio || oggi ? "text-vermiglio" : "text-abete"}`}>{compatta ? g.n : numero(g.data)}</span>
      <div className={`mt-1 aspect-square w-full ${compatta ? "max-w-[52px]" : "max-w-[76px]"}`}>{children}</div>
      {!compatta && <span className="mt-2 min-h-[2.5em] text-center text-sm leading-tight text-inchiostro/80">{piedino(g)}</span>}
    </li>
  );
}

function Anelli() {
  return (
    <div className="pointer-events-none absolute inset-x-8 -top-3 flex justify-between" aria-hidden>
      {Array.from({ length: 7 }, (_, i) => (
        <span key={i} className="relative h-8 w-3">
          <span className="absolute bottom-0 left-1/2 size-3 -translate-x-1/2 rounded-full bg-abete-scuro/70" />
          <span className="absolute inset-x-0 top-0 h-6 rounded-full border-[2.5px] border-[#b59a6a] bg-transparent" />
        </span>
      ))}
    </div>
  );
}

// A) Foglio da parete a pagine da 5: si apre da solo sulla pagina di oggi
function BozzaPagine({ giorni, scartati, scarta }: BozzaProps) {
  const [pagina, setPagina] = useState(Math.floor((OGGI - 1) / 5));
  const [verso, setVerso] = useState(1);
  const pagine = Math.ceil(TOTALE / 5);
  const vai = (d: number) => {
    setVerso(d);
    setPagina((p) => Math.min(pagine - 1, Math.max(0, p + d)));
  };
  const qui = giorni.slice(pagina * 5, pagina * 5 + 5);
  return (
    <div className="feltro overflow-hidden px-4 pt-11 pb-4">
      <Anelli />
      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <TastoTondo etichetta="Settimana prima" icona={Icone.indietro} onClick={() => vai(-1)} disabled={pagina === 0} />
          <div className="text-center">
            <TitoloRiquadro className="capitalize">{mese(qui[0].data)}</TitoloRiquadro>
            <p className="text-sm text-inchiostro/70">
              giorni {qui[0].n}–{qui[qui.length - 1].n} di {TOTALE}
            </p>
          </div>
          <TastoTondo etichetta="Settimana dopo" icona={<span className="inline-block rotate-180">{Icone.indietro}</span>} onClick={() => vai(1)} disabled={pagina === pagine - 1} />
        </div>
        <AnimatePresence mode="wait" initial={false} custom={verso}>
          <motion.ol
            key={pagina}
            className="mt-4 grid grid-cols-3 gap-2"
            initial={{ opacity: 0, rotateX: verso > 0 ? -70 : 70, y: verso > 0 ? -20 : 20 }}
            animate={{ opacity: 1, rotateX: 0, y: 0 }}
            exit={{ opacity: 0, rotateX: verso > 0 ? 70 : -70, y: verso > 0 ? 20 : -20 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            style={{ transformOrigin: "top center", transformPerspective: 800 }}
          >
            {qui.map((g) => (
              <Casella key={g.n} g={g}>
                <PacchettoGiorno g={g} scartato={scartati.includes(g.n)} onScarta={() => scarta(g.n)} />
              </Casella>
            ))}
            {/* la sesta casella della pagina: i puntini delle pagine */}
            <li className="flex flex-col items-center justify-center gap-2 rounded-[12px] px-1" aria-label={`Pagina ${pagina + 1} di ${pagine}`}>
              <div className="flex gap-1.5">
                {Array.from({ length: pagine }, (_, i) => (
                  <span key={i} className={`size-2 rounded-full ${i === pagina ? "bg-vermiglio" : "bg-abete/25"}`} />
                ))}
              </div>
              <StellaNordica className="size-10 text-vermiglio/80" />
            </li>
          </motion.ol>
        </AnimatePresence>
      </div>
    </div>
  );
}

// B) Griglia 5×5: tutto il mese in una volta, caselle compatte
function BozzaGriglia({ giorni, scartati, scarta }: BozzaProps) {
  return (
    <div className="feltro px-3 pt-6 pb-4">
      <div className="relative">
        <TitoloRiquadro className="text-center">Calendario dell&apos;avvento</TitoloRiquadro>
        <p className="mt-1 text-center text-sm text-inchiostro/70">
          Oggi è il {OGGI}° giorno · tocca il pacchetto che dondola
        </p>
        <ol className="mt-4 grid grid-cols-5 gap-1.5">
          {giorni.map((g) => (
            <Casella key={g.n} g={g} compatta>
              <PacchettoGiorno g={g} scartato={scartati.includes(g.n)} onScarta={() => scarta(g.n)} />
            </Casella>
          ))}
        </ol>
        <p className="mt-3 text-center text-sm text-inchiostro/70">Il 25° è il giorno dello scambio.</p>
      </div>
    </div>
  );
}

// C) Fila che scorre col dito: si posiziona da sola su oggi
function BozzaFila({ giorni, scartati, scarta }: BozzaProps) {
  const fila = useRef<HTMLOListElement>(null);
  useEffect(() => {
    // solo la fila scorre (scrollIntoView muoverebbe anche la pagina)
    const f = fila.current;
    const el = f?.querySelector<HTMLElement>(`[data-n="${OGGI}"]`);
    if (f && el) f.scrollLeft = el.offsetLeft - (f.clientWidth - el.offsetWidth) / 2;
  }, []);
  return (
    <div className="feltro overflow-hidden py-6">
      <div className="relative">
        <TitoloRiquadro className="px-6 text-center">Mini giochi dell&apos;avvento</TitoloRiquadro>
        <p className="mt-1 px-6 text-center text-sm text-inchiostro/70">Scorri per vedere i giorni prima e dopo</p>
        <ol ref={fila} className="relative mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-[calc(50%-60px)] pb-2 [scrollbar-width:none]">
          {giorni.map((g) => (
            <div key={g.n} data-n={g.n} className="w-[120px] shrink-0 snap-center">
              <Casella g={g}>
                <PacchettoGiorno g={g} scartato={scartati.includes(g.n)} onScarta={() => scarta(g.n)} />
              </Casella>
            </div>
          ))}
        </ol>
        {/* la striscia dei 25 giorni sotto: dove sei */}
        <div className="mx-6 mt-3 flex gap-[3px]" aria-hidden>
          {giorni.map((g) => (
            <span key={g.n} className={`h-1.5 flex-1 rounded-full ${g.stato === "passato" ? "bg-abete/40" : g.stato === "oggi" ? "bg-vermiglio" : "bg-abete/15"}`} />
          ))}
        </div>
      </div>
    </div>
  );
}

type BozzaProps = { giorni: Giorno[]; scartati: number[]; scarta: (n: number) => void };

const BOZZE = [
  { id: "A", nome: "Pagine", testo: "Il foglio di oggi, a pagine da 5 giorni. Si apre da solo sulla settimana di oggi; le frecce girano la pagina.", C: BozzaPagine },
  { id: "B", nome: "Griglia", testo: "Tutti i 25 giorni in una griglia 5×5, come un calendario dell'avvento. Caselle più piccole, niente date.", C: BozzaGriglia },
  { id: "C", nome: "Fila", testo: "Una fila di pacchetti che scorre col dito e si ferma su oggi; sotto, la striscia dei 25 giorni.", C: BozzaFila },
] as const;

export default function BozzeCalendario() {
  const [giorni] = useState(giorniFinti);
  const [scelta, setScelta] = useState(0);
  const [scartati, setScartati] = useState<number[]>([]);
  const b = BOZZE[scelta];
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-16">
      <TestataInterna
        indietro="/prove"
        etichettaIndietro="Torna alla sala prove"
        contesto="Sala prove · bozze · come se oggi fosse il 6° giorno"
        titolo="Calendario a 25 giorni"
        sottotitolo="Tre idee da confrontare. Solo una bozza: i pacchetti non portano ai giochi."
      />
      <div className="mt-6 flex justify-between gap-2">
        {BOZZE.map((x, i) => (
          <button
            key={x.id}
            type="button"
            onClick={() => setScelta(i)}
            className={`cliccabile cucitura h-14 flex-1 rounded-[28px] font-titolo text-base ${i === scelta ? "bg-vermiglio text-crema" : "stoffa-chiara text-abete"}`}
            aria-pressed={i === scelta}
          >
            {x.nome}
          </button>
        ))}
      </div>
      <p className="mt-4 text-crema/85">{b.testo}</p>
      <div className="mt-6">
        <b.C giorni={giorni} scartati={scartati} scarta={(n) => setScartati((s) => (s.includes(n) ? s : [...s, n]))} />
      </div>
    </main>
  );
}
