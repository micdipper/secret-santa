"use client";

// Lo scatolone «addobbi natale», di cartone (spigoli vivi), visto dall'alto. Lo scotch si taglia col dito (la parte
// tagliata sparisce e basta), poi le due ali si aprono VERSO L'ESTERNO in prospettiva, senza coprire la scatola. Sull'ala
// sinistra c'è scritto «Il tuo scatolone»; toccando un doppione la scritta diventa «Fai un regalo» (e si tocca lì).
// Dentro, tre scomparti: Palline (anche le speciali) a sinistra, Luci e Tinsel a destra. Le cose sono appoggiate sul
// fondo (niente ombre) e, se sono tante, una sopra l'altra come nei cassetti della bacheca. I cartellini di stoffa sono
// appunti attaccati sul fondo e le cose li possono coprire. Una cosa si trascina fuori e si lascia sull'albero.
import { useEffect, useMemo, useRef, useState } from "react";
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
const LARG = 340; // larghezza del disegno con le ali aperte (si adatta poi allo schermo)
const CORPO_L = 300; // larghezza della scatola
const CORPO_A = 236; // altezza della scatola
const ALA = 24; // quanto sporgono le ali aperte
const SX = (LARG - CORPO_L) / 2;
export const ALTEZZA_SCATOLONE = CORPO_A + ALA * 2 + 8; // lo spazio che occupa (sempre, anche da chiuso)
export const LARGHEZZA_SCATOLONE = LARG;

// gli scomparti (misure in px del disegno) e la dimensione delle cose dentro
const SCOMPARTI = [
  { nome: "Palline", w: 158, h: 222, iw: 40, ih: 44, dim: 40 },
  { nome: "Luci", w: 126, h: 109, iw: 56, ih: 30, dim: 44 },
  { nome: "Tinsel", w: 126, h: 109, iw: 52, ih: 40, dim: 44 },
] as const;
const catDi = (v: Voce) => (v.tipo === "pallina" ? 0 : v.tipo === "luce" ? 1 : 2);

export function Scatolone({ voci, aperto, onApri, onTrascina, onRegala, className }: { voci: Voce[]; aperto: boolean; onApri: () => void; onTrascina?: (fase: Fase, v: Voce, x: number, y: number) => void; onRegala?: (v: Voce) => void; className?: string }) {
  const [taglio, aggiornaTaglio] = useState(aperto ? 1 : 0);
  const svg = useRef<SVGSVGElement>(null);
  const contenitore = useRef<HTMLDivElement>(null);
  const [scala, setScala] = useState(1);
  const attivo = useRef(false);
  const [trascino, setTrascino] = useState<{ v: Voce; x: number; y: number } | null>(null);
  const [scelta, setScelta] = useState<Voce | null>(null);
  const drag = useRef<{ v: Voce; partito: boolean; x0: number; y0: number } | null>(null);
  const apertoOra = taglio >= 1;

  // il disegno si adatta alla larghezza dello schermo
  useEffect(() => {
    const el = contenitore.current!;
    const ro = new ResizeObserver(() => setScala(Math.min(1.2, el.clientWidth / LARG)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const apri = (p: number) => {
    aggiornaTaglio((t) => {
      const n = p > t ? (p > 0.93 ? 1 : p) : t; // solo in avanti: si taglia, non si ricuce
      if (n >= 1 && t < 1) setTimeout(onApri, 0);
      return n;
    });
  };
  const tagliaDito = (e: React.PointerEvent) => {
    if (!attivo.current || apertoOra) return;
    const r = svg.current!.getBoundingClientRect();
    apri(Math.min(1, Math.max(0, ((e.clientY - r.top) / r.height) * CORPO_A - 6) / (CORPO_A - 12)));
  };
  const yTaglio = 6 + taglio * (CORPO_A - 12);

  // disposizione stabile: le cose si distribuiscono su tutto lo scomparto, sovrapponendosi se sono tante
  const posti = useMemo(() => {
    const rnd = casuale(23);
    const out = new Map<string, { c: number; x: number; y: number; rot: number }>();
    for (let c = 0; c < 3; c++) {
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
        out.set(v.id, { c, x: x + (rnd() - 0.5) * sc.iw * 0.3, y: y + (rnd() - 0.5) * sc.ih * 0.25, rot: (rnd() - 0.5) * (v.tipo === "pallina" ? 60 : 26) });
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
      setScelta(null);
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
    } else if (d) {
      setScelta((s) => (s?.id === d.v.id || !d.v.doppione ? null : d.v)); // un tocco su un doppione: compare «Regala»
    }
  };

  // le ali sono trapezi: più strette verso l'esterno. Chiuse sono dentro la scatola (la coprono), aperte stanno fuori.
  const trapezio = { su: "polygon(7% 0, 93% 0, 100% 100%, 0 100%)", giu: "polygon(0 0, 100% 0, 93% 100%, 7% 100%)", sx: "polygon(0 7%, 100% 0, 100% 100%, 0 93%)", dx: "polygon(0 0, 100% 7%, 100% 93%, 0 100%)" };
  const aliD = apertoOra;

  return (
    <div ref={contenitore} className={`select-none ${className ?? ""}`} style={{ width: "100%", height: ALTEZZA_SCATOLONE * scala }}>
      <div className="relative mx-auto origin-top-left" style={{ width: LARG, height: ALTEZZA_SCATOLONE, transform: `scale(${scala})`, marginLeft: `max(0px, calc((100% - ${LARG * scala}px) / 2))` }}>
        <div className="absolute" style={{ left: SX, top: ALA, width: CORPO_L, height: CORPO_A }}>
          {/* il corpo di cartone (spigoli vivi) con gli scomparti */}
          <div className="absolute inset-0 bg-[#a98f62] shadow-[0_5px_0_#8a7248]" />
          <div className="absolute grid gap-[4px] bg-[#cdb48a] p-[4px]" style={{ inset: 6, gridTemplateColumns: "1.25fr 1fr", gridTemplateRows: "1fr 1fr", visibility: apertoOra ? "visible" : "hidden" }}>
            {SCOMPARTI.map((sc, c) => (
              <div key={sc.nome} className="relative min-h-0 overflow-hidden bg-[#7a6339] shadow-[inset_0_3px_8px_rgba(0,0,0,.45)]" style={{ gridColumn: c === 0 ? 1 : 2, gridRow: c === 0 ? "1 / span 2" : c }}>
                {/* il cartellino attaccato sul fondo, come un appunto: le cose lo coprono */}
                <span className="etichetta-stoffa absolute bottom-1 left-1 bg-feltro px-1.5 py-0.5 text-[11px] leading-none text-abete shadow-sm" style={{ transform: `rotate(${c % 2 ? 3 : -4}deg)` }}>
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
                      <FiguraVoce v={v} dim={sc.dim} />
                      {v.doppione && <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-senape text-[9px] font-bold text-inchiostro shadow">×2</span>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* le quattro ali piccole (trapezi): appaiono ai bordi quando si apre, crescendo verso l'esterno */}
        {(["su", "giu", "sx", "dx"] as const).map((k) => {
          const orizz = k === "su" || k === "giu";
          const pos = k === "su" ? { left: SX, top: 0, width: CORPO_L, height: ALA, transformOrigin: "50% 100%" } : k === "giu" ? { left: SX, top: ALA + CORPO_A, width: CORPO_L, height: ALA, transformOrigin: "50% 0%" } : k === "sx" ? { left: SX - ALA, top: ALA, width: ALA, height: CORPO_A, transformOrigin: "100% 50%" } : { left: SX + CORPO_L, top: ALA, width: ALA, height: CORPO_A, transformOrigin: "0% 50%" };
          return (
            <div key={k} className="pointer-events-none absolute" style={{ ...pos, clipPath: trapezio[k], background: k === "su" || k === "dx" ? KRAFT_CHIARO : KRAFT, transform: aliD ? "scale(1)" : orizz ? "scaleY(0)" : "scaleX(0)", transition: "transform 650ms cubic-bezier(.25,1.4,.45,1)", filter: "brightness(.93)" }} />
          );
        })}

        {/* il coperchio chiuso: due metà che si aprono scorrendo verso i lati e rimpicciolendo (diventano le ali) */}
        {(["sx", "dx"] as const).map((l) => (
          <div key={l} className="pointer-events-none absolute" style={{ left: l === "sx" ? SX : SX + CORPO_L / 2, top: ALA, width: CORPO_L / 2, height: CORPO_A, background: l === "sx" ? KRAFT : KRAFT_CHIARO, boxShadow: "inset 0 0 0 2px " + KRAFT_SCURO, transformOrigin: l === "sx" ? "0 50%" : "100% 50%", transform: aliD ? "scaleX(.02)" : "none", opacity: aliD ? 0 : 1, transition: "transform 700ms cubic-bezier(.4,0,.3,1), opacity 300ms 450ms" }} />
        ))}

        {/* scritta e scotch (solo da chiuso): la parte tagliata sparisce e basta */}
        <svg
          ref={svg}
          viewBox={`0 0 ${CORPO_L} ${CORPO_A}`}
          className="absolute touch-none"
          style={{ left: SX, top: ALA, width: CORPO_L, height: CORPO_A, display: apertoOra ? "none" : "block" }}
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
          <g transform="translate(8 -10) rotate(-6 60 120)" style={FONT}>
            <text x="14" y="110" fontSize="30" fill="#1c241d" style={FONT}>addobbi</text>
            <text x="14" y="146" fontSize="36" fill="#e5481e" style={FONT}>natale</text>
            <path d="M14 154 q46 -10 112 0" stroke="#e5481e" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M140 88l4 10 10 .7 -8 6.6 2.8 10 -8.8 -5.6 -8.8 5.6 2.8 -10 -8 -6.6 10 -.7z" fill="#e9a81c" />
          </g>
          <rect x="132" y={yTaglio} width="36" height={CORPO_A - 2 - yTaglio} fill="#f4e7b8" stroke="#c9a24f" strokeWidth="1" opacity=".95" />
          <path d={`M132 ${yTaglio} h36`} stroke="#e5481e" strokeWidth="2" strokeDasharray="4 3" />
          <g stroke="#f3e8cf" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={taglio > 0.06 ? 0 : 1}>
            <path d="M150 40 V92" strokeDasharray="1 9" />
            <path d="M139 80 l11 12 11 -12" />
          </g>
        </svg>

        {/* «Regala»: sul doppione toccato, nella pillola vermiglio a toppa, sopra lo scatolone */}
        {scelta?.doppione && !trascino && (
          <button onClick={() => { const v = scelta; setScelta(null); onRegala?.(v); }} className="tasto-toppa cliccabile stoffa-vermiglio cucitura absolute left-1/2 z-20 min-h-12 -translate-x-1/2 rounded-full px-7 text-[18px] font-titolo" style={{ top: -44, width: "auto", flexDirection: "row", gap: 8 }}>
            Regala
          </button>
        )}
      </div>
      {trascino && <div className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-[70%] drop-shadow-lg" style={{ left: trascino.x, top: trascino.y }}><FiguraVoce v={trascino.v} dim={60} /></div>}
    </div>
  );
}
