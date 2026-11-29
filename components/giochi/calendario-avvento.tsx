"use client";

import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type PanInfo } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pacchetto } from "@/components/giochi/pacchetto";
import { StellaNordica } from "@/components/ornamenti";
import { Icone, TastoTondo } from "@/components/ui";
import { GIORNO } from "@/lib/giochi/avvento";
import { suoni } from "@/lib/suoni";

/*
  Calendario dei mini giochi dell'avvento a 25 giorni (blocco F, PIANO-GIOCHI.md sezione 11).
  Tre viste a scelta di chi guarda (ricordata nel telefono), dal menu a scomparsa in alto a destra:
  - Pagine: 5 giorni per pagina, si apre sulla settimana di oggi; la pagina scivola di lato,
    si sfoglia trascinando o con le frecce;
  - Griglia: 25 giorni in 5×5 con le date;
  - Fila: pacchetti che scorrono col dito, partendo da oggi; i giorni lontani dal centro sono più
    piccoli e svaniscono verso i bordi PRIMA della cucitura.
  Per ora vive in sala prove (/prove/giochi); il collegamento ai dati veri arriva col blocco F7.
*/

export type GiornoAvvento = {
  n: number; // 1..25 = giorno del calendario (25 = scambio)
  data: number; // mezzanotte del giorno (ms)
  stato: "passato" | "oggi" | "futuro";
  nome: string; // nome del gioco (si scopre solo scartando)
  vincitore: string | null; // nome di chi ha vinto (giorni passati)
  href: string | null; // dove porta il pacchetto scartato (null = gioco non ancora pronto)
};
type Vista = "pagine" | "griglia" | "fila";

const ROMA = { timeZone: "Europe/Rome" } as const;
const MEMORIA = "calendario-vista";
const settimana = (t: number) => new Date(t + GIORNO / 2).toLocaleDateString("it-IT", { ...ROMA, weekday: "short" });
const numero = (t: number) => new Date(t + GIORNO / 2).toLocaleDateString("it-IT", { ...ROMA, day: "numeric" });
const mese = (t: number) => new Date(t + GIORNO / 2).toLocaleDateString("it-IT", { ...ROMA, month: "long" });

// "ha vinto Giulia" e "Marco vi ha stracciato", alternati
function chiHaVinto(g: GiornoAvvento) {
  if (!g.vincitore) return "nessun vincitore";
  const nome = g.vincitore.split(" ")[0];
  return g.n % 2 ? `ha vinto ${nome}` : `${nome} vi ha stracciato`;
}

// Il pacchetto: passato = aperto e spento; futuro = piatto; oggi (o tutti, in sala prove) = da scartare, poi porta al gioco
function PacchettoGiorno({ g, scartato, onScarta, sempreAperti }: { g: GiornoAvvento; scartato: boolean; onScarta: () => void; sempreAperti: boolean }) {
  const riduci = useReducedMotion();
  const [fase, setFase] = useState<"ferma" | "trema" | "apre">("ferma");
  if (g.stato === "passato" && !sempreAperti)
    return (
      <div className="size-full opacity-45 grayscale" aria-disabled>
        <Pacchetto n={g.n} fase="aperto" className="size-full" />
      </div>
    );
  if (g.stato === "futuro" && !sempreAperti) return <Pacchetto n={g.n} fase="chiuso" className="size-full" />;
  if (scartato) {
    const aperto = <Pacchetto n={g.n} fase="aperto" className="size-full" />;
    return g.href ? (
      <Link href={g.href} className="cliccabile block size-full rounded-[12px]" aria-label={`Gioca: ${g.nome}`} data-suono="tasto">
        {aperto}
      </Link>
    ) : (
      aperto
    );
  }
  function tocca() {
    if (fase !== "ferma") return;
    suoni.carta();
    setFase("trema");
    setTimeout(
      () => {
        setFase("apre");
        suoni.fermo();
        setTimeout(onScarta, riduci ? 50 : 750);
      },
      riduci ? 50 : 520,
    );
  }
  return (
    <motion.button
      type="button"
      onClick={tocca}
      className="cliccabile block size-full rounded-[12px]"
      aria-label={`Scarta il regalo del ${g.n}° giorno`}
      animate={
        riduci
          ? undefined
          : fase === "trema"
            ? { rotate: [0, -9, 8, -7, 6, -4, 3, 0], scale: [1, 1.06, 1.06, 1.05, 1.05, 1.03, 1.02, 1] }
            : fase === "ferma" && g.stato === "oggi"
              ? { rotate: [0, -4, 4, -2, 0] }
              : { rotate: 0 }
      }
      transition={fase === "trema" ? { duration: 0.5, ease: "easeInOut" } : { duration: 0.6, repeat: Infinity, repeatDelay: 2.2 }}
    >
      <Pacchetto n={g.n} fase={fase === "apre" ? "apre" : "chiuso"} className="size-full" />
    </motion.button>
  );
}

function piedino(g: GiornoAvvento, oggi: number, scartato: boolean) {
  if (scartato) return <span className="font-medium text-abete">{g.href ? g.nome : `${g.nome} · presto`}</span>;
  if (g.stato === "passato") return chiHaVinto(g);
  if (g.stato === "oggi") return <span className="font-medium text-vermiglio-scuro">Oggi! Scartami</span>;
  return `tra ${g.n - oggi} g`;
}

// Casella-giorno piatta (si tocca solo il pacchetto dentro). Raggio 28 − 16 = 12.
function Casella({ g, children, piede, compatta = false }: { g: GiornoAvvento; children: ReactNode; piede?: ReactNode; compatta?: boolean }) {
  const scambio = g.n === 25;
  const oggi = g.stato === "oggi";
  return (
    <li
      className={`flex flex-col items-center rounded-[12px] border-[1.5px] border-dashed px-1 pt-2 pb-2 ${
        scambio || oggi ? "border-vermiglio/60 bg-[#fbf6ea]" : "border-abete/25 bg-[#fbf6ea]/60"
      }`}
    >
      <span className={`leading-tight ${compatta ? "text-[11px]" : "text-sm"} ${scambio ? "font-medium text-vermiglio-scuro" : "text-inchiostro/70"}`}>{scambio && !compatta ? "scambio!" : settimana(g.data)}</span>
      <span className={`font-titolo leading-tight ${compatta ? "text-lg" : "text-2xl"} ${scambio || oggi ? "text-vermiglio" : "text-abete"}`}>{numero(g.data)}</span>
      <div className={`mt-1 aspect-square w-full ${compatta ? "max-w-[52px]" : "max-w-[76px]"}`}>{children}</div>
      {piede !== undefined && <span className="mt-2 min-h-[2.5em] text-center text-sm leading-tight text-inchiostro/80">{piede}</span>}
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

// ---------- Menu della vista: chiuso è un tastino a pillola (stoffa, cucitura e rilievo come gli altri tasti)
// chiaro con l'icona e il nome della vista; al tocco si allarga verso sinistra con le altre due (solo i nomi, la scelta in vermiglio); scelta una, si richiude ----------
const ICONE: Record<Vista, ReactNode> = {
  pagine: (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden>
      <rect x="5" y="6" width="14" height="14" rx="2" />
      <path d="M8 3v5M16 3v5" strokeLinecap="round" />
    </svg>
  ),
  griglia: (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="currentColor" aria-hidden>
      {[4, 10, 16].flatMap((x) => [4, 10, 16].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="4" height="4" rx="1" />))}
    </svg>
  ),
  fila: (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden>
      <rect x="8" y="6" width="8" height="12" rx="2" />
      <path d="M4 8v8M20 8v8" strokeLinecap="round" />
    </svg>
  ),
};
const NOMI: Record<Vista, string> = { pagine: "Pagine", griglia: "Griglia", fila: "Fila" };
const ORDINE: Vista[] = ["pagine", "griglia", "fila"];
// movimento morbido senza rimbalzi, come le altre aperture del sito
const MORBIDO = { duration: 0.24, ease: [0.4, 0, 0.2, 1] } as const;

function Freccina({ verso }: { verso: 1 | -1 }) {
  return (
    <svg viewBox="0 0 12 12" className={`size-3 opacity-70 ${verso > 0 ? "" : "rotate-180"}`} aria-hidden>
      <path d="M4.5 2.5L8 6l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MenuVista({ vista, onVista }: { vista: Vista; onVista: (v: Vista) => void }) {
  const [aperto, setAperto] = useState(false);
  const fuori = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aperto) return;
    const chiudi = (e: PointerEvent) => {
      if (!fuori.current?.contains(e.target as Node)) setAperto(false);
    };
    document.addEventListener("pointerdown", chiudi);
    return () => document.removeEventListener("pointerdown", chiudi);
  }, [aperto]);
  // aperto: la scelta resta al centro, le altre due si aprono una a sinistra e una a destra
  const altre = ORDINE.filter((v) => v !== vista);
  const voci = aperto ? [altre[0], vista, altre[1]] : [vista];
  return (
    <LayoutGroup>
      <motion.div ref={fuori} layout className="flex items-center gap-2" role="group" aria-label="Come vedere il calendario" transition={MORBIDO}>
        <AnimatePresence initial={false} mode="popLayout">
          {voci.map((v) => {
            const scelta = v === vista;
            return (
              <motion.button
                key={v}
                layout
                type="button"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={MORBIDO}
                aria-pressed={scelta}
                aria-expanded={scelta ? aperto : undefined}
                aria-label={scelta && !aperto ? `Vista: ${NOMI[v]}. Tocca per cambiarla` : NOMI[v]}
                onClick={() => {
                  if (scelta) setAperto((a) => !a);
                  else {
                    onVista(v);
                    setAperto(false);
                  }
                }}
                className={`cucitura cliccabile relative flex h-11 items-center gap-2 rounded-full px-4 font-titolo text-base ${scelta && aperto ? "stoffa-vermiglio" : "stoffa-chiara"}`}
              >
                {/* chiuso: freccine ai due lati = "si apre di qua e di là" */}
                {scelta && !aperto && <Freccina verso={-1} />}
                {!aperto && ICONE[v]}
                <span className="pt-[0.14em]">{NOMI[v]}</span>
                {scelta && !aperto && <Freccina verso={1} />}
              </motion.button>
            );
          })}
        </AnimatePresence>
      </motion.div>
    </LayoutGroup>
  );
}

type VistaProps = { giorni: GiornoAvvento[]; oggi: number; scartati: number[]; scarta: (n: number) => void; sempreAperti: boolean };

function Giorno({ g, p, compatta = false }: { g: GiornoAvvento; p: VistaProps; compatta?: boolean }) {
  const scartato = p.scartati.includes(g.n);
  return (
    <Casella g={g} compatta={compatta} piede={compatta ? undefined : piedino(g, p.oggi, scartato)}>
      <PacchettoGiorno g={g} scartato={scartato} onScarta={() => p.scarta(g.n)} sempreAperti={p.sempreAperti} />
    </Casella>
  );
}

// ---------- Pagine da 5: la pagina scivola di lato, si sfoglia anche trascinando ----------
const SOGLIA = 60; // px trascinati per girare pagina
function VistaPagine(p: VistaProps) {
  const pagine = Math.ceil(p.giorni.length / 5);
  const [[pagina, verso], setPagina] = useState<[number, number]>([Math.floor((Math.max(1, p.oggi) - 1) / 5), 0]);
  const vai = (d: number) => {
    const n = pagina + d;
    if (n >= 0 && n < pagine) setPagina([n, d]);
  };
  const fineTrascina = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -SOGLIA || info.velocity.x < -400) vai(1);
    else if (info.offset.x > SOGLIA || info.velocity.x > 400) vai(-1);
  };
  const qui = p.giorni.slice(pagina * 5, pagina * 5 + 5);
  return (
    <>
      <div className="mt-4 flex items-center justify-between gap-2">
        <TastoTondo etichetta="Settimana prima" icona={Icone.indietro} onClick={() => vai(-1)} disabled={pagina === 0} />
        <div className="text-center">
          <p className="font-titolo text-lg capitalize text-abete">{mese(qui[0].data)}</p>
          <p className="text-sm text-inchiostro/70">
            giorni {qui[0].n}–{qui[qui.length - 1].n} di {p.giorni.length}
          </p>
        </div>
        <TastoTondo etichetta="Settimana dopo" icona={<span className="inline-block rotate-180">{Icone.indietro}</span>} onClick={() => vai(1)} disabled={pagina === pagine - 1} />
      </div>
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
              <Giorno key={g.n} g={g} p={p} />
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
function VistaGriglia(p: VistaProps) {
  return (
    <>
      <ol className="mt-4 grid grid-cols-5 gap-1.5">
        {p.giorni.map((g) => (
          <Giorno key={g.n} g={g} p={p} compatta />
        ))}
      </ol>
      <p className="mt-3 text-center text-sm text-inchiostro/70">L&apos;ultimo è il giorno dello scambio.</p>
    </>
  );
}

// ---------- Fila che scorre: parte da oggi; i giorni lontani dal centro sono più piccoli,
// e verso i bordi svaniscono piano (niente taglio netto); la finestra si ferma prima della cucitura ----------
function VistaFila(p: VistaProps) {
  const fila = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const f = fila.current;
    if (!f) return;
    const scala = () => {
      const centro = f.scrollLeft + f.clientWidth / 2;
      const meta = f.clientWidth / 2;
      for (const el of f.querySelectorAll<HTMLElement>("[data-n]")) {
        const t = Math.min(1, Math.abs(el.offsetLeft + el.offsetWidth / 2 - centro) / (meta * 0.9));
        el.style.transform = `scale(${1 - t * 0.18})`;
      }
    };
    // parte centrata su oggi (solo la fila scorre: scrollIntoView muoverebbe anche la pagina)
    const el = f.querySelector<HTMLElement>(`[data-n="${Math.max(1, p.oggi)}"]`);
    if (el) f.scrollLeft = el.offsetLeft - (f.clientWidth - el.offsetWidth) / 2;
    scala();
    f.addEventListener("scroll", scala, { passive: true });
    return () => f.removeEventListener("scroll", scala);
  }, [p.oggi]);
  return (
    <>
      <div className="mt-4 overflow-hidden [mask-image:linear-gradient(90deg,transparent_0,transparent_16px,#000_96px,#000_calc(100%-96px),transparent_calc(100%-16px),transparent)]">
        <ol ref={fila} className="relative flex snap-x snap-mandatory gap-3 overflow-x-auto px-[calc(50%-60px)] py-2 [scrollbar-width:none]">
          {p.giorni.map((g) => (
            <div key={g.n} data-n={g.n} className="w-[120px] shrink-0 snap-center will-change-transform">
              <Giorno g={g} p={p} />
            </div>
          ))}
        </ol>
      </div>
      <div className="mt-3 flex gap-[3px]" aria-hidden>
        {p.giorni.map((g) => (
          <span key={g.n} className={`h-1.5 flex-1 rounded-full ${g.stato === "passato" ? "bg-abete/40" : g.stato === "oggi" ? "bg-vermiglio" : "bg-abete/15"}`} />
        ))}
      </div>
    </>
  );
}

export function CalendarioAvvento({ giorni, gruppo, sempreAperti = false }: { giorni: GiornoAvvento[]; gruppo: string | null; sempreAperti?: boolean }) {
  const [vista, setVista] = useState<Vista>("pagine");
  const [scartati, setScartati] = useState<number[]>([]);
  useEffect(() => {
    try {
      const v = localStorage.getItem(MEMORIA) as Vista | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- memoria del telefono (solo nel browser)
      if (v && v in NOMI) setVista(v);
    } catch {}
  }, []);
  const cambia = (v: Vista) => {
    setVista(v);
    try {
      localStorage.setItem(MEMORIA, v);
    } catch {}
  };
  void gruppo; // la memoria dei regali scartati per gruppo arriva col blocco F7
  const oggi = giorni.find((g) => g.stato === "oggi")?.n ?? 0;
  const p: VistaProps = { giorni, oggi, scartati, scarta: (n) => setScartati((s) => (s.includes(n) ? s : [...s, n])), sempreAperti };
  return (
    <div className="feltro px-4 pt-11 pb-6">
      <Anelli />
      <div className="relative">
        <div className="flex justify-center">
          <MenuVista vista={vista} onVista={cambia} />
        </div>
        {vista === "pagine" ? <VistaPagine {...p} /> : vista === "griglia" ? <VistaGriglia {...p} /> : <VistaFila {...p} />}
      </div>
    </div>
  );
}
