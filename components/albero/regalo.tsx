"use client";

// «Fai un regalo»: si sceglie a chi, la carta (colore e texture dei cassetti della bacheca), il fiocco, la toppa col nome,
// si può ricamare a punto croce sulla carta, poi l'impacchettamento (parte dalla scatola aperta) e «Metti sotto l'albero».
// Come nel guardaroba, mentre si personalizza restano fissi in alto il regalo, la persona e la cosa che regali, e il
// tasto «Impacchetta» galleggia in basso finché non si arriva in fondo. E «Apri il regalo» per chi lo riceve.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ToppaAvatar, lookIniziale } from "@/components/avatar";
import { PopUp } from "@/components/pop-up";
import { ToppaParola } from "@/components/toppe";
import { Feltro, Icone, Tasto, TitoloRiquadro } from "@/components/ui";
import { CARTE, COLONNE_PUNTI, FIOCCHI, MOTIVI_CARTA, RIGHE_PUNTI, STOFFE_REGALO, type MotivoCarta, type Regalo } from "@/lib/albero";
import { impagina, righeDa, STOFFE } from "@/lib/parole";
import { FILI, NOMI_FILI } from "@/lib/ricamo";
import { FiguraVoce, nomeVoce, type Voce } from "./scatolone";

// Quanto è grande la cosa dentro il pacco (in unità del disegno, che è largo 240): molto più grande di prima, e diversa per
// ognuna perché hanno forme diverse. Esce dalla bocca della scatola (il bordo davanti ne nasconde la parte bassa).
export const DIM_DENTRO = { pallina: 150, luce: 116, tinsel: 100 } as const;
const POSTO_DENTRO = {
  pallina: { y: -22, w: 150, h: 150 },
  luce: { y: 22, w: 160, h: 84 },
  tinsel: { y: 6, w: 160, h: 100 },
} as const;

export const PERSONE_PROVA = ["Anna", "Bruno", "Carla", "Dario", "Elisa", "Fabio", "Gaia"];
const NASCONDI_SCROLL = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

// ---------------------------------------------------------------- il regalo disegnato
// Una scatola vista di 3/4: faccia davanti e coperchio, della stessa carta (stessa tinta e texture, uniformi). Stati:
//  · fermo: finito, così com'è sotto l'albero;
//  · anima (conta le volte): si impacchetta partendo dalla scatola APERTA con la cosa dentro: il coperchio si chiude,
//    la carta avvolge il davanti dal basso in su (come una barra di caricamento) e SOLO quando arriva al bordo avvolge
//    il coperchio; poi il nastro, il fiocco e la toppa;
//  · scarta: si scioglie il fiocco, il nastro scivola via, la toppa cade, il coperchio si apre e la scatola scende,
//    e resta solo la cosa.
export function RegaloSvg({ r, anima = 0, scarta = false, voce }: { r: Pick<Regalo, "carta" | "motivo" | "fiocco" | "etichetta" | "per" | "punti">; anima?: number; scarta?: boolean; voce?: Voce | null }) {
  const carta = CARTE[r.carta];
  const nastro = FIOCCHI[r.fiocco];
  const k = anima;
  const d = (t: number) => (k ? t : 0);
  const L = impagina(righeDa(r.per || "…"));
  const altT = 34;
  const largT = Math.min(132, (altT * L.w) / L.h);
  const celle = (r.punti ?? "").split("");
  const cw = 160 / COLONNE_PUNTI;
  const ch = 100 / RIGHE_PUNTI;
  const crociate = celle.flatMap((c, i) => (c === "." || c === "" ? [] : [{ x: 40 + (i % COLONNE_PUNTI) * cw + cw / 2, y: 100 + Math.floor(i / COLONNE_PUNTI) * ch + ch / 2, c: Number(c) }]));
  const molla = { type: "spring" as const, stiffness: 240, damping: 15 };
  const TOP = "M40 100L200 100L176 66L64 66Z";
  return (
    <svg viewBox="0 4 240 204" className="w-full overflow-hidden" role="img" aria-label="Il regalo">
      <defs>
        <pattern id="rg-pois" width="26" height="24" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="3.4" fill="#f3e8cf" /><circle cx="20" cy="19" r="3.4" fill="#f3e8cf" /></pattern>
        <pattern id="rg-zucchero" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><rect width="7" height="18" fill="#fff" opacity=".7" /></pattern>
        <pattern id="rg-vichy" width="36" height="36" patternUnits="userSpaceOnUse"><rect x="6" width="8" height="36" fill="#2c4a32" opacity=".4" /><rect y="6" width="36" height="8" fill="#2c4a32" opacity=".4" /></pattern>
        <pattern id="rg-tartan" width="92" height="92" patternUnits="userSpaceOnUse"><g fill="#2c4a32" opacity=".5"><rect x="12" width="10" height="92" /><rect x="52" width="10" height="92" /><rect y="12" width="92" height="10" /><rect y="52" width="92" height="10" /></g><g stroke="#e9a81c" strokeWidth="1.4"><path d="M32 0v92M72 0v92M0 32h92M0 72h92" /></g></pattern>
        <pattern id="rg-maglia" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M3 3l4 6 4-6" fill="none" stroke="#f3e8cf" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></pattern>
        <pattern id="rg-velluto" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="3" height="8" fill="#000" opacity=".22" /></pattern>
        <clipPath id="rg-dentro"><rect x="0" y="0" width="240" height="100" /></clipPath>
      </defs>
      <motion.g animate={scarta ? { y: [0, 0, 0, 0, 280] } : { y: 0 }} transition={{ duration: 3, times: [0, 0.45, 0.6, 0.62, 0.9], ease: "easeInOut" }}>
        {/* l'interno della scatola e la cosa dentro (si vede finché il coperchio è aperto) */}
        <path d={TOP} fill="#4b3a20" />
        {/* la scatola di cartone sotto la carta */}
        <rect x="40" y="100" width="160" height="100" fill="#cdb48a" stroke="#a98f62" strokeWidth="1.5" />
        {/* la carta davanti: avvolge dal basso in su (una barra di caricamento verticale) */}
        <motion.g key={`c${k}`} initial={{ clipPath: k ? "inset(100% 0 0 0)" : "inset(0% 0 0 0)" }} animate={{ clipPath: "inset(0% 0 0 0)" }} transition={{ duration: d(0.7), delay: d(1.5), ease: "linear" }}>
          <rect x="40" y="100" width="160" height="100" fill={carta} />
          {r.motivo !== "tinta" && <rect x="40" y="100" width="160" height="100" fill={`url(#rg-${r.motivo})`} />}
          <rect x="40" y="100" width="160" height="100" fill="none" stroke="rgba(0,0,0,.22)" strokeWidth="1.2" />
          <rect x="45" y="105" width="150" height="90" fill="none" stroke="#f3e8cf" strokeOpacity=".7" strokeWidth="1.4" strokeDasharray="5 4" />
          {crociate.map((p, i) => (
            <path key={i} d={`M${p.x - 1.5} ${p.y - 1.5}L${p.x + 1.5} ${p.y + 1.5}M${p.x + 1.5} ${p.y - 1.5}L${p.x - 1.5} ${p.y + 1.5}`} stroke={FILI[p.c]} strokeWidth="1.2" strokeLinecap="round" />
          ))}
        </motion.g>
        {/* il coperchio: da aperto (si vede l'interno) si chiude; la carta lo avvolge solo quando il davanti è arrivato al bordo */}
        <motion.g
          key={`l${k}${scarta}`}
          initial={{ scaleY: k ? -0.85 : 1 }}
          animate={scarta ? { scaleY: [1, 1, -0.85, -0.85, -0.85] } : { scaleY: 1 }}
          transition={scarta ? { duration: 3, times: [0, 0.2, 0.42, 0.6, 1], ease: "easeInOut" } : { ...molla, delay: d(0.7) }}
          style={{ originX: 0.5, originY: 0 }}
        >
          <path d={TOP} fill="#e0cba3" stroke="#a98f62" strokeWidth="1.2" strokeLinejoin="round" />
          <motion.g initial={{ clipPath: k ? "inset(100% 0 0 0)" : "inset(0% 0 0 0)" }} animate={{ clipPath: "inset(0% 0 0 0)" }} transition={{ duration: d(0.4), delay: d(2.2), ease: "linear" }}>
            <path d={TOP} fill={carta} stroke="rgba(0,0,0,.22)" strokeWidth="1.2" strokeLinejoin="round" />
            {r.motivo !== "tinta" && <path d={TOP} fill={`url(#rg-${r.motivo})`} />}
            <path d="M46 96L194 96L174 71L66 71Z" fill="none" stroke="#f3e8cf" strokeOpacity=".7" strokeWidth="1.3" strokeDasharray="5 4" />
          </motion.g>
        </motion.g>
        {/* la cosa dentro: sta davanti al coperchio aperto e affonda nella scatola poco prima che il coperchio si chiuda */}
        {voce && k > 0 && (
          <motion.g key={`o${k}`} clipPath="url(#rg-dentro)" initial={{ y: 0, opacity: 1 }} animate={{ y: [0, 0, 80], opacity: [1, 1, 0] }} transition={{ duration: 0.9, times: [0, 0.25, 1], delay: 0.2, ease: "easeIn" }}>
            <foreignObject x={120 - POSTO_DENTRO[voce.tipo].w / 2} y={POSTO_DENTRO[voce.tipo].y} width={POSTO_DENTRO[voce.tipo].w} height={POSTO_DENTRO[voce.tipo].h}>
              <div className="flex size-full items-center justify-center">
                <FiguraVoce v={voce} dim={DIM_DENTRO[voce.tipo]} />
              </div>
            </foreignObject>
          </motion.g>
        )}
        {/* il nastro: dentro i contorni del pacco; prima in verticale poi in orizzontale; scartando scivola via */}
        <motion.g key={`n${k}${scarta}`} animate={scarta ? { opacity: [1, 1, 0] } : { opacity: 1 }} transition={{ duration: 3, times: [0, 0.3, 0.34] }}>
          <motion.path d="M120 100V200" stroke={nastro} strokeWidth="20" initial={{ pathLength: k ? 0 : 1 }} animate={{ pathLength: scarta ? [1, 1, 0] : 1 }} transition={scarta ? { duration: 3, times: [0, 0.12, 0.3], ease: "easeIn" } : { duration: d(0.4), delay: d(2.7) }} />
          <motion.path d="M110 100L130 100L124 66L116 66Z" fill={nastro} initial={{ opacity: k ? 0 : 1 }} animate={{ opacity: 1 }} transition={{ delay: d(2.7), duration: 0 }} />
        </motion.g>
        <motion.g key={`h${k}${scarta}`} animate={scarta ? { opacity: [1, 1, 0] } : { opacity: 1 }} transition={{ duration: 3, times: [0, 0.3, 0.34] }}>
          <motion.path d="M40 150H200" stroke={nastro} strokeWidth="18" initial={{ pathLength: k ? 0 : 1 }} animate={{ pathLength: scarta ? [1, 1, 0] : 1 }} transition={scarta ? { duration: 3, times: [0, 0.12, 0.3], ease: "easeIn" } : { duration: d(0.4), delay: d(3.05) }} />
        </motion.g>
        {/* il fiocco, semplice: due occhielli e il nodo. Nasce con una molla; scartando si scioglie */}
        <motion.g key={`f${k}${scarta}`} initial={{ scale: k ? 0 : 1 }} animate={scarta ? { scale: [1, 1.2, 0.05], rotate: [0, 0, 70], y: [0, -6, -40] } : { scale: 1 }} transition={scarta ? { duration: 3, times: [0, 0.07, 0.17], ease: "easeInOut" } : { ...molla, delay: d(3.45) }} style={{ originX: 0.5, originY: 0.5 }}>
          <ellipse cx="100" cy="62" rx="20" ry="11" transform="rotate(-18 100 62)" fill={nastro} stroke="rgba(0,0,0,.25)" strokeWidth="1.2" />
          <ellipse cx="140" cy="62" rx="20" ry="11" transform="rotate(18 140 62)" fill={nastro} stroke="rgba(0,0,0,.25)" strokeWidth="1.2" />
          <circle cx="120" cy="64" r="8" fill={nastro} stroke="rgba(0,0,0,.3)" strokeWidth="1.2" />
        </motion.g>
        {/* la toppa col nome (come le toppe-parola della bacheca): arriva dall'alto; scartando si stacca e cade */}
        <motion.g key={`e${k}${scarta}`} initial={{ y: k ? -260 : 0, rotate: k ? -22 : 0 }} animate={scarta ? { y: [0, 0, 130], rotate: [0, 0, 35] } : { y: 0, rotate: k ? [-22, 9, -4, 0] : 0 }} transition={scarta ? { duration: 3, times: [0, 0.2, 0.36], ease: "easeIn" } : { duration: d(0.8), delay: d(3.85) }} style={{ originX: 0.5, originY: 0 }}>
          <svg x={120 - largT / 2} y={164} width={largT} height={altT} viewBox={`0 0 ${L.w} ${L.h}`} overflow="visible">
            <ToppaParola righe={righeDa(r.per || "…")} stoffa={r.etichetta} />
          </svg>
        </motion.g>
      </motion.g>
    </svg>
  );
}

// ---------------------------------------------------------------- componenti dell'editor
// Stesse regole del guardaroba: riquadri di feltro con margine 24, titolo da 24, scelte da 48 a distanza 12, riquadri a 16 l'uno dall'altro.
const Campione = ({ scelto, onClick, nome, children }: { scelto: boolean; onClick: () => void; nome: string; children: ReactNode }) => (
  <button type="button" role="radio" aria-checked={scelto} aria-label={nome} title={nome} onClick={onClick} className={`cliccabile size-12 overflow-hidden rounded-full ${scelto ? "outline-3 outline-offset-2 outline-vermiglio" : ""}`} style={{ ["--spessore" as string]: "rgb(0 0 0 / 0.3)" }}>{children}</button>
);
const Tondo = ({ onClick, etichetta, attivo = false, children }: { onClick: () => void; etichetta: string; attivo?: boolean; children: ReactNode }) => (
  <button onClick={onClick} aria-label={etichetta} title={etichetta} aria-pressed={attivo} className={`tasto-tondo cucitura cliccabile ${attivo ? "stoffa-vermiglio" : "stoffa-chiara"}`}>{children}</button>
);
const Riquadro = ({ titolo, children, className = "" }: { titolo: string; children: ReactNode; className?: string }) => (
  <Feltro className={className}>
    <TitoloRiquadro>{titolo}</TitoloRiquadro>
    {children}
  </Feltro>
);

// L'anonimo, illustrato: Babbo Natale in incognito (cappello, occhiali scuri, barba finta), su una toppa blu notte.
function Incognito({ dim = 72 }: { dim?: number }) {
  return (
    <svg viewBox="0 0 72 72" width={dim} height={dim} aria-hidden="true">
      <circle cx="36" cy="36" r="34" fill="#243049" />
      <circle cx="36" cy="36" r="30.5" fill="none" stroke="#f3e8cf" strokeOpacity=".55" strokeWidth="1.6" strokeDasharray="4 3.5" />
      <path d="M20 54q16 10 32 0l-3-14H23z" fill="#f3e8cf" />
      <circle cx="36" cy="38" r="14" fill="#e8bd96" />
      <path d="M22.5 34Q36 2 52 30L50 36H23z" fill="#e5481e" />
      <rect x="21" y="31" width="30" height="7.5" rx="3.7" fill="#f3e8cf" />
      <circle cx="53" cy="24" r="4.4" fill="#f3e8cf" />
      <rect x="25" y="39.5" width="9.4" height="6.2" rx="3" fill="#1c241d" />
      <rect x="37.6" y="39.5" width="9.4" height="6.2" rx="3" fill="#1c241d" />
      <path d="M34.4 42h3.2" stroke="#1c241d" strokeWidth="1.6" />
      <path d="M27 41.2l3 0M39.6 41.2l3 0" stroke="#fff" strokeOpacity=".6" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M26 50q10-5 20 0q-3 6-10 6t-10-6z" fill="#fffdf6" stroke="#cdb48a" strokeWidth=".8" />
    </svg>
  );
}

// una tessera illustrata della scelta «anonimo / con la mia firma»
function TesseraFirma({ scelta, onClick, titolo, nota, children }: { scelta: boolean; onClick: () => void; titolo: string; nota: string; children: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={scelta} onClick={onClick} className={`cliccabile stoffa-chiara flex flex-col items-center gap-2 rounded-[20px] px-2 pt-4 pb-3 text-inchiostro ${scelta ? "outline-3 outline-offset-2 outline-vermiglio" : ""}`}>
      <span className="flex h-[72px] items-center justify-center">{children}</span>
      <span className="font-titolo text-[18px] leading-tight text-abete">{titolo}</span>
      <span className="text-[14px] leading-snug text-inchiostro/75">{nota}</span>
    </button>
  );
}

// Il regalo grande e fisso in alto: parte grande e si rimpicciolisce mentre scorri le scelte (la variabile --p va da 0 a 1)
const GRANDE = 285;
const PICCOLO = 200;
const RICAMO = 260;

export function PreparaRegalo({ voce: voceIniziale, regalabili = [], persone = PERSONE_PROVA, io = "Marzia", onChiudi, onMetti }: { voce: Voce; regalabili?: Voce[]; persone?: string[]; io?: string; onChiudi: () => void; onMetti: (r: Regalo, voce: Voce) => void }) {
  const [voce, setVoce] = useState(voceIniziale);
  const [cambia, setCambia] = useState(false);
  const [per, setPer] = useState<string | null>(null);
  const [carta, setCarta] = useState<Regalo["carta"]>("vermiglio");
  const [motivo, setMotivo] = useState<MotivoCarta>("maglia");
  const [fiocco, setFiocco] = useState<Regalo["fiocco"]>("oro");
  const [etichetta, setEtichetta] = useState<Regalo["etichetta"]>("crema");
  const [firmo, setFirmo] = useState(false);
  const [ricama, setRicama] = useState(false); // gli attrezzi del ricamo sono aperti e il pacco è un telaio
  const [gomma, setGomma] = useState(false);
  const [filo, setFilo] = useState(1);
  const vuoto = ".".repeat(COLONNE_PUNTI * RIGHE_PUNTI);
  const [punti, setPunti] = useState(vuoto);
  const [, setStoria] = useState<string[]>([]); // per «indietro di uno»: lo stato prima di ogni tratto
  const [anima, setAnima] = useState(0);
  const [fase, setFase] = useState<"modifica" | "imp" | "pronto">("modifica");
  const scorri = useRef<HTMLDivElement>(null);
  const ancora = useRef<HTMLDivElement>(null); // un segnaposto che non si muove: da lì parte il rimpicciolimento del regalo
  const attrezzi = useRef<HTMLDivElement>(null);
  const sopra = useRef<HTMLDivElement>(null);
  const giu = useRef(false);

  // il regalo si rimpicciolisce da solo mentre scorri (da quando resta attaccato in alto)
  const aggiorna = () => {
    const c = scorri.current;
    const f = ancora.current;
    if (!c || !f) return;
    c.style.setProperty("--p", String(Math.min(1, Math.max(0, (c.scrollTop - f.offsetTop) / 140))));
  };

  // punto croce: ogni quadretto toccato prende il filo scelto (o si svuota, con la gomma)
  const segna = (e: React.PointerEvent) => {
    const b = sopra.current!.getBoundingClientRect();
    const c = Math.min(COLONNE_PUNTI - 1, Math.max(0, Math.floor(((e.clientX - b.left) / b.width) * COLONNE_PUNTI)));
    const r = Math.min(RIGHE_PUNTI - 1, Math.max(0, Math.floor(((e.clientY - b.top) / b.height) * RIGHE_PUNTI)));
    const i = r * COLONNE_PUNTI + c;
    setPunti((p) => p.slice(0, i) + (gomma ? "." : String(filo)) + p.slice(i + 1));
  };
  const apriRicamo = () => {
    setRicama(true);
    setGomma(false);
    setTimeout(() => attrezzi.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 60);
  };
  const impacchetta = () => {
    setRicama(false);
    setFase("imp");
    setAnima((a) => a + 1);
    scorri.current?.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => setFase("pronto"), 5100);
  };

  const r = { per: per ?? "…", carta, motivo, fiocco, etichetta, punti };
  const nomeStoffa = (k: string) => STOFFE[k as keyof typeof STOFFE].nome;
  const largo = ricama ? `${RICAMO}px` : fase === "modifica" ? `calc(${GRANDE}px - var(--p, 0) * ${GRANDE - PICCOLO}px)` : `${GRANDE}px`;
  const mio = lookIniziale(io);

  return (
    <div ref={scorri} onScroll={aggiorna} className="fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-abete text-crema" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-5">
        {/* testata: come le altre pagine interne, il tasto per tornare indietro e il titolo */}
        <header className="flex flex-col gap-4 pt-6">
          <button onClick={onChiudi} aria-label="Torna all'albero" title="Torna all'albero" className="tasto-tondo cucitura cliccabile stoffa-chiara self-start">{Icone.indietro}</button>
          <h1 className="font-titolo text-[32px] leading-none">Fai un regalo</h1>
        </header>

        {/* a chi: se è già scelto qui sotto compare il suo timbro sul regalo */}
        {fase === "modifica" && (
          <Riquadro titolo="A chi?" className="mt-6">
            <div role="radiogroup" aria-label="A chi lo regali" className={`-mx-2 mt-4 flex gap-3 overflow-x-auto px-2 pt-1 pb-3 ${NASCONDI_SCROLL}`}>
              {persone.map((n) => (
                <button key={n} type="button" role="radio" aria-checked={per === n} onClick={() => setPer(n)} className="flex w-[72px] flex-none flex-col items-center gap-2 text-[14px] text-inchiostro">
                  <span className={`cliccabile rounded-full ${per === n ? "outline-3 outline-offset-2 outline-vermiglio" : ""}`}><ToppaAvatar look={lookIniziale(n)} dimensione={56} nome={n} /></span>
                  <span className={per === n ? "font-semibold text-vermiglio-scuro" : ""}>{n}</span>
                </button>
              ))}
            </div>
          </Riquadro>
        )}

        {/* il regalo e cosa stai regalando: restano fissi in alto mentre scorri le scelte */}
        <div ref={ancora} aria-hidden="true" />
        <div className="sticky top-0 z-20 -mx-5 mt-4 bg-abete px-5 pt-2 pb-3">
          <div className="relative mx-auto" style={{ width: largo, maxWidth: "100%" }}>
            <RegaloSvg r={r} anima={anima} voce={voce} />
            {/* il telaio per ricamare: sta sopra la faccia davanti del pacco */}
            {ricama && fase !== "imp" && (
              <div
                ref={sopra}
                className="absolute touch-none"
                style={{ left: "16.667%", top: "47.059%", width: "66.667%", height: "49.02%", backgroundImage: "linear-gradient(rgba(255,255,255,.22) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.22) 1px,transparent 1px)", backgroundSize: `${100 / COLONNE_PUNTI}% ${100 / RIGHE_PUNTI}%` }}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); giu.current = true; setStoria((h) => [...h, punti]); segna(e); }}
                onPointerMove={(e) => giu.current && segna(e)}
                onPointerUp={() => (giu.current = false)}
                onPointerCancel={() => (giu.current = false)}
              />
            )}
            {/* il timbro con chi lo riceverà: serve a ricordarsene mentre personalizzi; sparisce quando impacchetti */}
            <AnimatePresence>
              {per && fase === "modifica" && (
                <motion.span key={per} className="absolute top-[22%] left-[8%] z-10 rounded-full ring-[3px] ring-crema drop-shadow-[0_5px_6px_rgba(0,0,0,.45)]" initial={{ scale: 2, rotate: -50, opacity: 0 }} animate={{ scale: 1, rotate: -14, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 16 }}>
                  <ToppaAvatar look={lookIniziale(per)} dimensione={64} nome={per} />
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          {/* cosa stai regalando: si tocca per cambiare (finché non impacchetti; poi è solo un promemoria, piatto) */}
          {(() => {
            const dentro = (
              <>
                <span className="relative leading-tight">
                  <span className="block text-[14px] text-inchiostro/70">Stai regalando</span>
                  <span className="block text-[16px] font-semibold text-inchiostro">{nomeVoce(voce)}</span>
                </span>
                <span className="relative flex w-14 flex-none justify-center"><FiguraVoce v={voce} dim={voce.tipo === "pallina" ? 52 : 44} /></span>
              </>
            );
            return fase === "modifica" ? (
              <button onClick={() => setCambia(true)} className="cucitura cliccabile stoffa-chiara relative mx-auto mt-3 flex min-h-14 w-full items-center justify-between gap-3 rounded-full py-2 pr-4 pl-6 text-left" aria-label={`Stai regalando ${nomeVoce(voce)}: tocca per cambiare`}>{dentro}</button>
            ) : (
              <div className="relative mx-auto mt-3 flex min-h-14 w-full items-center justify-between gap-3 rounded-full bg-feltro/90 py-2 pr-4 pl-6 text-left">{dentro}</div>
            );
          })()}
          <div className="pointer-events-none absolute inset-x-0 -bottom-4 h-4 bg-gradient-to-b from-abete to-transparent" />
        </div>

        {fase === "modifica" ? (
          <div className="mt-6 flex flex-col gap-4" role="radiogroup">
            <Riquadro titolo="Carta">
              <div className="mt-4 flex flex-wrap gap-3">
                {(Object.keys(CARTE) as Regalo["carta"][]).map((k) => <Campione key={k} nome={k} scelto={carta === k} onClick={() => setCarta(k)}><span className="block size-full" style={{ background: CARTE[k] }} /></Campione>)}
              </div>
            </Riquadro>
            <Riquadro titolo="Texture">
              <div className="mt-4 flex flex-wrap gap-3">
                {MOTIVI_CARTA.map((m) => (
                  <Campione key={m.id} nome={m.nome} scelto={motivo === m.id} onClick={() => setMotivo(m.id)}>
                    <svg viewBox="0 0 44 44" className="size-full"><rect width="44" height="44" fill={CARTE[carta]} />{m.id !== "tinta" && <rect width="44" height="44" fill={`url(#rg-${m.id})`} />}</svg>
                  </Campione>
                ))}
              </div>
            </Riquadro>
            <Riquadro titolo="Fiocco">
              <div className="mt-4 flex flex-wrap gap-3">
                {(Object.keys(FIOCCHI) as Regalo["fiocco"][]).map((k) => <Campione key={k} nome={k} scelto={fiocco === k} onClick={() => setFiocco(k)}><span className="block size-full" style={{ background: FIOCCHI[k] }} /></Campione>)}
              </div>
            </Riquadro>
            <Riquadro titolo="Toppa col nome">
              <div className="mt-4 flex flex-wrap gap-3">
                {STOFFE_REGALO.map((k) => <Campione key={k} nome={nomeStoffa(k)} scelto={etichetta === k} onClick={() => setEtichetta(k)}><span className="block size-full" style={{ background: STOFFE[k].fondo }} /></Campione>)}
              </div>
            </Riquadro>

            {/* anonimo o firmato: due tessere illustrate */}
            <Riquadro titolo="Chi lo manda?">
              <div role="radiogroup" aria-label="Chi lo manda" className="mt-4 grid grid-cols-2 gap-3">
                <TesseraFirma scelta={!firmo} onClick={() => setFirmo(false)} titolo="Anonimo" nota="Non saprà chi sei"><Incognito /></TesseraFirma>
                <TesseraFirma scelta={firmo} onClick={() => setFirmo(true)} titolo="Con la mia firma" nota="Vedrà che sei tu">
                  <ToppaAvatar look={mio} dimensione={72} nome={io} />
                </TesseraFirma>
              </div>
            </Riquadro>

            {/* il ricamo a punto croce: un tasto; toccato, compaiono i fili e gli attrezzi, e con la spunta si torna al tasto */}
            <div ref={attrezzi} className="scroll-mb-32">
              <Riquadro titolo="Ricamo">
                {ricama ? (
                  <>
                    <p className="mt-1 text-[16px] text-inchiostro/80">Ricama sul regalo qui sopra.</p>
                    <div className="mt-4 flex flex-wrap gap-3" role="radiogroup" aria-label="Filo">
                      {FILI.map((c, i) => <Campione key={c} nome={`Filo ${NOMI_FILI[i]}`} scelto={filo === i && !gomma} onClick={() => { setFilo(i); setGomma(false); }}><span className="block size-full" style={{ background: c }} /></Campione>)}
                    </div>
                    <div className="mt-6 flex items-center justify-between">
                      <Tondo onClick={() => setGomma(!gomma)} attivo={gomma} etichetta="Gomma">
                        <svg viewBox="0 0 24 24"><path d="M4 16l9-9a2.2 2.2 0 0 1 3 0l3 3a2.2 2.2 0 0 1 0 3l-6 6H8z" /><path d="M9 11l6 6" /></svg>
                      </Tondo>
                      <Tondo onClick={() => { setStoria((h) => { if (!h.length) return h; setPunti(h[h.length - 1]); return h.slice(0, -1); }); }} etichetta="Indietro di uno">
                        <svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>
                      </Tondo>
                      <Tondo onClick={() => { setRicama(false); setGomma(false); }} etichetta="Ho finito di ricamare">
                        <svg viewBox="0 0 24 24"><path d="M5 13l4 4 10-10" /></svg>
                      </Tondo>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="mt-1 text-[16px] text-inchiostro/80">Aggiungi un disegno a punto croce sulla carta.</p>
                    <Tasto tipo="secondario" className="mt-4" onClick={apriRicamo}>Ricama</Tasto>
                  </>
                )}
              </Riquadro>
            </div>
          </div>
        ) : (
          <p className="mt-8 text-center text-[18px] text-crema/85">{fase === "imp" ? "Sto impacchettando…" : "Il regalo è pronto!"}</p>
        )}

        <div className="flex-1" />
        {/* il tasto galleggia in basso finché non si arriva in fondo, poi sta al suo posto */}
        <div className="sticky bottom-0 z-30 -mx-5 mt-6 flex flex-col gap-3 bg-gradient-to-t from-abete via-abete/95 to-transparent px-5 pt-6 pb-[max(16px,env(safe-area-inset-bottom))]">
          {fase === "pronto" ? (
            <>
              <Tasto onClick={() => onMetti({ id: `r${Date.now()}`, per: per ?? "?", mio: true, carta, motivo, fiocco, etichetta, firma: firmo ? io : undefined, punti }, voce)}>Metti sotto l&apos;albero</Tasto>
              <Tasto tipo="secondario" onClick={() => setFase("modifica")}>Cambia qualcosa</Tasto>
            </>
          ) : fase === "modifica" ? (
            <Tasto onClick={impacchetta} disabled={!per || ricama}>{!per ? "Scegli a chi lo regali" : ricama ? "Finisci il ricamo" : "Impacchetta"}</Tasto>
          ) : null}
        </div>
      </div>

      {/* cambiare la cosa da regalare: l'elenco dei doppioni */}
      <PopUp aperto={cambia} etichetta="titolo-cambia">
        <h2 id="titolo-cambia" className="font-titolo text-2xl leading-tight text-abete">Cosa regali?</h2>
        <ul className="mt-4 grid grid-cols-3 gap-3">
          {(regalabili.length ? regalabili : [voce]).map((v) => (
            <li key={v.id}>
              <button onClick={() => { setVoce(v); setCambia(false); }} aria-pressed={v.id === voce.id} className={`cliccabile stoffa-chiara flex w-full flex-col items-center gap-2 rounded-[20px] p-2 ${v.id === voce.id ? "outline-3 outline-offset-2 outline-vermiglio" : ""}`}>
                <FiguraVoce v={v} dim={44} />
                <span className="text-[13px] leading-tight text-abete">{nomeVoce(v)}</span>
              </button>
            </li>
          ))}
        </ul>
        <Tasto tipo="secondario" className="mt-6" onClick={() => setCambia(false)}>Chiudi</Tasto>
      </PopUp>
    </div>
  );
}

// ---------------------------------------------------------------- per chi lo riceve
const SCINTILLE = [
  { x: -80, y: -70, c: "#ffd45a" },
  { x: 76, y: -78, c: "#7bd36a" },
  { x: -96, y: 8, c: "#f4a9c4" },
  { x: 92, y: 14, c: "#ffd45a" },
  { x: -40, y: -110, c: "#7bd36a" },
  { x: 36, y: -104, c: "#f4a9c4" },
];

export function ApriRegalo({ r, voce, da, onChiudi, onPrendi }: { r: Regalo; voce: Voce; da?: string; onChiudi: () => void; onPrendi: () => void }) {
  const [aperto, setAperto] = useState(false);
  const [finito, setFinito] = useState(false);
  // il tocco che ha aperto questa schermata non deve «cliccare» subito un tasto qui sotto (tocco fantasma): per un attimo non risponde
  const [pronta, setPronta] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setPronta(true), 450);
    return () => clearTimeout(t);
  }, []);
  const apri = () => {
    setAperto(true);
    setTimeout(() => setFinito(true), 3100);
  };
  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-abete/95 px-6 text-crema" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)", pointerEvents: pronta ? "auto" : "none" }}>
      <div className="w-full max-w-sm">
        <p className="text-center font-titolo text-[28px] leading-tight">{finito ? "È per te!" : "Un regalo per te"}</p>
        <p className="mt-1 text-center text-[15px] text-crema/80">{da ? `Da ${da}` : "Non si sa da chi arriva…"}</p>
        <div className="relative mx-auto mt-4 w-[300px] max-w-full">
          <RegaloSvg r={r} scarta={aperto} voce={voce} />
          {/* la cosa, che esce dalla scatola mentre il coperchio si apre e poi si ingrandisce quando la scatola è andata via */}
          {aperto && (
            <motion.div className="pointer-events-none absolute flex items-center justify-center" style={{ left: "50%", top: "27%", width: 240, height: 200, marginLeft: -120, marginTop: -100 }} initial={{ y: 40, scale: 0.55, opacity: 0 }} animate={{ y: [40, 0, 26], scale: [0.55, 0.95, 1.3], opacity: [0, 1, 1] }} transition={{ duration: 2.4, delay: 0.6, times: [0, 0.35, 1], ease: "easeOut" }}>
              <FiguraVoce v={voce} dim={DIM_DENTRO[voce.tipo] * 1.25} />
            </motion.div>
          )}
          {finito && (
            <svg viewBox="-150 -140 300 200" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
              {SCINTILLE.map((s, i) => (
                <motion.path key={i} d="M0 -9C1 -3 3 -1 9 0C3 1 1 3 0 9C-1 3 -3 1 -9 0C-3 -1 -1 -3 0 -9Z" fill={s.c} initial={{ x: 0, y: -30, scale: 0 }} animate={{ x: s.x, y: s.y, scale: [0, 1.3, 0.9] }} transition={{ duration: 0.8, delay: i * 0.05, ease: "easeOut" }} />
              ))}
            </svg>
          )}
        </div>
        {finito && <p className="mt-1 text-center text-[17px]">{nomeVoce(voce)}</p>}
        <div className="mt-6 flex flex-col gap-3">
          {finito ? (
            <>
              <Tasto onClick={onPrendi}>Mettilo nello scatolone</Tasto>
              <Tasto tipo="secondario" onClick={onPrendi}>Chiudi</Tasto>
            </>
          ) : (
            <>
              <Tasto onClick={apri} disabled={aperto}>{aperto ? "Lo sto scartando…" : "Apri il regalo"}</Tasto>
              {!aperto && <Tasto tipo="secondario" onClick={onChiudi}>Dopo</Tasto>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
