"use client";

// Lo scatolone «per natale», di cartone (spigoli vivi), visto dall'alto. Lo scotch si taglia col dito, poi le due
// falde si alzano in prospettiva. Dentro gli scomparti (Palline a sinistra; Luci, Tinsel e Speciali a destra): le cose
// stanno APPOGGIATE e, se sono tante, una sopra l'altra come nei cassetti della bacheca (niente scorrimento); i
// cartellini di stoffa sono attaccati sul fondo come appunti e le cose li possono coprire. Una cosa si trascina fuori e
// si lascia sull'albero (ogni cosa si appende una volta sola). Toccando un doppione compare «Fai un regalo».
import { useMemo, useRef, useState } from "react";
import { COLORI_LUCI, type ColoreLuce, type ColoreTinsel, type Pallina } from "@/lib/albero";
import type { Tipo } from "./albero-gira";
import { PallinaCanvas } from "./pallina";
import { TinselSvg } from "./tinsel";

const KRAFT = "#cdb48a";
const KRAFT_CHIARO = "#e0cba3";
const KRAFT_SCURO = "#a98f62";
const FONT = { fontFamily: "var(--font-basteleur), Georgia, serif" } as const;

const NOMI_FORMA: Record<string, string> = { tonda: "Pallina tonda", goccia: "Goccia", stella: "Stella", cuore: "Cuore", campana: "Campana", rombo: "Rombo", fiocco: "Fiocco di neve", ghiacciolo: "Ghiacciolo", pigna: "Pigna" };
export type Voce = { id: string; tipo: Tipo; pallina?: Pallina; luce?: ColoreLuce; tinsel?: ColoreTinsel; usata?: boolean; doppione?: boolean };
export const speciale = (v: Voce) => v.tipo === "pallina" && (v.pallina?.colore === "olo" || v.pallina?.colore === "luminosa");
export function nomeVoce(v: Voce) {
  if (v.tipo === "luce") return `Luci ${v.luce}`;
  if (v.tipo === "tinsel") return `Tinsel ${v.tinsel}`;
  const p = v.pallina!;
  return p.colore === "olo" ? `${NOMI_FORMA[p.forma]} olografica` : p.colore === "luminosa" ? `${NOMI_FORMA[p.forma]} illuminata` : `${NOMI_FORMA[p.forma]} · ${p.colore}`;
}

function casuale(seme: number) {
  let a = seme >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Luci({ c, className, style }: { c: ColoreLuce; className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 64 30" className={className} style={style} aria-hidden="true">
      <path d="M2 8q15 22 30 6t30 4" fill="none" stroke="#1c241d" strokeWidth="1.3" />
      {[8, 20, 34, 47, 58].map((x, i) => {
        const y = [16, 19, 16, 11, 17][i];
        return (
          <g key={x}>
            <circle cx={x} cy={y} r="6" fill={COLORI_LUCI[c]} opacity=".28" />
            <ellipse cx={x} cy={y} rx="2.6" ry="3.4" fill={COLORI_LUCI[c]} stroke="#1c241d" strokeOpacity=".5" strokeWidth=".6" />
          </g>
        );
      })}
    </svg>
  );
}

// Voci di prova: il kit di partenza più un po' di cose vinte
export const VOCI_PROVA: Voce[] = [
  ...(
    [
      ["tonda", "vermiglio"],
      ["stella", "senape"],
      ["goccia", "turchese"],
      ["cuore", "rosa"],
      ["fiocco", "argento"],
      ["pigna", "corallo"],
      ["campana", "oro"],
      ["rombo", "lilla"],
      ["ghiacciolo", "azzurro"],
      ["tonda", "crema"],
      ["stella", "vermiglio"],
      ["goccia", "senape"],
      ["cuore", "turchese"],
      ["rombo", "corallo"],
    ] as const
  ).map(([forma, colore], i): Voce => ({ id: `p${i}`, tipo: "pallina", pallina: { forma, colore } })),
  { id: "pd1", tipo: "pallina", pallina: { forma: "tonda", colore: "vermiglio" }, doppione: true },
  { id: "pd2", tipo: "pallina", pallina: { forma: "stella", colore: "senape" }, doppione: true },
  { id: "po", tipo: "pallina", pallina: { forma: "tonda", colore: "olo" } },
  { id: "pl", tipo: "pallina", pallina: { forma: "cuore", colore: "luminosa" } },
  { id: "l0", tipo: "luce", luce: "rosso" },
  { id: "l1", tipo: "luce", luce: "oro" },
  { id: "t0", tipo: "tinsel", tinsel: "verde" },
  { id: "t1", tipo: "tinsel", tinsel: "argento" },
];


export function FiguraVoce({ v, dim = 40 }: { v: Voce; dim?: number }) {
  return v.tipo === "pallina" ? <PallinaCanvas p={v.pallina!} dimensione={dim} /> : v.tipo === "luce" ? <Luci c={v.luce!} style={{ width: dim * 1.2, height: dim * 0.64 }} /> : <TinselSvg colore={v.tinsel!} anello style={{ width: dim * 1.2, height: dim * 0.95 }} seme={9} />;
}
type Fase = "inizia" | "muove" | "fine";
const AL = 200; // altezza del disegno (la larghezza è 300): la scatola è larga 3 e alta 2

// gli scomparti (misure in px della scatola larga 300) e la dimensione delle cose dentro
const SCOMPARTI = [
  { nome: "Palline", w: 149, h: 174, iw: 36, ih: 40 },
  { nome: "Luci", w: 120, h: 54, iw: 52, ih: 28 },
  { nome: "Tinsel", w: 120, h: 54, iw: 50, ih: 40 },
  { nome: "Speciali", w: 120, h: 54, iw: 40, ih: 44 },
] as const;
const catDi = (v: Voce) => (speciale(v) ? 3 : v.tipo === "pallina" ? 0 : v.tipo === "luce" ? 1 : 2);
const fig = (c: number) => (c === 0 ? 34 : c === 1 ? 40 : c === 2 ? 40 : 36);

export function Scatolone({ voci, aperto, onApri, onTrascina, onRegala, className }: { voci: Voce[]; aperto: boolean; onApri: () => void; onTrascina?: (fase: Fase, v: Voce, x: number, y: number) => void; onRegala?: (v: Voce) => void; className?: string }) {
  const [taglio, setTaglio] = useState(aperto ? 1 : 0);
  const svg = useRef<SVGSVGElement>(null);
  const attivo = useRef(false);
  const [trascino, setTrascino] = useState<{ v: Voce; x: number; y: number } | null>(null);
  const [scelta, setScelta] = useState<Voce | null>(null);
  const drag = useRef<{ v: Voce; partito: boolean; x0: number; y0: number } | null>(null);

  const apri = (p: number) => {
    setTaglio((t) => {
      const n = p > t ? (p > 0.93 ? 1 : p) : t; // solo in avanti: si taglia, non si ricuce
      if (n >= 1 && t < 1) setTimeout(onApri, 0);
      return n;
    });
  };
  const tagliaDito = (e: React.PointerEvent) => {
    if (!attivo.current || aperto) return;
    const r = svg.current!.getBoundingClientRect();
    apri(Math.min(1, Math.max(0, ((e.clientY - r.top) / r.height) * AL - 6) / (AL - 12)));
  };
  const yTaglio = 6 + taglio * (AL - 12);

  // disposizione stabile: le cose si distribuiscono su tutto lo scomparto, sovrapponendosi se sono tante
  const posti = useMemo(() => {
    const rnd = casuale(23);
    const out = new Map<string, { c: number; x: number; y: number; rot: number }>();
    for (let c = 0; c < 4; c++) {
      const sc = SCOMPARTI[c];
      const di = voci.filter((v) => catDi(v) === c && !v.usata);
      const n = di.length;
      const cols = Math.max(1, Math.round(Math.sqrt((n * sc.w) / sc.h)));
      const righe = Math.max(1, Math.ceil(n / cols));
      di.forEach((v, i) => {
        const col = i % cols;
        const riga = Math.floor(i / cols);
        const x = cols === 1 ? sc.w / 2 : sc.iw / 2 + (col * (sc.w - sc.iw)) / (cols - 1);
        const y = righe === 1 ? sc.h / 2 : sc.ih / 2 + (riga * (sc.h - sc.ih)) / (righe - 1);
        out.set(v.id, { c, x: x + (rnd() - 0.5) * sc.iw * 0.35, y: y + (rnd() - 0.5) * sc.ih * 0.3, rot: (rnd() - 0.5) * (v.tipo === "pallina" ? 60 : 26) });
      });
    }
    return out;
  }, [voci]);

  const giu = (e: React.PointerEvent, v: Voce) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { v, partito: false, x0: e.clientX, y0: e.clientY };
  };
  const muovi = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.partito && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 8) {
      d.partito = true;
      setScelta(d.v);
      onTrascina?.("inizia", d.v, e.clientX, e.clientY);
    }
    if (d.partito) {
      setTrascino({ v: d.v, x: e.clientX, y: e.clientY });
      onTrascina?.("muove", d.v, e.clientX, e.clientY);
    }
  };
  const su = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (d?.partito) {
      onTrascina?.("fine", d.v, e.clientX, e.clientY);
      setTrascino(null);
      setScelta(null);
    } else if (d) {
      setScelta((s) => (s?.id === d.v.id ? null : d.v)); // un tocco: il nome e, se è un doppione, «Fai un regalo»
    }
  };

  const figura = (v: Voce, dim: number) => <FiguraVoce v={v} dim={dim} />;
  const lato = (l: "sx" | "dx") => ({
    [l === "sx" ? "left" : "right"]: 0,
    width: "50%",
    background: l === "sx" ? KRAFT : KRAFT_CHIARO,
    boxShadow: "inset 0 0 0 2px " + KRAFT_SCURO,
    transformOrigin: l === "sx" ? "left center" : "right center",
    transform: `perspective(620px) rotateY(${taglio >= 1 ? (l === "sx" ? -80 : 80) : 0}deg)`,
    filter: taglio >= 1 ? "brightness(.82)" : "none",
    transition: "transform 900ms cubic-bezier(.25,1.35,.45,1), filter 900ms",
  });

  return (
    <div className={`select-none ${className ?? ""}`}>
      <div className="relative aspect-[3/2] w-full">
        {/* il cartone (spigoli vivi) */}
        <div className="absolute inset-0 bg-[#a98f62] shadow-[0_5px_0_#8a7248]" />
        <div className="absolute inset-[8px] grid gap-[5px] bg-[#cdb48a] p-[5px]" style={{ gridTemplateColumns: "1.25fr 1fr", gridTemplateRows: "repeat(3, 1fr)" }}>
          {SCOMPARTI.map((sc, c) => (
            <div key={sc.nome} className="relative min-h-0 overflow-hidden bg-[#7a6339] shadow-[inset_0_3px_8px_rgba(0,0,0,.45)]" style={{ gridColumn: c === 0 ? 1 : 2, gridRow: c === 0 ? "1 / span 3" : c }}>
              {/* il cartellino attaccato sul fondo, come un appunto: le cose lo coprono */}
              <span className="etichetta-stoffa absolute bottom-1.5 left-1.5 bg-feltro px-2 py-0.5 text-[11px] leading-none text-abete shadow-sm" style={{ transform: `rotate(${c % 2 ? 3 : -4}deg)` }}>
                {sc.nome}
              </span>
              {voci.map((v) => {
                const q = posti.get(v.id);
                if (!q || q.c !== c) return null;
                return (
                  <div
                    key={v.id}
                    className="absolute cursor-grab touch-none"
                    style={{ left: q.x, top: q.y, transform: `translate(-50%,-50%) rotate(${q.rot}deg)`, opacity: trascino?.v.id === v.id ? 0.25 : 1, zIndex: scelta?.id === v.id ? 5 : 1 }}
                    onPointerDown={(e) => giu(e, v)}
                    onPointerMove={muovi}
                    onPointerUp={su}
                    onPointerCancel={su}
                    role="button"
                    aria-label={nomeVoce(v)}
                  >
                    <span className="pointer-events-none absolute bottom-[2px] left-1/2 h-1.5 w-7 -translate-x-1/2 rounded-full bg-black/35 blur-[1.5px]" />
                    <div className="relative">{figura(v, fig(c))}</div>
                    {v.doppione && <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-senape text-[9px] font-bold text-inchiostro shadow">×2</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        {/* le due falde: chiuse coprono tutto; aperte si alzano in prospettiva ai lati */}
        <div className="pointer-events-none absolute inset-[8px]" style={{ transformStyle: "preserve-3d" }}>
          {(["sx", "dx"] as const).map((l) => (
            <div key={l} className="absolute top-0 bottom-0" style={lato(l)} />
          ))}
        </div>
        {/* scritta e scotch (solo da chiuso) */}
        <svg
          ref={svg}
          viewBox={`0 0 300 ${AL}`}
          className="absolute inset-0 h-full w-full touch-none"
          style={{ opacity: taglio >= 1 ? 0 : 1, pointerEvents: taglio >= 1 ? "none" : "auto", transition: "opacity 200ms 350ms" }}
          role="img"
          aria-label="Scatolone chiuso con lo scotch da tagliare"
          onPointerDown={(e) => {
            attivo.current = true;
            (e.currentTarget as Element).setPointerCapture(e.pointerId);
            tagliaDito(e);
          }}
          onPointerMove={tagliaDito}
          onPointerUp={() => (attivo.current = false)}
          onPointerCancel={() => (attivo.current = false)}
        >
          <g transform="translate(-4 -38) scale(.82) rotate(-7 70 150)" style={FONT}>
            <text x="22" y="140" fontSize="28" fill="#1c241d" style={FONT}>per</text>
            <text x="22" y="176" fontSize="34" fill="#e5481e" style={FONT}>natale</text>
            <path d="M22 184 q38 -9 90 0" stroke="#e5481e" strokeWidth="2.6" fill="none" strokeLinecap="round" />
            <path d="M104 118l4 9 9 .6 -7 6 2.5 9 -8.5 -5 -8.5 5 2.5 -9 -7 -6 9 -.6z" fill="#e9a81c" />
          </g>
          <rect x="130" y={yTaglio} width="40" height={AL - 4 - yTaglio} fill="#f4e7b8" stroke="#c9a24f" strokeWidth="1" opacity=".95" />
          <path d={`M130 ${yTaglio} h40`} stroke="#e5481e" strokeWidth="2" strokeDasharray="4 3" />
          {taglio > 0 && (
            <g>
              <path d={`M130 4 V${yTaglio} q-9 -3 -10 -12 V4z`} fill="#f4e7b8" stroke="#c9a24f" strokeWidth="1" />
              <path d={`M170 4 V${yTaglio} q9 -3 10 -12 V4z`} fill="#f4e7b8" stroke="#c9a24f" strokeWidth="1" />
            </g>
          )}
          <g stroke="#f3e8cf" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={taglio > 0.06 ? 0 : 1}>
            <path d="M150 48 V104" strokeDasharray="1 9" />
            <path d="M138 92 l12 14 12 -14" />
          </g>
        </svg>
        {/* il nome della cosa toccata; se è un doppione anche «Fai un regalo» */}
        {scelta && (
          <div className="absolute inset-x-0 -top-[52px] z-20 flex flex-col items-center gap-1.5">
            {scelta.doppione && !trascino && (
              <button onClick={() => { const v = scelta; setScelta(null); onRegala?.(v); }} className="tasto-toppa cliccabile stoffa-vermiglio min-h-11 rounded-full px-5 text-[15px] font-medium shadow-lg" style={{ width: "auto", flexDirection: "row", gap: 8 }}>
                <svg viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="9" width="18" height="12" rx="2" /><path d="M12 9v12M3 14h18M12 9c-2-4-6-4-6-1.5S10 9 12 9zm0 0c2-4 6-4 6-1.5S14 9 12 9z" /></svg>
                Fai un regalo
              </button>
            )}
            <span className="rounded-full bg-feltro px-4 py-1.5 text-[14px] font-medium text-abete shadow-lg">{nomeVoce(scelta)}</span>
          </div>
        )}
      </div>
      {taglio < 1 && <p className="mt-2 text-center text-[14px] text-crema/80">Passa il dito sullo scotch, dall&apos;alto verso il basso.</p>}
      {trascino && <div className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-[70%] drop-shadow-lg" style={{ left: trascino.x, top: trascino.y }}>{figura(trascino.v, 60)}</div>}
    </div>
  );
}
