"use client";

// Lo scatolone «per natale», visto dall'alto. Lo scotch si taglia col dito; poi si apre e dentro ci sono gli
// scomparti, come i cassetti della bacheca: ognuno ha la sua targhetta di stoffa col conto, e le cose
// galleggiano dentro, sparse e un po' storte. Toccando uno scomparto si apre il cassetto con tutto quello che hai.
import { useRef, useState } from "react";
import { COLORI_LUCI, COLORI_PALLINE, type ColoreLuce, type ColoreTinsel, type Pallina } from "@/lib/albero";
import { PallinaCanvas } from "./pallina";
import { TinselSvg } from "./tinsel";

const KRAFT = "#cdb48a";
const KRAFT_CHIARO = "#e0cba3";
const KRAFT_SCURO = "#a98f62";
const FONT = { fontFamily: "var(--font-basteleur), Georgia, serif" } as const;

const NOMI_FORMA: Record<string, string> = { tonda: "Pallina tonda", goccia: "Goccia", stella: "Stella", cuore: "Cuore", campana: "Campana", rombo: "Rombo", fiocco: "Fiocco di neve", ghiacciolo: "Ghiacciolo", pigna: "Pigna" };
export const nomePallina = (p: Pallina) => (p.colore === "olo" ? `${NOMI_FORMA[p.forma]} olografica` : p.colore === "luminosa" ? `${NOMI_FORMA[p.forma]} illuminata` : `${NOMI_FORMA[p.forma]} · ${p.colore}`);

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
// posizioni sparse e un po' storte in uno spazio (in %), sempre uguali per lo stesso seme
export function sparsi(n: number, seme: number, colonne?: number) {
  const rnd = casuale(seme);
  const c = colonne ?? Math.max(1, Math.ceil(Math.sqrt(n * 1.2)));
  const r = Math.ceil(n / c);
  return Array.from({ length: n }, (_, i) => ({
    x: ((i % c) + 0.5 + (rnd() - 0.5) * 0.6) * (100 / c),
    y: (Math.floor(i / c) + 0.5 + (rnd() - 0.5) * 0.6) * (100 / r),
    rot: (rnd() - 0.5) * 50,
    ritardo: rnd() * 3,
    durata: 3 + rnd() * 2,
  }));
}

// un oggetto che galleggia: ombra spostata e leggero dondolo
export function Fluttua({ x, y, rot, ritardo, durata, children, onClick, alzato }: { x: number; y: number; rot: number; ritardo: number; durata: number; children: React.ReactNode; onClick?: () => void; alzato?: boolean }) {
  return (
    <div
      className="absolute"
      style={{ left: `${x}%`, top: `${y}%`, transform: `translate(-50%,-50%) rotate(${rot}deg)`, zIndex: alzato ? 5 : 1 }}
      onClick={onClick}
      role={onClick ? "button" : undefined}
    >
      <div className="absolute bottom-0 left-1/2 h-2 w-9 -translate-x-1/2 rounded-full bg-black/25 blur-[2px]" style={{ transform: alzato ? "translate(8px,10px) scale(.8)" : "translate(5px,4px)" }} />
      <div className="fluttua relative" style={{ animationDelay: `${ritardo}s`, animationDuration: `${durata}s`, transform: alzato ? "translateY(-6px) scale(1.12)" : undefined, transition: "transform 200ms" }}>
        {children}
      </div>
    </div>
  );
}

function Luci({ c }: { c: ColoreLuce }) {
  return (
    <svg viewBox="0 0 64 30" className="h-8 w-16" aria-hidden="true">
      <path d="M2 8q15 22 30 6t30 4" fill="none" stroke="#1c241d" strokeWidth="1.3" />
      {[8, 20, 34, 47, 58].map((x, i) => {
        const y = [16, 19, 16, 11, 17][i];
        return (
          <g key={x}>
            <circle cx={x} cy={y} r="7" fill={COLORI_LUCI[c]} opacity=".3" />
            <ellipse cx={x} cy={y} rx="2.6" ry="3.4" fill={COLORI_LUCI[c]} stroke="#1c241d" strokeOpacity=".5" strokeWidth=".6" />
          </g>
        );
      })}
    </svg>
  );
}

export type Contenuto = { palline: Pallina[]; luci: ColoreLuce[]; tinsel: ColoreTinsel[]; speciali: Pallina[] };
export const CONTENUTO_PROVA: Contenuto = {
  palline: [
    { forma: "tonda", colore: "vermiglio" },
    { forma: "stella", colore: "senape" },
    { forma: "goccia", colore: "turchese" },
    { forma: "cuore", colore: "rosa" },
    { forma: "fiocco", colore: "argento" },
    { forma: "pigna", colore: "corallo" },
    { forma: "campana", colore: "oro" },
    { forma: "rombo", colore: "lilla" },
    { forma: "ghiacciolo", colore: "azzurro" },
    { forma: "tonda", colore: "crema" },
    { forma: "stella", colore: "vermiglio" },
    { forma: "goccia", colore: "senape" },
    { forma: "cuore", colore: "turchese" },
    { forma: "rombo", colore: "corallo" },
  ],
  luci: ["rosso", "oro"],
  tinsel: ["verde", "argento"],
  speciali: [{ forma: "tonda", colore: "olo" }],
};

function Targhetta({ children }: { children: React.ReactNode }) {
  return (
    <span className="etichetta-stoffa absolute -top-3.5 left-3 z-10 bg-feltro px-3 py-1 text-[13px] leading-none text-abete shadow">
      {children}
    </span>
  );
}

function Scomparto({ titolo, onTocca, children, className = "" }: { titolo: string; onTocca?: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button onClick={onTocca} className={`relative block h-[148px] w-full overflow-hidden rounded-xl bg-[#6f5a35] text-left shadow-[inset_0_3px_10px_rgba(0,0,0,.35)] ${className}`} aria-label={`Apri ${titolo}`}>
      <span className="absolute inset-x-0 top-0 h-3 bg-gradient-to-b from-black/25 to-transparent" />
      {children}
    </button>
  );
}

export function Scatolone({ aperto: apertoIniziale = false, contenuto = CONTENUTO_PROVA, onCassetto, className }: { aperto?: boolean; contenuto?: Contenuto; onCassetto?: (k: "palline" | "luci" | "tinsel" | "speciali") => void; className?: string }) {
  const [taglio, setTaglio] = useState(apertoIniziale ? 1 : 0); // 0..1: quanto scotch è tagliato
  const aperto = taglio >= 1;
  const svg = useRef<SVGSVGElement>(null);
  const attivo = useRef(false);

  const aggiorna = (e: React.PointerEvent) => {
    if (!attivo.current || aperto) return;
    const r = svg.current!.getBoundingClientRect();
    const y = ((e.clientY - r.top) / r.height) * 300;
    const p = Math.min(1, Math.max(0, (y - 6) / 288));
    setTaglio((t) => (p > t ? (p > 0.93 ? 1 : p) : t)); // solo in avanti: si taglia, non si ricuce
  };
  const yTaglio = 6 + taglio * 288;
  const sp = sparsi(Math.min(6, contenuto.palline.length), 3, 3);

  return (
    <div className={`select-none ${className ?? ""}`}>
      <style>{`@keyframes fluttua{0%,100%{transform:translate(0,0) rotate(0)}50%{transform:translate(1.5px,-4px) rotate(2.5deg)}}.fluttua{animation:fluttua 3.4s ease-in-out infinite}@media (prefers-reduced-motion:reduce){.fluttua{animation:none}}`}</style>
      {!aperto ? (
        <>
          <svg
            ref={svg}
            viewBox="0 0 300 300"
            className="w-full touch-none"
            role="img"
            aria-label="Scatolone chiuso con lo scotch da tagliare"
            onPointerDown={(e) => {
              attivo.current = true;
              (e.currentTarget as Element).setPointerCapture(e.pointerId);
              aggiorna(e);
            }}
            onPointerMove={aggiorna}
            onPointerUp={() => (attivo.current = false)}
            onPointerCancel={() => (attivo.current = false)}
          >
            <ellipse cx="150" cy="292" rx="130" ry="7" fill="#000" opacity=".22" />
            <rect x="6" y="6" width="288" height="288" rx="10" fill={KRAFT_SCURO} />
            <rect x="6" y="6" width="146" height="288" rx="10" fill={KRAFT} stroke={KRAFT_SCURO} strokeWidth="2" />
            <rect x="148" y="6" width="146" height="288" rx="10" fill={KRAFT_CHIARO} stroke={KRAFT_SCURO} strokeWidth="2" />
            <g transform="translate(-4 0) scale(.82) rotate(-7 70 150)" style={FONT}>
              <text x="22" y="140" fontSize="28" fill="#1c241d" style={FONT}>per</text>
              <text x="22" y="176" fontSize="34" fill="#e5481e" style={FONT}>natale</text>
              <path d="M22 184 q38 -9 90 0" stroke="#e5481e" strokeWidth="2.600" fill="none" strokeLinecap="round" />
              <path d="M104 118l4 9 9 .6 -7 6 2.500 9 -8.500 -5 -8.500 5 2.500 -9 -7 -6 9 -.6z" fill="#e9a81c" />
            </g>
            {/* scotch: la parte già tagliata si apre in due e si arriccia */}
            <rect x="130" y={yTaglio} width="40" height={296 - yTaglio} fill="#f4e7b8" stroke="#c9a24f" strokeWidth="1" opacity=".95" />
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
          <p className="mt-2 text-center text-[14px] text-crema/80">Passa il dito sullo scotch, dall&apos;alto verso il basso.</p>
        </>
      ) : (
        // aperto: il cartone, le falde ripiegate ai lati e gli scomparti con le targhette
        <div className="relative rounded-[14px] bg-[#a98f62] p-2.5 shadow-[0_6px_0_#8a7248]">
          <div className="absolute inset-y-2.5 -left-1.5 w-3 rounded-l-lg bg-[#cdb48a]" />
          <div className="absolute inset-y-2.5 -right-1.5 w-3 rounded-r-lg bg-[#e0cba3]" />
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#7a6339] p-3 pt-5">
            <div className="relative">
              <Targhetta>Palline {contenuto.palline.length}</Targhetta>
              <Scomparto titolo="Palline" onTocca={() => onCassetto?.("palline")}>
                {sp.map((s, i) => (
                  <Fluttua key={i} {...s}>
                    <PallinaCanvas p={contenuto.palline[i]} dimensione={44} />
                  </Fluttua>
                ))}
                {contenuto.palline.length > 6 && <span className="absolute right-2 bottom-2 rounded-full bg-black/35 px-2 py-0.5 text-[12px] text-crema">+{contenuto.palline.length - 6}</span>}
              </Scomparto>
            </div>
            <div className="relative">
              <Targhetta>Luci {contenuto.luci.length}</Targhetta>
              <Scomparto titolo="Luci" onTocca={() => onCassetto?.("luci")}>
                {contenuto.luci.map((c, i) => {
                  const q = sparsi(contenuto.luci.length, 8, 1)[i];
                  return (
                    <Fluttua key={i} {...q} rot={i ? 14 : -10} x={50} y={30 + i * 38}>
                      <Luci c={c} />
                    </Fluttua>
                  );
                })}
              </Scomparto>
            </div>
            <div className="relative">
              <Targhetta>Tinsel {contenuto.tinsel.length}</Targhetta>
              <Scomparto titolo="Tinsel" onTocca={() => onCassetto?.("tinsel")}>
                {contenuto.tinsel.map((c, i) => (
                  <Fluttua key={i} x={i ? 62 : 38} y={i ? 62 : 38} rot={i ? 12 : -16} ritardo={i} durata={4 + i}>
                    <TinselSvg colore={c} anello className="h-14 w-[70px]" seme={5 + i} />
                  </Fluttua>
                ))}
              </Scomparto>
            </div>
            <div className="relative">
              <Targhetta>Speciali {contenuto.speciali.length}</Targhetta>
              <Scomparto titolo="Speciali" onTocca={() => onCassetto?.("speciali")}>
                {contenuto.speciali.map((p, i) => (
                  <Fluttua key={i} x={50} y={50} rot={6} ritardo={0.4} durata={3.6}>
                    <PallinaCanvas p={p} dimensione={52} />
                  </Fluttua>
                ))}
              </Scomparto>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Il cassetto delle palline aperto: tutte quelle che hai, sparse; tocchi per sceglierne una (il nome compare in una
// pillola in basso) e poi la trascini sull'albero. Ogni pallina si appende una volta sola: una volta sull'albero sparisce da qui.
export function CassettoPalline({ palline, className }: { palline: Pallina[]; className?: string }) {
  const [scelta, setScelta] = useState<number | null>(null);
  const sp = sparsi(palline.length, 21, 4);
  const righe = Math.ceil(palline.length / 4);
  return (
    <div className={`select-none ${className ?? ""}`}>
      <div className="relative rounded-[14px] bg-[#a98f62] p-2.5 shadow-[0_6px_0_#8a7248]">
        <div className="relative overflow-hidden rounded-xl bg-[#6f5a35] shadow-[inset_0_3px_10px_rgba(0,0,0,.35)]" style={{ height: righe * 84 + 30 }}>
          {sp.map((s, i) => (
            <Fluttua key={i} {...s} y={((s.y / 100) * righe * 84 + 15) / (righe * 84 + 30) * 100} alzato={scelta === i} onClick={() => setScelta(scelta === i ? null : i)}>
              <PallinaCanvas p={palline[i]} dimensione={56} />
            </Fluttua>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-x-0 -bottom-4 flex justify-center">
          <span className={`rounded-full bg-feltro px-4 py-2 text-[15px] font-medium text-abete shadow-md transition-all duration-200 ${scelta === null ? "translate-y-2 opacity-0" : "opacity-100"}`}>{scelta !== null ? nomePallina(palline[scelta]) : "…"}</span>
        </div>
      </div>
    </div>
  );
}

export const COLORE_NOMI = Object.keys(COLORI_PALLINE);
