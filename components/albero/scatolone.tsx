"use client";

// Lo scatolone «addobbi natale», di cartone (spigoli vivi), visto dall'alto. Lo scotch si taglia col dito (la parte
// tagliata sparisce e basta), poi le due ali si aprono VERSO L'ESTERNO in prospettiva, senza coprire la scatola. Sull'ala
// sinistra c'è scritto «Il tuo scatolone»; toccando un doppione la scritta diventa «Fai un regalo» (e si tocca lì).
// Dentro, tre scomparti: Palline (anche le speciali) a sinistra, Luci e Tinsel a destra. Le cose sono appoggiate sul
// fondo (niente ombre) e, se sono tante, una sopra l'altra come nei cassetti della bacheca. I cartellini di stoffa sono
// appunti attaccati sul fondo e le cose li possono coprire. Una cosa si trascina fuori e si lascia sull'albero.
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
const LARG = 316; // larghezza totale con le ali aperte
const CORPO_L = 200; // larghezza della scatola
const CORPO_A = 150; // altezza della scatola
const SX = (LARG - CORPO_L) / 2;

// gli scomparti (misure in px) e la dimensione delle cose dentro
const SCOMPARTI = [
  { nome: "Palline", w: 98, h: 130, iw: 32, ih: 36, dim: 32 },
  { nome: "Luci", w: 78, h: 63, iw: 40, ih: 22, dim: 33 },
  { nome: "Tinsel", w: 78, h: 63, iw: 40, ih: 32, dim: 33 },
] as const;
const catDi = (v: Voce) => (v.tipo === "pallina" ? 0 : v.tipo === "luce" ? 1 : 2);

export function Scatolone({ voci, aperto, onApri, onTrascina, onRegala, onTitolo, className }: { voci: Voce[]; aperto: boolean; onApri: () => void; onTrascina?: (fase: Fase, v: Voce, x: number, y: number) => void; onRegala?: (v: Voce) => void; onTitolo?: () => void; className?: string }) {
  const [taglio, aggiornaTaglio] = useState(aperto ? 1 : 0);
  const svg = useRef<SVGSVGElement>(null);
  const attivo = useRef(false);
  const [trascino, setTrascino] = useState<{ v: Voce; x: number; y: number } | null>(null);
  const [scelta, setScelta] = useState<Voce | null>(null);
  const drag = useRef<{ v: Voce; partito: boolean; x0: number; y0: number } | null>(null);
  const apertoOra = taglio >= 1;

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
      setScelta((s) => (s?.id === d.v.id ? null : d.v)); // un tocco: se è un doppione l'ala dice «Fai un regalo»
    }
  };

  const regalo = !!scelta?.doppione;
  // quattro ali: a sinistra e a destra (lunghe quanto la scatola) e in alto e in basso (mezza scatola). Chiuse coprono
  // tutto; aperte stanno FUORI, in prospettiva, senza coprire la scatola. La scritta sta sull'ala in alto.
  const prospettiva = (rot: string) => `perspective(700px) ${rot}`;
  const ali = {
    sx: { style: { left: SX, top: 0, width: CORPO_L / 2, height: CORPO_A, transformOrigin: "left center", transform: prospettiva(`rotateY(${apertoOra ? -125 : 0}deg)`) }, colore: KRAFT, retro: "#bfa579", z: 3 },
    dx: { style: { right: SX, top: 0, width: CORPO_L / 2, height: CORPO_A, transformOrigin: "right center", transform: prospettiva(`rotateY(${apertoOra ? 125 : 0}deg)`) }, colore: KRAFT_CHIARO, retro: "#cdb48a", z: 3 },
    su: { style: { left: SX, top: 0, width: CORPO_L, height: CORPO_A / 2, transformOrigin: "center top", transform: prospettiva(`rotateX(${apertoOra ? 125 : 0}deg)`) }, colore: KRAFT_CHIARO, retro: "#c9b080", z: 2 },
    giu: { style: { left: SX, bottom: 6, width: CORPO_L, height: CORPO_A / 2, transformOrigin: "center bottom", transform: prospettiva(`rotateX(${apertoOra ? -125 : 0}deg)`) }, colore: KRAFT, retro: "#bfa579", z: 2 },
  } as const;
  const faccia = { position: "absolute" as const, inset: 0, backfaceVisibility: "hidden" as const, boxShadow: "inset 0 0 0 2px " + KRAFT_SCURO };
  const scrittaSu = regalo ? (
    <button onClick={() => { const v = scelta!; setScelta(null); onRegala?.(v); }} className="font-titolo text-[20px] leading-none text-vermiglio-scuro" style={{ padding: "8px 10px" }}>Fai un regalo</button>
  ) : (
    <button onClick={onTitolo} className="font-titolo text-[19px] leading-none text-inchiostro/80" style={{ padding: "8px 10px" }}>Il tuo scatolone</button>
  );

  return (
    <div className={`select-none ${className ?? ""}`} style={{ width: LARG, maxWidth: "100%" }}>
      <div className="relative mx-auto" style={{ width: LARG, height: CORPO_A + 6 }}>
        {/* il corpo di cartone (spigoli vivi) con gli scomparti */}
        <div className="absolute bg-[#a98f62] shadow-[0_5px_0_#8a7248]" style={{ left: SX, top: 0, width: CORPO_L, height: CORPO_A }} />
        <div className="absolute grid gap-[4px] bg-[#cdb48a] p-[4px]" style={{ left: SX + 6, top: 6, width: CORPO_L - 12, height: CORPO_A - 12, gridTemplateColumns: "1.25fr 1fr", gridTemplateRows: "1fr 1fr", isolation: "isolate", visibility: apertoOra ? "visible" : "hidden" }}>
          {SCOMPARTI.map((sc, c) => (
            <div key={sc.nome} className="relative min-h-0 overflow-hidden bg-[#7a6339] shadow-[inset_0_3px_8px_rgba(0,0,0,.45)]" style={{ gridColumn: c === 0 ? 1 : 2, gridRow: c === 0 ? "1 / span 2" : c }}>
              {/* il cartellino attaccato sul fondo, come un appunto: le cose lo coprono */}
              <span className="etichetta-stoffa absolute bottom-1 left-1 bg-feltro px-1.5 py-0.5 text-[10px] leading-none text-abete shadow-sm" style={{ transform: `rotate(${c % 2 ? 3 : -4}deg)` }}>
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
        {/* le quattro ali */}
        {(Object.keys(ali) as (keyof typeof ali)[]).map((k) => {
          const al = ali[k];
          return (
            <div key={k} className="absolute" style={{ ...al.style, transformStyle: "preserve-3d", transition: "transform 950ms cubic-bezier(.25,1.3,.45,1)", transitionDelay: k === "su" || k === "giu" ? "90ms" : "0ms", zIndex: al.z, pointerEvents: apertoOra && k === "su" ? "auto" : "none" }}>
              <div style={{ ...faccia, background: al.colore }} />
              <div style={{ ...faccia, transform: k === "su" || k === "giu" ? "rotateX(180deg)" : "rotateY(180deg)", background: al.retro }} className="flex items-center justify-center">
                {k === "su" && <div>{scrittaSu}</div>}
              </div>
            </div>
          );
        })}
        {/* scritta e scotch (solo da chiuso): la parte tagliata sparisce e basta */}
        <svg
          ref={svg}
          viewBox={`0 0 ${CORPO_L} ${CORPO_A}`}
          className="absolute z-20 touch-none"
          style={{ left: SX, top: 0, width: CORPO_L, height: CORPO_A, display: apertoOra ? "none" : "block" }}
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
          <g transform="translate(0 -22) rotate(-6 40 90)" style={FONT}>
            <text x="12" y="86" fontSize="20" fill="#1c241d" style={FONT}>addobbi</text>
            <text x="12" y="112" fontSize="24" fill="#e5481e" style={FONT}>natale</text>
            <path d="M12 118 q30 -8 74 0" stroke="#e5481e" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <path d="M92 70l3 7 7 .5 -5.500 4.500 2 7 -6.500 -4 -6.500 4 2 -7 -5.500 -4.500 7 -.5z" fill="#e9a81c" />
          </g>
          <rect x="82" y={yTaglio} width="36" height={CORPO_A - 2 - yTaglio} fill="#f4e7b8" stroke="#c9a24f" strokeWidth="1" opacity=".95" />
          <path d={`M82 ${yTaglio} h36`} stroke="#e5481e" strokeWidth="2" strokeDasharray="4 3" />
          <g stroke="#f3e8cf" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={taglio > 0.06 ? 0 : 1}>
            <path d="M100 38 V80" strokeDasharray="1 8" />
            <path d="M90 70 l10 11 10 -11" />
          </g>
        </svg>
      </div>
      {trascino && <div className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-[70%] drop-shadow-lg" style={{ left: trascino.x, top: trascino.y }}><FiguraVoce v={trascino.v} dim={60} /></div>}
    </div>
  );
}
