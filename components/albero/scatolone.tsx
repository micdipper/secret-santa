"use client";

// Lo scatolone «addobbi natale», di cartone (spigoli vivi), visto dall'alto. Lo scotch copre tutta la linea di taglio e si
// taglia col dito dall'alto (la parte tagliata sparisce e basta). Poi si aprono le alette, come in una scatola vera, in
// DUE TEMPI: prima le due grandi (destra e sinistra), poi le due piccole (sopra e sotto, uguali tra loro). Ognuna ruota
// di PIÙ di 180° (si ripiega fuori, contro il bordo) e finisce dov'era nella versione precedente, vista in prospettiva.
// Dentro, tre scomparti: Palline (anche le speciali) a sinistra, Luci e Tinsel a destra. Le cose sono appoggiate sul
// fondo (niente ombre): più sono poche e più sono grandi (senza esagerare); oltre una certa quantità smettono di
// rimpicciolire e si sovrappongono un po' a caso, come le toppe nei cassetti della bacheca. I cartellini di stoffa sono
// appunti attaccati sul fondo e le cose li possono coprire. Una cosa si trascina fuori e si lascia sull'albero.
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { COLORI_LUCI, FINITURE, NOMI_MOTIVO, TUTTE_LE_PALLINE, chiavePallina, eSpeciale, pallinaDiProva, type ColoreLuce, type ColoreTinsel, type Pallina } from "@/lib/albero";
import type { Tipo } from "./albero-gira";
import { PallinaCanvas } from "./pallina";
import { TinselSvg } from "./tinsel";

const KRAFT = "#cdb48a";
const KRAFT_CHIARO = "#e0cba3";
const KRAFT_SCURO = "#a98f62";
const FONT = { fontFamily: "var(--font-basteleur), Georgia, serif" } as const;

const NOMI_FORMA: Record<string, string> = { tonda: "Pallina rotonda", goccia: "Goccia", fiocco: "Fiocco di neve", ghiacciolo: "Ghiacciolo", pigna: "Pigna" };
export type Voce = { id: string; tipo: Tipo; pallina?: Pallina; luce?: ColoreLuce; tinsel?: ColoreTinsel; usata?: boolean };
export const speciale = (v: Voce) => v.tipo === "pallina" && eSpeciale(v.pallina!);
export function nomeVoce(v: Voce) {
  if (v.tipo === "luce") return `Luci ${v.luce}`;
  if (v.tipo === "tinsel") return `Tinsel ${v.tinsel}`;
  const p = v.pallina!;
  const forma = NOMI_FORMA[p.forma];
  if (p.colore === "olo") return `${forma} olografica`;
  if (p.colore === "brina") return `${forma} brina`;
  if (p.colore === "neon") return `${forma} neon`;
  return `${forma} ${NOMI_MOTIVO[p.motivo ?? "tinta"]} · ${FINITURE[p.colore].nome}`;
}

// Un DOPPIONE è una cosa di cui nello scatolone ce n'è almeno un'altra identica. I doppioni stanno sempre uniti e segnati (×2, ×3…),
// e sono quelli che si possono regalare.
export const chiaveVoce = (v: Voce) => (v.tipo === "pallina" ? `p|${chiavePallina(v.pallina!)}` : v.tipo === "luce" ? `l|${v.luce}` : `t|${v.tinsel}`);
export function contaVoci(voci: Voce[]) {
  const m = new Map<string, number>();
  for (const v of voci) if (!v.usata) m.set(chiaveVoce(v), (m.get(chiaveVoce(v)) ?? 0) + 1);
  return m;
}
// una per ogni gruppo di doppioni: quello che si può regalare
export function regalabili(voci: Voce[]) {
  const m = contaVoci(voci);
  const visti = new Set<string>();
  return voci.filter((v) => {
    const k = chiaveVoce(v);
    if (v.usata || (m.get(k) ?? 0) < 2 || visti.has(k)) return false;
    visti.add(k);
    return true;
  });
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

// Voci di prova: quante palline, luci e tinsel ci sono nello scatolone si decide dalla sala prove.
// Le palline sono assortite (forma, finitura e motivo diversi); le prime due, la prima luce e il primo tinsel sono «doppioni»
// (si possono regalare: così si prova il regalo con ognuno dei tre tipi).
const COLORI_LUCE_PROVA: ColoreLuce[] = ["rosso", "rosso", "rosso", "viola", "blu", "verde"];
const COLORI_TINSEL_PROVA: ColoreTinsel[] = ["verde", "verde", "verde", "blu", "viola", "argento"];
export function vociProva(palline = 16, luci = 2, tinsel = 2): Voce[] {
  const out: Voce[] = [];
  if (palline >= TUTTE_LE_PALLINE.length) {
    // tutte e 70, una per una (nel sito vero non c'è nessun tetto oltre al catalogo)
    TUTTE_LE_PALLINE.forEach((p, i) => out.push({ id: `p${i}`, tipo: "pallina", pallina: p }));
  } else {
    // qualche doppione vero: ×2, ×2 e ×3 (nel gioco ne possono uscire anche ×4, ×5…)
    for (let i = 0; i < palline; i++) out.push({ id: `p${i}`, tipo: "pallina", pallina: pallinaDiProva(i < 2 ? 0 : i < 4 ? 2 : i < 7 ? 4 : i) });
  }
  for (let i = 0; i < luci; i++) out.push({ id: `l${i}`, tipo: "luce", luce: COLORI_LUCE_PROVA[i % 6] });
  for (let i = 0; i < tinsel; i++) out.push({ id: `t${i}`, tipo: "tinsel", tinsel: COLORI_TINSEL_PROVA[i % 6] });
  return out;
}
export const VOCI_PROVA: Voce[] = vociProva();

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

// ---------------------------------------------------------------- gli scomparti e la dimensione delle cose dentro
// misure del fondo di ogni scomparto (px del disegno); aw e ah = quanto occupa una cosa rispetto a `dim` (per le
// palline conta il corpo della pallina, non tutto il quadrato del disegno); max = la dimensione più grande che prende
// quando ce ne sono poche («senza esagerare»); min = sotto questa non rimpicciolisce più e le cose si sovrappongono.
const SCOMPARTI = [
  { nome: "Palline", w: 153, h: 216, aw: 0.62, ah: 0.78, max: 92, min: 34 },
  { nome: "Luci", w: 123, h: 106, aw: 1.2, ah: 0.64, max: 88, min: 44 },
  { nome: "Tinsel", w: 123, h: 106, aw: 1.2, ah: 0.95, max: 84, min: 44 },
] as const;
const catDi = (v: Voce) => (v.tipo === "pallina" ? 0 : v.tipo === "luce" ? 1 : 2);

// La dimensione di ogni cosa dipende da quante ce n'è nello scomparto: si prova ogni disposizione a griglia e si
// tiene quella che le fa più grandi. Con tante cose arriva al minimo e da lì in poi non rimpicciolisce più.
export function dimensioneCose(c: 0 | 1 | 2, n: number) {
  const sc = SCOMPARTI[c];
  const pad = 8;
  let meglio = 0;
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    const righe = Math.ceil(n / cols);
    meglio = Math.max(meglio, Math.min((sc.w - pad) / (cols * sc.aw), (sc.h - pad) / (righe * sc.ah)));
  }
  return Math.max(sc.min, Math.min(sc.max, meglio));
}


export function Scatolone({ voci, aperto, onApri, onTrascina, onRegala, className }: { voci: Voce[]; aperto: boolean; onApri: () => void; onTrascina?: (fase: Fase, v: Voce, x: number, y: number) => void; onRegala?: (v: Voce) => void; className?: string }) {
  const [taglio, aggiornaTaglio] = useState(aperto ? 1 : 0);
  const svg = useRef<SVGSVGElement>(null);
  const contenitore = useRef<HTMLDivElement>(null);
  const [scala, setScala] = useState(1);
  const attivo = useRef(false);
  const [trascino, setTrascino] = useState<{ v: Voce; x: number; y: number } | null>(null);
  const [scelta, setScelta] = useState<Voce | null>(null);
  // se quando si apre non c'è né una luce né un tinsel, negli angoli dei loro scomparti ci sono le ragnatele (si tolgono toccandole)
  const conta = useMemo(() => contaVoci(voci), [voci]);
  const eDoppione = (v: Voce) => (conta.get(chiaveVoce(v)) ?? 0) >= 2;
  const senzaFili = !voci.some((v) => v.tipo !== "pallina" && !v.usata);
  const [ragnatele, setRagnatele] = useState<string[]>(() => (aperto && senzaFili ? RAGNATELE.map((r) => r.id) : []));
  const drag = useRef<{ v: Voce; partito: boolean; x0: number; y0: number } | null>(null);
  const apertoOra = taglio >= 1;
  const fermo = useReducedMotion();
  // l'angolo di ogni coppia di alette (gradi): 0 = chiusa sopra la scatola, 90 = in piedi, oltre 180 = ripiegata fuori
  const lat = useMotionValue(aperto ? ANGOLO_FINALE : 0);
  const ver = useMotionValue(aperto ? ANGOLO_FINALE : 0);

  // il disegno si adatta alla larghezza dello schermo
  useEffect(() => {
    const el = contenitore.current!;
    const ro = new ResizeObserver(() => setScala(Math.min(1.2, el.clientWidth / LARG)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // le alette si aprono in due tempi: prima destra e sinistra, poi sopra e sotto. Salgono, superano i 180° (rimbalzo) e
  // si assestano nella posizione finale.
  const apriAlette = () => {
    if (fermo) {
      lat.set(ANGOLO_FINALE);
      ver.set(ANGOLO_FINALE);
      return;
    }
    const prova = { duration: 1.25, times: [0, 0.22, 0.5, 0.78, 1], ease: "easeInOut" as const };
    const via = [0, 75, 175, ANGOLO_FINALE + 16, ANGOLO_FINALE];
    animate(lat, via, prova);
    animate(ver, via, { ...prova, delay: 1.0 });
  };

  const apri = (p: number) => {
    aggiornaTaglio((t) => {
      const n = p > t ? (p > 0.93 ? 1 : p) : t; // solo in avanti: si taglia, non si ricuce
      if (n >= 1 && t < 1) {
        setTimeout(onApri, 0);
        setTimeout(apriAlette, 0);
        if (senzaFili) setTimeout(() => setRagnatele(RAGNATELE.map((r) => r.id)), 0);
      }
      return n;
    });
  };
  const tagliaDito = (e: React.PointerEvent) => {
    if (!attivo.current || apertoOra) return;
    const r = svg.current!.getBoundingClientRect();
    apri(Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)));
  };
  const yTaglio = taglio * CORPO_A;

  // disposizione stabile: le cose occupano tutto lo scomparto; se sono tante si sovrappongono un po' a caso.
  // I DOPPIONI (cose identiche: ×2, ×3, ×4… senza limite) formano un solo gruppo: stanno uniti, impilati, con un solo segno ×N.
  const { posti, dims, gruppi } = useMemo(() => {
    const rnd = casuale(23);
    const out = new Map<string, { x: number; y: number; rot: number }>();
    const dims = [0, 0, 0];
    const gruppi: { id: string; c: 0 | 1 | 2; voci: Voce[] }[] = [];
    for (let c = 0 as 0 | 1 | 2; c < 3; c = (c + 1) as 0 | 1 | 2) {
      const sc = SCOMPARTI[c];
      const perChiave = new Map<string, Voce[]>();
      for (const v of voci) if (catDi(v) === c && !v.usata) perChiave.set(chiaveVoce(v), [...(perChiave.get(chiaveVoce(v)) ?? []), v]);
      const gr = [...perChiave.entries()].map(([chiave, vs]) => ({ id: chiave, c, voci: vs })); // id = l'oggetto stesso: il gruppo non cambia posto quando ne esce uno
      gruppi.push(...gr);
      const n = gr.length;
      const d = dimensioneCose(c, n);
      dims[c] = d;
      const iw = d * sc.aw;
      const ih = d * sc.ah;
      // colonne e righe: quelle che riempiono meglio lo scomparto (se le cose non ci stanno, si sovrappongono)
      let cols = 1;
      let meglio = -1;
      for (let k = 1; k <= Math.max(1, n); k++) {
        const r = Math.ceil(n / k);
        const x = Math.min((sc.w - 8) / (k * sc.aw), (sc.h - 8) / (r * sc.ah));
        if (x > meglio + 0.01) {
          meglio = x;
          cols = k;
        }
      }
      const righe = Math.max(1, Math.ceil(n / cols));
      const sparso = d <= sc.min + 0.5 && n > 1; // oltre il minimo: sovrapposte e un po' sparse
      const passoX = cols === 1 ? 0 : (sc.w - iw) / (cols - 1);
      const passoY = righe === 1 ? 0 : (sc.h - ih) / (righe - 1);
      const largoX = Math.min(passoX, Math.max(iw * 1.15, passoX));
      gr.forEach((g, i) => {
        const col = i % cols;
        const riga = Math.floor(i / cols);
        const x = cols === 1 ? sc.w / 2 : iw / 2 + col * Math.max(passoX, 0);
        const y = righe === 1 ? sc.h / 2 : ih / 2 + riga * Math.max(passoY, 0);
        const jx = (sparso ? 0.55 : 0.12) * (sparso ? Math.max(passoX, iw * 0.5) : Math.min(largoX, iw));
        const jy = (sparso ? 0.55 : 0.12) * (sparso ? Math.max(passoY, ih * 0.5) : Math.min(passoY || ih, ih));
        const px = Math.min(sc.w - iw / 2, Math.max(iw / 2, x + (rnd() - 0.5) * jx));
        const py = Math.min(sc.h - ih / 2, Math.max(ih / 2 + 6, y + (rnd() - 0.5) * jy)); // un po' d'aria sopra, per il segno «×N»
        out.set(g.id, { x: px, y: py, rot: (rnd() - 0.5) * (c === 0 ? (sparso ? 70 : 40) : 20) });
      });
    }
    return { posti: out, dims, gruppi };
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
      setScelta((s) => (s?.id === d.v.id || !eDoppione(d.v) ? null : d.v)); // un tocco su un doppione: compare «Regala»
    }
  };

  const geom = {
    sx: { left: SX, top: ALA, width: CORPO_L / 2, height: CORPO_A, origine: "0% 50%", asse: "X", fondo: KRAFT, taglio: (t: number) => `polygon(0 0, 100% ${t}%, 100% ${100 - t}%, 0 100%)` },
    dx: { left: SX + CORPO_L / 2, top: ALA, width: CORPO_L / 2, height: CORPO_A, origine: "100% 50%", asse: "X", fondo: KRAFT_CHIARO, taglio: (t: number) => `polygon(0 ${t}%, 100% 0, 100% 100%, 0 ${100 - t}%)` },
    su: { left: SX, top: ALA, width: CORPO_L, height: CORPO_A / 2, origine: "50% 0%", asse: "Y", fondo: KRAFT_CHIARO, taglio: (t: number) => `polygon(0 0, 100% 0, ${100 - t}% 100%, ${t}% 100%)` },
    giu: { left: SX, top: ALA + CORPO_A / 2, width: CORPO_L, height: CORPO_A / 2, origine: "50% 100%", asse: "Y", fondo: KRAFT, taglio: (t: number) => `polygon(${t}% 0, ${100 - t}% 0, 100% 100%, 0 100%)` },
  } as const;
  const aletta = (k: keyof typeof geom, angolo: MotionValue<number>, etichetta?: boolean) => (
    <Aletta key={k} g={geom[k]} angolo={angolo} lunghezza={geom[k].asse === "X" ? CORPO_L / 2 : CORPO_A / 2} sotto={k === "su" || k === "giu"}>
      {etichetta && <Scritta />}
    </Aletta>
  );

  return (
    <div ref={contenitore} className={`select-none ${className ?? ""}`} style={{ width: "100%", height: ALTEZZA_SCATOLONE * scala }}>
      <div className="relative mx-auto origin-top-left" style={{ width: LARG, height: ALTEZZA_SCATOLONE, transform: `scale(${scala})`, marginLeft: `max(0px, calc((100% - ${LARG * scala}px) / 2))` }}>
        <div className="absolute" style={{ left: SX, top: ALA, width: CORPO_L, height: CORPO_A }}>
          {/* il corpo di cartone (spigoli vivi) con gli scomparti */}
          <div className="absolute inset-0 bg-[#a98f62] shadow-[0_5px_0_#8a7248]" />
          <div className="absolute grid gap-[4px] bg-[#cdb48a] p-[4px]" style={{ inset: 6, gridTemplateColumns: "1.25fr 1fr", gridTemplateRows: "1fr 1fr", visibility: apertoOra ? "visible" : "hidden", zIndex: 0 }}>
            {SCOMPARTI.map((sc, c) => (
              <div key={sc.nome} className="relative min-h-0 overflow-hidden bg-[#7a6339] shadow-[inset_0_3px_8px_rgba(0,0,0,.45)]" style={{ gridColumn: c === 0 ? 1 : 2, gridRow: c === 0 ? "1 / span 2" : c }}>
                {/* il cartellino attaccato sul fondo, come un appunto: le cose lo coprono */}
                <span className="etichetta-stoffa absolute bottom-1 left-1 bg-feltro px-1.5 py-0.5 text-[11px] leading-none text-abete shadow-sm" style={{ transform: `rotate(${c % 2 ? 3 : -4}deg)` }}>
                  {sc.nome}
                </span>
                {c > 0 && (
                  <AnimatePresence>
                    {RAGNATELE.filter((r) => r.c === c && ragnatele.includes(r.id)).map((r) => <Ragnatela key={r.id} angolo={r.angolo} onTocca={() => setRagnatele((x) => x.filter((i) => i !== r.id))} />)}
                  </AnimatePresence>
                )}
                {gruppi.filter((g) => g.c === c).map((g) => {
                  const q = posti.get(g.id)!;
                  const v = g.voci[g.voci.length - 1]; // quello che si trascina o si regala
                  const m = Math.min(g.voci.length, 3); // al massimo 3 copie impilate; il numero vero è nel segno ×N
                  const d = dims[c];
                  const dx = (c === 0 ? 0.17 : 0.1) * d;
                  const dy = (c === 0 ? 0.03 : 0.12) * d;
                  return (
                    <div
                      key={g.id}
                      className="absolute cursor-grab touch-none transition-[left,top] duration-300 ease-out"
                      style={{ left: q.x, top: q.y, width: (c === 0 ? d : d * 1.2) + (m - 1) * dx, height: (c === 0 ? d : d * 0.95) + (m - 1) * dy, transform: `translate(-50%,-50%) rotate(${q.rot}deg)`, zIndex: scelta && g.voci.some((x) => x.id === scelta.id) ? 50 : 1 }}
                      onPointerDown={(e) => giu(e, v)}
                      onPointerMove={muovi}
                      onPointerUp={su}
                      onPointerCancel={su}
                      role="button"
                      aria-label={g.voci.length > 1 ? `${nomeVoce(v)}, ${g.voci.length} uguali` : nomeVoce(v)}
                    >
                      {Array.from({ length: m }, (_, k) => (
                        <div key={k} className="absolute" style={{ left: k * dx, top: (m - 1 - k) * dy, opacity: trascino?.v.id === v.id && k === m - 1 ? 0.25 : 1 }}>
                          <FiguraVoce v={v} dim={d} />
                        </div>
                      ))}
                      {g.voci.length > 1 && <span className={`absolute flex h-4 min-w-4 items-center justify-center rounded-full bg-senape px-1 text-[9px] font-bold text-inchiostro shadow ${c === 0 ? "top-[14%] right-[8%]" : "-top-1 -right-1"}`}>×{g.voci.length}</span>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* le quattro alette: quelle di sopra e di sotto stanno sotto quelle di destra e sinistra (come in una scatola vera) */}
        {aletta("su", ver)}
        {aletta("giu", ver)}
        {aletta("sx", lat, true)}
        {aletta("dx", lat)}

        {/* lo scotch: copre tutta la linea di taglio, da bordo a bordo; la parte tagliata sparisce e basta */}
        <svg
          ref={svg}
          viewBox={`0 0 ${CORPO_L} ${CORPO_A}`}
          className="absolute touch-none"
          overflow="visible"
          style={{ left: SX, top: ALA, width: CORPO_L, height: CORPO_A, display: apertoOra ? "none" : "block", zIndex: 5 }}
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
          <rect x="132" y={taglio > 0 ? yTaglio : -6} width="36" height={CORPO_A + 6 - (taglio > 0 ? yTaglio : -6)} fill="#f4e7b8" stroke="#c9a24f" strokeWidth="1" opacity=".96" />
          {taglio > 0 && <path d={`M132 ${yTaglio} h36`} stroke="#e5481e" strokeWidth="2.4" strokeDasharray="4 3" />}
          <g stroke="#b9852a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={taglio > 0.06 ? 0 : 0.8}>
            <path d="M150 30 V92" strokeDasharray="1 9" />
            <path d="M139 80 l11 12 11 -12" />
          </g>
        </svg>

        {/* «Regala»: sul doppione toccato, nella pillola vermiglio a toppa, sopra lo scatolone */}
        {scelta && eDoppione(scelta) && !trascino && (
          <button onClick={() => { const v = scelta; setScelta(null); onRegala?.(v); }} className="cucitura cliccabile stoffa-vermiglio absolute inset-x-0 z-20 mx-auto flex h-11 w-fit items-center justify-center gap-2 rounded-full px-5 font-titolo text-[16px] leading-none" style={{ top: -56 }}>
            <svg viewBox="0 0 24 24" className="relative size-[18px] -translate-y-[1.5px] fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v8h14v-8M12 8v12M12 8C9 8 7 6.5 8 5s4 0 4 3zM12 8c3 0 5-1.500 4-3s-4 0-4 3z" /></svg>
            <span className="relative translate-y-[1.5px]">Fai un regalo</span>
          </button>
        )}
      </div>
      {trascino && <div className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-[70%] drop-shadow-lg" style={{ left: trascino.x, top: trascino.y }}><FiguraVoce v={trascino.v} dim={trascino.v.tipo === "pallina" ? 64 : 56} /></div>}
    </div>
  );
}

// ---------------------------------------------------------------- l'aletta che ruota
// Quanto SI VEDE un'aletta lunga `lunghezza` quando è ruotata di `gradi`: finché sta sopra la scatola (0-90°) occupa tutta la
// sua lunghezza e si accorcia salendo; oltre i 90° si ripiega fuori e si vede in prospettiva (al massimo LV a piatto).
// Finita la rotazione (ANGOLO_FINALE) sporge esattamente ALA, come prima.
const LV = (ALA * 5) / 3;
const ANGOLO_FINALE = 180 + (Math.acos(ALA / LV) * 180) / Math.PI; // ≈ 233°: più di mezzo giro
const proiezione = (gradi: number, lunghezza: number) => {
  const c = Math.cos((gradi * Math.PI) / 180);
  return c >= 0 ? c : (c * LV) / lunghezza;
};

type Geom = { left: number; top: number; width: number; height: number; origine: string; asse: "X" | "Y"; fondo: string; taglio: (t: number) => string };
function Aletta({ g, angolo, lunghezza, sotto, children }: { g: Geom; angolo: MotionValue<number>; lunghezza: number; sotto: boolean; children?: React.ReactNode }) {
  const scala = useTransform(angolo, (a) => proiezione(a, lunghezza));
  // dopo i 90° il bordo libero si stringe (trapezio, in prospettiva)
  const clipPath = useTransform(angolo, (a) => g.taglio(Math.min(1, Math.max(0, (a - 90) / 143)) * 7));
  const filter = useTransform(angolo, (a) => `brightness(${1 - 0.07 * Math.min(1, Math.max(0, (a - 90) / 60))})`);
  const scritta = useTransform(angolo, [0, 55, 80], [1, 1, 0]);
  return (
    <motion.div
      className="pointer-events-none absolute"
      style={{ left: g.left, top: g.top, width: g.width, height: g.height, background: g.fondo, boxShadow: `inset 0 0 0 2px ${KRAFT_SCURO}`, transformOrigin: g.origine, scaleX: g.asse === "X" ? scala : 1, scaleY: g.asse === "Y" ? scala : 1, clipPath, filter, zIndex: sotto ? 1 : 2, backgroundColor: sotto ? "#c4aa7c" : g.fondo }}
    >
      <motion.div className="absolute inset-0" style={{ opacity: scritta }}>{children}</motion.div>
    </motion.div>
  );
}

// la scritta sul coperchio (sull'aletta di sinistra): piccola e tutta leggibile, lontana dallo scotch (che sta tra x 132 e 168)
function Scritta() {
  return (
    <svg viewBox={`0 0 ${CORPO_L / 2} ${CORPO_A}`} className="absolute inset-0 size-full" style={FONT} aria-hidden="true">
      <g transform="translate(18 100) rotate(-5 50 20)" style={FONT}>
        <text x="0" y="0" fontSize="21" fill="#1c241d" style={FONT}>addobbi</text>
        <text x="0" y="30" fontSize="26" fill="#e5481e" style={FONT}>natale</text>
        <path d="M0 38 q36 -7 90 0" stroke="#e5481e" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <path d="M112 -30l3 7.4 7.4 .5 -5.9 4.9 2 7.4 -6.5 -4.2 -6.5 4.2 2 -7.4 -5.9 -4.9 7.4 -.5z" fill="#e9a81c" />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------- le ragnatele (scatolone senza luci né tinsel)
const RAGNATELE = [
  { id: "r1", c: 1, angolo: "tr" },
  { id: "r2", c: 2, angolo: "br" },
  { id: "r3", c: 1, angolo: "bl" },
] as const;
type Angolo = "tl" | "tr" | "bl" | "br";

// Una ragnatela d'angolo: toccandola ondeggia, si stacca e cade (un'animazione molto semplice)
function Ragnatela({ angolo, onTocca }: { angolo: Angolo; onTocca: () => void }) {
  const pos = { tl: { top: 0, left: 0 }, tr: { top: 0, right: 0 }, bl: { bottom: 0, left: 0 }, br: { bottom: 0, right: 0 } }[angolo];
  const giro = { tl: "scale(1,1)", tr: "scale(-1,1)", bl: "scale(1,-1)", br: "scale(-1,-1)" }[angolo];
  const origine = angolo[0] === "t" ? (angolo[1] === "l" ? "0% 0%" : "100% 0%") : angolo[1] === "l" ? "0% 100%" : "100% 100%";
  const raggi = [0, 22, 45, 68, 90].map((g) => [Math.cos((g * Math.PI) / 180) * 62, Math.sin((g * Math.PI) / 180) * 62]);
  const fili = [18, 34, 50].map((r) => raggi.map(([x, y], i) => {
    const k = r / 62;
    const px = x * k;
    const py = y * k;
    if (!i) return `M${px.toFixed(1)} ${py.toFixed(1)}`;
    const [qx, qy] = raggi[i - 1];
    return `Q${(((px + qx * k) / 2) * 0.82).toFixed(1)} ${(((py + qy * k) / 2) * 0.82).toFixed(1)} ${px.toFixed(1)} ${py.toFixed(1)}`;
  }).join(""));
  return (
    <motion.button
      type="button"
      aria-label="Togli la ragnatela"
      onClick={(e) => { e.stopPropagation(); onTocca(); }}
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute z-30 size-16"
      style={{ ...pos, transformOrigin: origine }}
      initial={{ opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1, transition: { delay: 2.1, duration: 0.5 } }}
      exit={{ rotate: [0, -14, 12, -8, 34], y: [0, 0, 0, 0, 56], opacity: [1, 1, 1, 1, 0], transition: { duration: 0.65, times: [0, 0.14, 0.28, 0.42, 1], ease: "easeIn" } }}
    >
      <svg viewBox="0 0 62 62" className="size-full" style={{ transform: giro }} aria-hidden="true">
        <g fill="none" stroke="#f3e8cf" strokeOpacity=".75" strokeWidth="1.1" strokeLinecap="round">
          {raggi.map(([x, y], i) => <path key={i} d={`M0 0L${x.toFixed(1)} ${y.toFixed(1)}`} />)}
          {fili.map((d, i) => <path key={i} d={d} />)}
        </g>
      </svg>
    </motion.button>
  );
}
