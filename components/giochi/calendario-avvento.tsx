"use client";

import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pacchetto } from "@/components/giochi/pacchetto";
import { StellaNordica } from "@/components/ornamenti";
import { Icone, TastoTondo } from "@/components/ui";
import { GIORNO, regaliScartati, segnaScartato } from "@/lib/giochi/avvento";
import { fraseVincitore, type Esito } from "@/lib/giochi/frasi";
import { suoni } from "@/lib/suoni";

/*
  Calendario dei mini giochi dell'avvento a 25 giorni (blocco F, PIANO-GIOCHI.md sezione 11).
  Tre viste a scelta di chi guarda (ricordata nel telefono), dal menu a scomparsa in alto a destra:
  - Pagine: 5 giorni per pagina, si apre sulla settimana di oggi; la pagina scivola di lato,
    si sfoglia trascinando o con le frecce;
  - Griglia: 25 giorni in 5×5 con le date;
  - Fila: pacchetti che scorrono col dito, partendo da oggi; i giorni lontani dal centro sono più
    piccoli e svaniscono verso i bordi PRIMA della cucitura.
  Dati veri: app/gruppo/[id]/giochi/page.tsx; in sala prove (/prove/giochi) dati finti.
*/

export type GiornoAvvento = {
  n: number; // 1..25 = giorno del calendario
  data: number; // mezzanotte del giorno (ms)
  stato: "passato" | "oggi" | "futuro";
  nome: string; // nome del gioco (si scopre solo scartando)
  vincitore: string | null; // nome di chi ha vinto (giorni passati)
  esito: Esito; // come è andata a chi guarda (vinto, perso dopo aver giocato, neutro)
  tra?: number; // giorni da oggi (con il calendario per gruppo non è più n − oggi); in sala prove si calcola da n
  href: string | null; // dove porta il pacchetto scartato (null = gioco non ancora pronto)
};
type Vista = "pagine" | "griglia" | "fila";

const ROMA = { timeZone: "Europe/Rome" } as const;
const MEMORIA = "calendario-vista";
const settimana = (t: number) => new Date(t + GIORNO / 2).toLocaleDateString("it-IT", { ...ROMA, weekday: "short" });
const numero = (t: number) => new Date(t + GIORNO / 2).toLocaleDateString("it-IT", { ...ROMA, day: "numeric" });
const mese = (t: number) => new Date(t + GIORNO / 2).toLocaleDateString("it-IT", { ...ROMA, month: "long" });

// Il pacchetto: passato = aperto e spento; futuro = piatto; oggi (o tutti, in sala prove) = da scartare, poi porta al gioco
function PacchettoGiorno({ g, scartato, onScarta, sempreAperti }: { g: GiornoAvvento; scartato: boolean; onScarta: () => void; sempreAperti: boolean }) {
  const riduci = useReducedMotion();
  const [fase, setFase] = useState<"ferma" | "trema" | "apre">("ferma");
  // giorno passato: pacchetto aperto e un po' spento, ma si tocca: porta ai risultati di quel giorno (classifica, vincitori, i miei doni)
  if (g.stato === "passato" && !sempreAperti) {
    const spento = (
      <div className="size-full opacity-70 saturate-50">
        <Pacchetto n={g.n} fase="aperto" className="size-full" />
      </div>
    );
    return g.href ? (
      <Link href={g.href} className="cliccabile block size-full rounded-[12px]" aria-label={`Risultati: ${g.nome}`} data-suono="tasto">
        {spento}
      </Link>
    ) : (
      spento
    );
  }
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
  if (g.stato === "passato")
    return (
      <>
        {fraseVincitore(g.esito, g.n, g.vincitore, g.nome)}
        {g.href && <span className="mt-1 block font-medium text-abete">Vedi i risultati</span>}
      </>
    );
  if (g.stato === "oggi") return <span className="font-medium text-vermiglio-scuro">Oggi! Scartami</span>;
  return `tra ${g.tra ?? g.n - oggi} g`;
}

// Casella-giorno piatta (si tocca solo il pacchetto dentro). Raggio 28 − 16 = 12.
function Casella({ g, children, piede, compatta = false }: { g: GiornoAvvento; children: ReactNode; piede?: ReactNode; compatta?: boolean }) {
  const oggi = g.stato === "oggi";
  return (
    <li
      className={`flex flex-col items-center rounded-[12px] border-[1.5px] border-dashed px-1 pt-2 pb-2 ${
        oggi ? "border-vermiglio/60 bg-[#fbf6ea]" : "border-abete/25 bg-[#fbf6ea]/60"
      }`}
    >
      <span className={`leading-tight ${compatta ? "text-[11px]" : "text-sm"} text-inchiostro/70`}>{settimana(g.data)}</span>
      <span className={`font-titolo leading-tight ${compatta ? "text-lg" : "text-2xl"} ${oggi ? "text-vermiglio" : "text-abete"}`}>{numero(g.data)}</span>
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

// ---------- Scelta della vista: tre tasti tondi con l'icona, al centro, piccoli (44 px, come i tondi del sito ma più piccoli).
// Quello scelto è vermiglio; gli altri chiari. ----------
const ICONE: Record<Vista, ReactNode> = {
  pagine: (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="4.5" y="5.5" width="15" height="14" rx="2.5" />
      <path d="M8.5 3.5v4M15.5 3.5v4M4.5 10.5h15" />
    </svg>
  ),
  griglia: (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
      <rect x="4.5" y="4.5" width="6" height="6" rx="1.5" />
      <rect x="13.5" y="4.5" width="6" height="6" rx="1.5" />
      <rect x="4.5" y="13.5" width="6" height="6" rx="1.5" />
      <rect x="13.5" y="13.5" width="6" height="6" rx="1.5" />
    </svg>
  ),
  fila: (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="8.5" y="6.5" width="7" height="11" rx="2" />
      <path d="M4.5 9.5v5M19.5 9.5v5" />
    </svg>
  ),
};
const NOMI: Record<Vista, string> = { pagine: "Pagine", griglia: "Griglia", fila: "Fila" };
const ORDINE: Vista[] = ["pagine", "griglia", "fila"];

function MenuVista({ vista, onVista }: { vista: Vista; onVista: (v: Vista) => void }) {
  return (
    <div className="flex items-center justify-center gap-3" role="group" aria-label="Come vedere il calendario">
      {ORDINE.map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={vista === v}
          aria-label={`Vista ${NOMI[v].toLowerCase()}`}
          title={NOMI[v]}
          onClick={() => onVista(v)}
          className={`tasto-tondo cucitura cliccabile !size-11 ${vista === v ? "stoffa-vermiglio" : "stoffa-chiara"}`}
        >
          {ICONE[v]}
        </button>
      ))}
    </div>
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
    </>
  );
}

// ---------- Fila che scorre: parte da oggi; i giorni lontani dal centro sono più piccoli,
// e verso i bordi svaniscono piano (niente taglio netto); la finestra si ferma prima della cucitura ----------
function VistaFila(p: VistaProps) {
  const fila = useRef<HTMLOListElement>(null);
  const [centrale, setCentrale] = useState(Math.max(1, p.oggi));
  useEffect(() => {
    const f = fila.current;
    if (!f) return;
    const scala = () => {
      const centro = f.scrollLeft + f.clientWidth / 2;
      const meta = f.clientWidth / 2;
      let vicino = 0;
      let minimo = Infinity;
      for (const el of f.querySelectorAll<HTMLElement>("[data-n]")) {
        const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - centro);
        el.style.transform = `scale(${1 - Math.min(1, d / (meta * 0.9)) * 0.18})`;
        if (d < minimo) {
          minimo = d;
          vicino = Number(el.dataset.n);
        }
      }
      setCentrale(vicino); // la striscia sotto segue il giorno al centro (React non ridisegna se il numero non cambia)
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
          <span key={g.n} className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${g.n === centrale ? "bg-vermiglio" : g.stato === "passato" ? "bg-abete/40" : "bg-abete/15"}`} />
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
  // i regali già scartati si ricordano nel telefono, per gruppo (in sala prove: niente)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memoria del telefono (solo nel browser)
    if (gruppo) setScartati(regaliScartati(gruppo));
  }, [gruppo]);
  const scarta = (n: number) => {
    setScartati((s) => (s.includes(n) ? s : [...s, n]));
    if (gruppo) segnaScartato(gruppo, n);
  };
  const oggi = giorni.find((g) => g.stato === "oggi")?.n ?? 0;
  const p: VistaProps = { giorni, oggi, scartati, scarta, sempreAperti };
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
