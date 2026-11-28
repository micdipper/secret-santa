"use client";

import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pacchetto } from "@/components/giochi/pacchetto";
import { StellaNordica } from "@/components/ornamenti";
import { Icone, TastoTondo, TestataInterna, TitoloRiquadro } from "@/components/ui";
import { GIORNO } from "@/lib/giochi/avvento";
import { NOMI_PROVA } from "@/lib/prove";

/*
  BOZZA del calendario a 25 giorni (solo sala prove).
  Come se oggi fosse il 6° giorno: 1-5 passati (con chi ha vinto), 6 da scartare, 7-25 da arrivare.
  Tre viste che ognuno sceglie coi tastini tondi in alto a destra (ricordata nel telefono):
  - Pagine: 5 giorni per pagina, si apre sulla settimana di oggi; si sfoglia col dito o con le frecce;
  - Griglia: 25 giorni in 5×5;
  - Fila: pacchetti che scorrono col dito; quelli lontani dal centro si sfocano prima della cucitura.
*/

const TOTALE = 25;
const OGGI = 6;
const ROMA = { timeZone: "Europe/Rome" } as const;
const MEMORIA = "calendario-vista";

type Giorno = { n: number; data: number; stato: "passato" | "oggi" | "futuro"; vince: string | null };
type Vista = "pagine" | "griglia" | "fila";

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
      <span className={`leading-tight ${compatta ? "text-[11px]" : "text-sm"} ${scambio ? "font-medium text-vermiglio-scuro" : "text-inchiostro/70"}`}>{scambio && !compatta ? "scambio!" : settimana(g.data)}</span>
      <span className={`font-titolo leading-tight ${compatta ? "text-lg" : "text-2xl"} ${scambio || oggi ? "text-vermiglio" : "text-abete"}`}>{numero(g.data)}</span>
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

// ---------- Tastini per cambiare vista: piccoli bottoni tondi di stoffa, quello scelto è cerchiato (come i campioni del guardaroba) ----------
const ICONE_VISTA: Record<Vista, ReactNode> = {
  pagine: (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <rect x="5" y="6" width="14" height="14" rx="2" />
      <path d="M8 3v5M16 3v5M8 12h3M13 12h3M8 16h3" strokeLinecap="round" />
    </svg>
  ),
  griglia: (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor">
      {[4, 10, 16].flatMap((x) => [4, 10, 16].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="4" height="4" rx="1" />))}
    </svg>
  ),
  fila: (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <rect x="8" y="6" width="8" height="12" rx="2" />
      <path d="M4 8v8M20 8v8" strokeLinecap="round" />
    </svg>
  ),
};
const NOMI_VISTA: Record<Vista, string> = { pagine: "Vista a pagine", griglia: "Vista a griglia", fila: "Vista a fila" };

function SceltaVista({ vista, onVista }: { vista: Vista; onVista: (v: Vista) => void }) {
  return (
    <div className="flex gap-2" role="group" aria-label="Come vedere il calendario">
      {(Object.keys(NOMI_VISTA) as Vista[]).map((v) => (
        <button
          key={v}
          type="button"
          aria-label={NOMI_VISTA[v]}
          title={NOMI_VISTA[v]}
          aria-pressed={vista === v}
          onClick={() => onVista(v)}
          className={`cliccabile stoffa-chiara flex size-11 items-center justify-center rounded-full ${vista === v ? "outline-3 outline-offset-2 outline-vermiglio" : ""}`}
        >
          {ICONE_VISTA[v]}
        </button>
      ))}
    </div>
  );
}

type VistaProps = { giorni: Giorno[]; scartati: number[]; scarta: (n: number) => void };

// ---------- Pagine da 5: la pagina scivola di lato, si sfoglia anche trascinando ----------
const SOGLIA = 60; // px trascinati per girare pagina
function VistaPagine({ giorni, scartati, scarta }: VistaProps) {
  const pagine = Math.ceil(TOTALE / 5);
  const [[pagina, verso], setPagina] = useState<[number, number]>([Math.floor((OGGI - 1) / 5), 0]);
  const vai = (d: number) => {
    const p = pagina + d;
    if (p >= 0 && p < pagine) setPagina([p, d]);
  };
  const fineTrascina = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -SOGLIA || info.velocity.x < -400) vai(1);
    else if (info.offset.x > SOGLIA || info.velocity.x > 400) vai(-1);
  };
  const qui = giorni.slice(pagina * 5, pagina * 5 + 5);
  return (
    <>
      <div className="mt-4 flex items-center justify-between gap-2">
        <TastoTondo etichetta="Settimana prima" icona={Icone.indietro} onClick={() => vai(-1)} disabled={pagina === 0} />
        <div className="text-center">
          <p className="font-titolo text-lg capitalize text-abete">{mese(qui[0].data)}</p>
          <p className="text-sm text-inchiostro/70">
            giorni {qui[0].n}–{qui[qui.length - 1].n} di {TOTALE}
          </p>
        </div>
        <TastoTondo etichetta="Settimana dopo" icona={<span className="inline-block rotate-180">{Icone.indietro}</span>} onClick={() => vai(1)} disabled={pagina === pagine - 1} />
      </div>
      {/* la finestra della pagina: taglia la pagina che scivola via */}
      <div className="relative mt-4 overflow-hidden">
        <AnimatePresence initial={false} custom={verso} mode="popLayout">
          <motion.ol
            key={pagina}
            custom={verso}
            variants={{
              entra: (d: number) => ({ x: d > 0 ? "100%" : d < 0 ? "-100%" : 0 }),
              qui: { x: 0 },
              esce: (d: number) => ({ x: d > 0 ? "-100%" : "100%" }),
            }}
            initial="entra"
            animate="qui"
            exit="esce"
            transition={{ type: "spring", stiffness: 300, damping: 34 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.25}
            onDragEnd={fineTrascina}
            className="grid touch-pan-y grid-cols-3 gap-2"
          >
            {qui.map((g) => (
              <Casella key={g.n} g={g}>
                <PacchettoGiorno g={g} scartato={scartati.includes(g.n)} onScarta={() => scarta(g.n)} />
              </Casella>
            ))}
            <li className="flex flex-col items-center justify-center gap-2 px-1" aria-label={`Pagina ${pagina + 1} di ${pagine}`}>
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
    </>
  );
}

// ---------- Griglia 5×5 con le date ----------
function VistaGriglia({ giorni, scartati, scarta }: VistaProps) {
  return (
    <>
      <ol className="mt-4 grid grid-cols-5 gap-1.5">
        {giorni.map((g) => (
          <Casella key={g.n} g={g} compatta>
            <PacchettoGiorno g={g} scartato={scartati.includes(g.n)} onScarta={() => scarta(g.n)} />
          </Casella>
        ))}
      </ol>
      <p className="mt-3 text-center text-sm text-inchiostro/70">L&apos;ultimo è il giorno dello scambio.</p>
    </>
  );
}

// ---------- Fila che scorre: parte da oggi; verso i bordi i giorni si sfocano e svaniscono
// PRIMA della cucitura (la finestra che scorre è più stretta del feltro: la cucitura resta sopra, nitida) ----------
function VistaFila({ giorni, scartati, scarta }: VistaProps) {
  const fila = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const f = fila.current;
    if (!f) return;
    const sfoca = () => {
      const centro = f.scrollLeft + f.clientWidth / 2;
      const meta = f.clientWidth / 2;
      for (const el of f.querySelectorAll<HTMLElement>("[data-n]")) {
        const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - centro);
        // fino a metà strada nitido, poi sempre più sfocato e trasparente verso il bordo
        const t = Math.min(1, Math.max(0, (d - meta * 0.45) / (meta * 0.75)));
        el.style.filter = t > 0 ? `blur(${(t * 4).toFixed(1)}px)` : "";
        el.style.opacity = String(1 - t * 0.55);
        el.style.transform = `scale(${1 - t * 0.08})`;
      }
    };
    // parte centrata su oggi (solo la fila scorre: scrollIntoView muoverebbe anche la pagina)
    const el = f.querySelector<HTMLElement>(`[data-n="${OGGI}"]`);
    if (el) f.scrollLeft = el.offsetLeft - (f.clientWidth - el.offsetWidth) / 2;
    sfoca();
    f.addEventListener("scroll", sfoca, { passive: true });
    return () => f.removeEventListener("scroll", sfoca);
  }, []);
  return (
    <>
      {/* -mx-2: 12px dal bordo del feltro, la cucitura finisce a 10px */}
      <div className="-mx-2 mt-4 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_20px,#000_calc(100%-20px),transparent)]">
        <ol ref={fila} className="relative flex snap-x snap-mandatory gap-3 overflow-x-auto px-[calc(50%-60px)] py-2 [scrollbar-width:none]">
          {giorni.map((g) => (
            <div key={g.n} data-n={g.n} className="w-[120px] shrink-0 snap-center will-change-[filter]">
              <Casella g={g}>
                <PacchettoGiorno g={g} scartato={scartati.includes(g.n)} onScarta={() => scarta(g.n)} />
              </Casella>
            </div>
          ))}
        </ol>
      </div>
      <div className="mt-3 flex gap-[3px]" aria-hidden>
        {giorni.map((g) => (
          <span key={g.n} className={`h-1.5 flex-1 rounded-full ${g.stato === "passato" ? "bg-abete/40" : g.stato === "oggi" ? "bg-vermiglio" : "bg-abete/15"}`} />
        ))}
      </div>
    </>
  );
}

function Calendario({ giorni }: { giorni: Giorno[] }) {
  const [vista, setVista] = useState<Vista>("pagine");
  const [scartati, setScartati] = useState<number[]>([]);
  useEffect(() => {
    try {
      const v = localStorage.getItem(MEMORIA) as Vista | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- memoria del telefono (solo nel browser)
      if (v && v in NOMI_VISTA) setVista(v);
    } catch {}
  }, []);
  const cambia = (v: Vista) => {
    setVista(v);
    try {
      localStorage.setItem(MEMORIA, v);
    } catch {}
  };
  const props = { giorni, scartati, scarta: (n: number) => setScartati((s) => (s.includes(n) ? s : [...s, n])) };
  return (
    <div className="feltro px-4 pt-11 pb-6">
      <Anelli />
      <div className="relative">
        <div className="flex items-center justify-between gap-3">
          <TitoloRiquadro>Avvento</TitoloRiquadro>
          <SceltaVista vista={vista} onVista={cambia} />
        </div>
        {vista === "pagine" ? <VistaPagine {...props} /> : vista === "griglia" ? <VistaGriglia {...props} /> : <VistaFila {...props} />}
      </div>
    </div>
  );
}

export default function BozzeCalendario() {
  const [giorni] = useState(giorniFinti);
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-16">
      <TestataInterna
        indietro="/prove"
        etichettaIndietro="Torna alla sala prove"
        contesto="Sala prove · bozza · come se oggi fosse il 6° giorno"
        titolo="Calendario a 25 giorni"
        sottotitolo="Cambia vista coi tastini in alto a destra: il telefono se la ricorda. Solo una bozza: i pacchetti non portano ai giochi."
      />
      <div className="mt-6">
        <Calendario giorni={giorni} />
      </div>
    </main>
  );
}
