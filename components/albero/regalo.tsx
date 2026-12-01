"use client";

// «Fai un regalo»: si sceglie a chi, la carta, il fiocco e l'etichetta di stoffa (toppa), si può pasticciare sulla carta,
// poi l'impacchettamento (animazione) e «Metti sotto l'albero». Dalla sala prove non si salva niente.
// Anche «Apri il regalo» (per chi lo riceve: solo lui può aprirlo).
import { motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ToppaAvatar, lookIniziale } from "@/components/avatar";
import { Tasto, TastoTondo, Icone } from "@/components/ui";
import { CARTE, ETICHETTE, FIOCCHI, type MotivoCarta, type Regalo } from "@/lib/albero";
import { PallinaCanvas } from "./pallina";
import { nomeVoce, type Voce } from "./scatolone";

const FONT = { fontFamily: "var(--font-basteleur), Georgia, serif" } as const;
const MOTIVI: { id: MotivoCarta; nome: string }[] = [
  { id: "tinta", nome: "Tinta unita" },
  { id: "pois", nome: "Pois" },
  { id: "righe", nome: "Righe" },
  { id: "stelle", nome: "Stelline" },
];
const INCHIOSTRI = ["#f3e8cf", "#e5481e", "#e4b43a", "#2f6b3d", "#1c241d"];

// ---------------------------------------------------------------- il regalo disegnato
// `anima` cambia a ogni impacchettamento (0 = fermo, già finito); `aperto` = scartato (per chi lo riceve)
export function RegaloSvg({ r, anima = 0, aperto = false, voce }: { r: Pick<Regalo, "carta" | "motivo" | "fiocco" | "etichetta" | "per">; anima?: number; aperto?: boolean; voce?: Voce | null }) {
  const carta = CARTE[r.carta];
  const nastro = FIOCCHI[r.fiocco];
  const eti = ETICHETTE[r.etichetta];
  const scuro = r.etichetta === "abete" || r.etichetta === "vermiglio";
  const k = anima; // rigioca le animazioni quando cambia
  const d = (t: number) => (k ? t : 0); // ritardo: solo se sta impacchettando
  const dur = (t: number) => (k ? t : 0);
  const fermo = !k;
  return (
    <svg viewBox="0 0 240 230" className="w-full" role="img" aria-label="Il regalo">
      <defs>
        <pattern id="rg-pois" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="3.4" fill="#fff" opacity=".6" /><circle cx="20" cy="20" r="3.4" fill="#fff" opacity=".6" /></pattern>
        <pattern id="rg-righe" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width="5" height="14" fill="#fff" opacity=".5" /></pattern>
        <pattern id="rg-stelle" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M9 3C9.5 7 11 8.500 15 9C11 9.500 9.500 11 9 15C8.500 11 7 9.500 3 9C7 8.500 8.500 7 9 3Z" fill="#fff" opacity=".7" /><path d="M26 20C26.400 23 27.500 24.100 30.500 24.500C27.500 24.900 26.400 26 26 29C25.600 26 24.500 24.900 21.500 24.500C24.500 24.100 25.600 23 26 20Z" fill="#fff" opacity=".7" /></pattern>
      </defs>
      <ellipse cx="120" cy="214" rx="96" ry="9" fill="#000" opacity=".25" />
      {/* la scatola di cartone sotto la carta */}
      <rect x="40" y="100" width="160" height="100" fill="#cdb48a" stroke="#a98f62" strokeWidth="1.5" />
      <path d="M40 100L200 100L176 66L64 66Z" fill="#e0cba3" stroke="#a98f62" strokeWidth="1.5" strokeLinejoin="round" />
      {/* la cosa che regali, che cade nella scatola (solo durante l'impacchettamento) */}
      {k > 0 && voce && (
        <motion.foreignObject key={`o${k}`} x="90" y="20" width="60" height="60" initial={{ y: 0, scale: 1, opacity: 1 }} animate={{ y: 60, scale: 0.3, opacity: [1, 1, 0] }} transition={{ duration: 0.7, delay: 0.2, ease: "easeIn" }} style={{ overflow: "visible" }}>
          <div className="flex size-[60px] items-center justify-center">{voce.tipo === "pallina" ? <PallinaCanvas p={voce.pallina!} dimensione={56} /> : null}</div>
        </motion.foreignObject>
      )}
      {/* la carta: avvolge dal basso in su */}
      <motion.g key={`c${k}`} initial={{ clipPath: fermo ? "inset(0% 0 0 0)" : "inset(100% 0 0 0)" }} animate={{ clipPath: "inset(0% 0 0 0)" }} transition={{ duration: dur(0.7), delay: d(0.95), ease: "easeOut" }} style={{ clipPath: undefined }}>
        <rect x="40" y="100" width="160" height="100" fill={carta} stroke="rgba(0,0,0,.2)" strokeWidth="1.2" />
        {r.motivo !== "tinta" && <rect x="40" y="100" width="160" height="100" fill={`url(#rg-${r.motivo})`} />}
        <path d="M40 100L200 100L176 66L64 66Z" fill={carta} stroke="rgba(0,0,0,.2)" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M40 100L200 100L176 66L64 66Z" fill="#fff" opacity=".25" />
      </motion.g>
      {/* il nastro: prima in verticale, poi in orizzontale */}
      <motion.g key={`n${k}`} animate={aperto ? { y: -16, opacity: 0 } : { y: 0, opacity: 1 }} transition={{ duration: 0.5 }}>
        <motion.path d="M120 100V202" stroke={nastro} strokeWidth="20" initial={{ pathLength: fermo ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: dur(0.45), delay: d(1.7) }} />
        <motion.path d="M40 150H200" stroke={nastro} strokeWidth="18" initial={{ pathLength: fermo ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: dur(0.45), delay: d(2.0) }} />
        <motion.path d="M110 100L130 100L124 66L116 66Z" fill={nastro} initial={{ opacity: fermo ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ delay: d(1.9), duration: dur(0.2) }} />
        {/* il fiocco */}
        <motion.g initial={{ scale: fermo ? 1 : 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 380, damping: 14, delay: d(2.3) }} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
          <ellipse cx="96" cy="62" rx="26" ry="13" transform="rotate(-22 96 62)" fill={nastro} stroke="rgba(0,0,0,.25)" strokeWidth="1.2" />
          <ellipse cx="144" cy="62" rx="26" ry="13" transform="rotate(22 144 62)" fill={nastro} stroke="rgba(0,0,0,.25)" strokeWidth="1.2" />
          <path d="M116 70L100 92L112 88Z M124 70L140 92L128 88Z" fill={nastro} stroke="rgba(0,0,0,.25)" strokeWidth="1" />
          <circle cx="120" cy="64" r="9" fill={nastro} stroke="rgba(0,0,0,.3)" strokeWidth="1.2" />
        </motion.g>
      </motion.g>
      {/* l'etichetta di stoffa appesa al nastro */}
      <motion.g key={`e${k}`} initial={{ y: fermo ? 0 : -40, rotate: fermo ? 0 : -25, opacity: fermo ? 1 : 0 }} animate={{ y: 0, rotate: [fermo ? 0 : -25, 10, -5, 0], opacity: 1 }} transition={{ duration: dur(0.8), delay: d(2.6) }} style={{ transformBox: "fill-box", transformOrigin: "50% 0" }}>
        <path d="M176 152Q184 160 188 170" stroke="#1c241d" strokeOpacity=".5" strokeWidth="1.2" fill="none" />
        <g transform="translate(160 168) rotate(7)">
          <rect x="0" y="0" width="64" height="38" rx="5" fill={eti} stroke="rgba(0,0,0,.2)" />
          <rect x="4" y="4" width="56" height="30" rx="3" fill="none" stroke={scuro ? "#f3e8cf" : "#2c4a32"} strokeOpacity=".6" strokeWidth="1.3" strokeDasharray="4 3" />
          <text x="32" y="15" textAnchor="middle" fontSize="8" fill={scuro ? "#f3e8cf" : "#2c4a32"} style={{ fontFamily: "var(--font-bricolage), sans-serif" }}>per</text>
          <text x="32" y="27" textAnchor="middle" fontSize="12" fill={scuro ? "#f3e8cf" : "#2c4a32"} style={FONT}>{r.per.slice(0, 9)}</text>
        </g>
      </motion.g>
      {/* scartato: dentro compare la cosa */}
      {aperto && voce && (
        <motion.foreignObject x="80" y="40" width="80" height="80" initial={{ scale: 0, y: 40, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.3 }} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
          <div className="flex size-[80px] items-center justify-center">{voce.tipo === "pallina" ? <PallinaCanvas p={voce.pallina!} dimensione={76} /> : null}</div>
        </motion.foreignObject>
      )}
    </svg>
  );
}

const Muto = ({ children }: { children: ReactNode }) => <p className="mt-5 mb-2 font-titolo text-lg text-crema">{children}</p>;
function Campioni<T extends string>({ valori, scelto, onScegli, nome }: { valori: Record<T, string>; scelto: T; onScegli: (v: T) => void; nome: string }) {
  return (
    <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label={nome}>
      {(Object.keys(valori) as T[]).map((k) => (
        <button key={k} role="radio" aria-checked={scelto === k} aria-label={k} onClick={() => onScegli(k)} className={`size-11 rounded-full border-2 ${scelto === k ? "border-senape ring-2 ring-senape/60" : "border-crema/40"}`} style={{ background: valori[k] }} />
      ))}
    </div>
  );
}

export const PERSONE_PROVA = ["Anna", "Bruno", "Carla", "Dario", "Elisa", "Fabio", "Gaia"];

export function PreparaRegalo({ voce, persone = PERSONE_PROVA, io = "Marzia", onChiudi, onMetti }: { voce: Voce; persone?: string[]; io?: string; onChiudi: () => void; onMetti: (r: Regalo) => void }) {
  const [per, setPer] = useState<string | null>(null);
  const [carta, setCarta] = useState<Regalo["carta"]>("vermiglio");
  const [motivo, setMotivo] = useState<MotivoCarta>("stelle");
  const [fiocco, setFiocco] = useState<Regalo["fiocco"]>("oro");
  const [etichetta, setEtichetta] = useState<Regalo["etichetta"]>("crema");
  const [firmo, setFirmo] = useState(false);
  const [disegna, setDisegna] = useState(false);
  const [inchiostro, setInchiostro] = useState(INCHIOSTRI[1]);
  const [anima, setAnima] = useState(0);
  const [fase, setFase] = useState<"modifica" | "imp" | "pronto">("modifica");
  const tela = useRef<HTMLCanvasElement>(null);
  const penna = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const c = tela.current;
    if (!c) return;
    c.width = 480;
    c.height = 200;
  }, []);
  const punto = (e: React.PointerEvent) => {
    const c = tela.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  };
  const giu = (e: React.PointerEvent) => {
    if (!disegna) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    penna.current = punto(e);
  };
  const muovi = (e: React.PointerEvent) => {
    if (!disegna || !penna.current) return;
    const c = tela.current!.getContext("2d")!;
    const p = punto(e);
    c.strokeStyle = inchiostro;
    c.lineWidth = 7;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(penna.current.x, penna.current.y);
    c.lineTo(p.x, p.y);
    c.stroke();
    penna.current = p;
  };

  const impacchetta = () => {
    setFase("imp");
    setAnima((a) => a + 1);
    setTimeout(() => setFase("pronto"), 3600);
  };

  const r = { per: per ?? "…", carta, motivo, fiocco, etichetta };
  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-abete text-crema" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-5 pb-6">
        <header className="flex items-center gap-3 pt-6">
          <TastoTondo etichetta="Chiudi" onClick={onChiudi} icona={Icone.indietro} />
          <div>
            <h1 className="font-titolo text-[28px] leading-none">Fai un regalo</h1>
            <p className="mt-1 text-[14px] text-crema/75">Regali: {nomeVoce(voce)}</p>
          </div>
        </header>

        <Muto>A chi?</Muto>
        <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
          {persone.map((n) => (
            <button key={n} onClick={() => setPer(n)} className={`flex w-16 flex-none flex-col items-center gap-1 rounded-2xl p-1.5 ${per === n ? "bg-senape/90 text-inchiostro" : "text-crema"}`} aria-pressed={per === n}>
              <ToppaAvatar look={lookIniziale(n)} dimensione={48} nome={n} />
              <span className="text-[13px]">{n}</span>
            </button>
          ))}
        </div>

        {/* il regalo, con lo scarabocchio sopra la carta */}
        <div className="mx-auto mt-3 w-[300px] max-w-full rounded-[24px] bg-abete-scuro/60 p-3">
          <div className="relative">
            <RegaloSvg r={r} anima={anima} voce={voce} />
            <canvas ref={tela} onPointerDown={giu} onPointerMove={muovi} onPointerUp={() => (penna.current = null)} onPointerCancel={() => (penna.current = null)} className="absolute" style={{ left: "16.667%", top: "43.478%", width: "66.667%", height: "43.478%", touchAction: disegna ? "none" : "auto", pointerEvents: disegna && fase !== "imp" ? "auto" : "none", cursor: disegna ? "crosshair" : "default" }} />
          </div>
        </div>

        {fase !== "imp" ? (
          <>
            <Muto>La carta</Muto>
            <Campioni valori={CARTE} scelto={carta} onScegli={setCarta} nome="Colore della carta" />
            <div className="mt-3 flex flex-wrap gap-2">
              {MOTIVI.map((m) => (
                <button key={m.id} onClick={() => setMotivo(m.id)} aria-pressed={motivo === m.id} className={`min-h-11 rounded-full px-4 text-[15px] ${motivo === m.id ? "bg-vermiglio text-crema" : "bg-crema/15 text-crema"}`}>{m.nome}</button>
              ))}
            </div>
            <Muto>Il fiocco</Muto>
            <Campioni valori={FIOCCHI} scelto={fiocco} onScegli={setFiocco} nome="Colore del fiocco" />
            <Muto>L&apos;etichetta di stoffa</Muto>
            <Campioni valori={ETICHETTE} scelto={etichetta} onScegli={setEtichetta} nome="Colore dell'etichetta" />
            <label className="mt-3 flex min-h-11 items-center gap-3 text-[15px]">
              <input type="checkbox" checked={firmo} onChange={(e) => setFirmo(e.target.checked)} className="size-6 accent-vermiglio" />
              <span>Firma con il mio nome <span className="block text-[13px] text-crema/70">{firmo ? `Sull'etichetta: «da ${io}»` : "Senza: il regalo è anonimo, non si saprà da chi arriva"}</span></span>
            </label>
            <Muto>Pasticcia sulla carta</Muto>
            <div className="flex flex-wrap items-center gap-2.5">
              <button onClick={() => setDisegna(!disegna)} aria-pressed={disegna} className={`min-h-11 rounded-full px-4 text-[15px] ${disegna ? "bg-vermiglio text-crema" : "bg-crema/15 text-crema"}`}>{disegna ? "Sto disegnando…" : "Disegna col dito"}</button>
              {INCHIOSTRI.map((c) => (
                <button key={c} onClick={() => { setInchiostro(c); setDisegna(true); }} aria-label={`Pennarello ${c}`} className={`size-9 rounded-full border-2 ${inchiostro === c && disegna ? "border-senape" : "border-crema/40"}`} style={{ background: c }} />
              ))}
              <button onClick={() => tela.current?.getContext("2d")?.clearRect(0, 0, 480, 200)} className="min-h-11 rounded-full bg-crema/15 px-4 text-[15px]">Cancella</button>
            </div>
          </>
        ) : (
          <p className="mt-6 text-center text-crema/80">Sto impacchettando…</p>
        )}

        <div className="mt-8 flex flex-col gap-3">
          {fase === "pronto" ? (
            <>
              <Tasto onClick={() => onMetti({ id: `r${Date.now()}`, per: per ?? "?", mio: true, carta, motivo, fiocco, etichetta, firma: firmo ? io : undefined, disegno: tela.current?.toDataURL() })}>Metti sotto l&apos;albero</Tasto>
              <Tasto tipo="secondario" onClick={() => setFase("modifica")}>Cambia qualcosa</Tasto>
            </>
          ) : (
            <Tasto onClick={impacchetta} disabled={!per || fase === "imp"}>{per ? "Impacchetta" : "Scegli a chi lo regali"}</Tasto>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- per chi lo riceve
export function ApriRegalo({ r, voce, da, onChiudi, onPrendi }: { r: Regalo; voce: Voce; da?: string; onChiudi: () => void; onPrendi: () => void }) {
  const [aperto, setAperto] = useState(false);
  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-abete/95 px-6 text-crema" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="w-full max-w-sm">
        <p className="text-center font-titolo text-[26px] leading-tight">{aperto ? "È per te!" : "Un regalo per te"}</p>
        <p className="mt-1 text-center text-[15px] text-crema/80">{da ? `Da ${da}` : "Non si sa da chi arriva…"}</p>
        <div className="mt-4 rounded-[24px] bg-abete-scuro/60 p-3"><RegaloSvg r={r} aperto={aperto} voce={voce} /></div>
        {aperto && <p className="mt-3 text-center text-[17px]">{nomeVoce(voce)}</p>}
        <div className="mt-6 flex flex-col gap-3">
          {aperto ? <Tasto onClick={onPrendi}>Mettilo nello scatolone</Tasto> : <Tasto onClick={() => setAperto(true)}>Apri il regalo</Tasto>}
          <Tasto tipo="secondario" onClick={onChiudi}>{aperto ? "Chiudi" : "Dopo"}</Tasto>
        </div>
      </div>
    </div>
  );
}
