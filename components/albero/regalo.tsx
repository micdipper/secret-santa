"use client";

// «Fai un regalo»: si sceglie a chi, la carta (colore e texture dei cassetti della bacheca), il fiocco, la toppa col nome,
// si può ricamare a punto croce sulla carta, poi l'impacchettamento (parte dalla scatola aperta) e «Metti sotto l'albero».
// Come nel guardaroba, mentre si personalizza restano fissi in alto il regalo, la persona e la cosa che regali, e il
// tasto «Impacchetta» galleggia in basso finché non si arriva in fondo. E «Apri il regalo» per chi lo riceve.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ToppaAvatar, lookIniziale, type Look } from "@/components/avatar";
import { PopUp } from "@/components/pop-up";
import { ToppaParola } from "@/components/toppe";
import { Feltro, Icone, Tasto, TitoloRiquadro } from "@/components/ui";
import { CARTE, COLONNE_PUNTI, FIOCCHI, MOTIVI_CARTA, RIGHE_PUNTI, STOFFE_REGALO, bandeTartan, inchiostroCarta, type MotivoCarta, type Regalo } from "@/lib/albero";
import { impagina, righeDa, STOFFE } from "@/lib/parole";
import { FILI, NOMI_FILI } from "@/lib/ricamo";
import { ADestinatario, Incognito, SceltaFirma, type Volto } from "./scelte-regalo";
import { FiguraVoce, nomeVoce, type Voce } from "./scatolone";

export const PERSONE_PROVA = ["Anna", "Bruno", "Carla", "Dario", "Elisa", "Fabio", "Gaia"];
export const volto = (nome: string): Volto => ({ nome, look: lookIniziale(nome) }); // solo per la sala prove: persone inventate

// La cosa dentro il pacco: di dimensioni medio grandi, tutta dentro la bocca della scatola (così quando il coperchio si chiude
// la copre senza tagli). Unità del disegno (largo 240): posizione e misura del riquadro in cui sta, e il suo centro.
// valori d'animazione fissi (se cambiano a ogni disegno, framer-motion riparte da capo)
const OP_PIENO = { opacity: 1 };
// le animazioni dello scarto: valori FISSI fuori dal componente (se cambiano a ogni disegno, framer-motion riparte da capo)
const SC = {
  coperchio: { scaleY: [1, 1, -0.85, -0.85, -0.85] },
  coperchioFermo: { scaleY: 1 },
  tCoperchio: { duration: 3, times: [0, 0.2, 0.42, 0.6, 1], ease: "easeInOut" as const },
  sfuma: { opacity: [1, 1, 0] },
  tSfuma: { duration: 3, times: [0, 0.3, 0.34] },
  ritira: { pathLength: [1, 1, 0] },
  pieno: { pathLength: 1 },
  tRitira: { duration: 3, times: [0, 0.12, 0.3], ease: "easeIn" as const },
  fiocco: { scale: [1, 1.2, 0.05], rotate: [0, 0, 70], y: [0, -6, -40] },
  fioccoFermo: { scale: 1 },
  tFiocco: { duration: 3, times: [0, 0.07, 0.17], ease: "easeInOut" as const },
  toppa: { y: [0, 0, 130], rotate: [0, 0, 35] },
  toppaMetti: [-22, 9, -4, 0],
  tToppa: { duration: 3, times: [0, 0.2, 0.36], ease: "easeIn" as const },
};
const OP_SCARTO = { opacity: [1, 1, 0, 0] };
const T_SCARTO = { duration: 3, times: [0, 0.61, 0.62, 1], ease: "linear" as const };

export const DENTRO = {
  pallina: { dim: 88, x: 76, y: 28, w: 88, h: 88, cy: 77 },
  luce: { dim: 74, x: 75, y: 53, w: 90, h: 48, cy: 77 },
  tinsel: { dim: 48, x: 91, y: 54, w: 58, h: 46, cy: 77 },
} as const;
// quanto si ingrandisce, scartando, quando la scatola è andata via
const CRESCE = { pallina: 2.3, luce: 2.2, tinsel: 2.9 } as const;

// ---------------------------------------------------------------- il regalo disegnato
// Una scatola vista di 3/4: faccia davanti e coperchio, della stessa carta (stessa tinta e texture, uniformi). Stati:
//  · fermo: finito, così com'è sotto l'albero;
//  · anima (conta le volte): si impacchetta partendo dalla scatola APERTA (la cosa è già dentro, ferma): il coperchio si chiude,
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
  const TOP = "M40 100L200 100L178 54L62 54Z"; // il coperchio: più alto di prima, così la bocca della scatola è più grande
  const ink = inchiostroCarta(r.carta);
  const bande = bandeTartan(r.carta);
  return (
    <svg viewBox="0 4 240 204" className="w-full overflow-hidden" role="img" aria-label="Il regalo">
      <defs>
        <pattern id="rg-pois" width="26" height="24" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="3.4" fill={ink} /><circle cx="20" cy="19" r="3.4" fill={ink} /></pattern>
        <pattern id="rg-zucchero" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><rect width="7" height="18" fill={ink} opacity=".8" /></pattern>
        <pattern id="rg-tartan" width="92" height="92" patternUnits="userSpaceOnUse"><g fill={bande.colore} opacity={bande.opacita}><rect x="12" width="10" height="92" /><rect x="52" width="10" height="92" /><rect y="12" width="92" height="10" /><rect y="52" width="92" height="10" /></g><g stroke="#e9a81c" strokeWidth="1.4"><path d="M32 0v92M72 0v92M0 32h92M0 72h92" /></g></pattern>
        <pattern id="rg-velluto" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="3" height="8" fill="#000" opacity=".22" /></pattern>
        <pattern id="rg-maglia" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M3 3l4 6 4-6" fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></pattern>
        <clipPath id="rg-dentro"><path d={TOP} /></clipPath>
      </defs>
      <motion.g animate={scarta ? { y: [0, 0, 0, 0, 280] } : { y: 0 }} transition={{ duration: 3, times: [0, 0.45, 0.6, 0.62, 0.9], ease: "easeInOut" }}>
        {/* l'interno della scatola e la cosa dentro (si vede finché il coperchio è aperto) */}
        <path d={TOP} fill="#4b3a20" />
        {/* la cosa dentro: ferma, già nella scatola. Scartando resta lì finché la scatola non va via (poi la prende ApriRegalo) */}
        {voce && (k > 0 || scarta) && (
          <motion.g clipPath="url(#rg-dentro)" animate={scarta ? OP_SCARTO : OP_PIENO} transition={T_SCARTO}>
            <foreignObject x={DENTRO[voce.tipo].x} y={DENTRO[voce.tipo].y} width={DENTRO[voce.tipo].w} height={DENTRO[voce.tipo].h}>
              <div className="flex size-full items-center justify-center">
                <FiguraVoce v={voce} dim={DENTRO[voce.tipo].dim} />
              </div>
            </foreignObject>
          </motion.g>
        )}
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
          animate={scarta ? SC.coperchio : SC.coperchioFermo}
          transition={scarta ? SC.tCoperchio : { ...molla, delay: d(0.7) }}
          style={{ originX: 0.5, originY: 0 }}
        >
          <path d={TOP} fill="#e0cba3" stroke="#a98f62" strokeWidth="1.2" strokeLinejoin="round" />
          <motion.g initial={{ clipPath: k ? "inset(100% 0 0 0)" : "inset(0% 0 0 0)" }} animate={{ clipPath: "inset(0% 0 0 0)" }} transition={{ duration: d(0.4), delay: d(2.2), ease: "linear" }}>
            <path d={TOP} fill={carta} stroke="rgba(0,0,0,.22)" strokeWidth="1.2" strokeLinejoin="round" />
            {r.motivo !== "tinta" && <path d={TOP} fill={`url(#rg-${r.motivo})`} />}
            <path d="M46 96L194 96L175 59L65 59Z" fill="none" stroke="#f3e8cf" strokeOpacity=".7" strokeWidth="1.3" strokeDasharray="5 4" />
          </motion.g>
        </motion.g>
        {/* il nastro: dentro i contorni del pacco; prima in verticale poi in orizzontale; scartando scivola via */}
        <motion.g key={`n${k}${scarta}`} animate={scarta ? SC.sfuma : OP_PIENO} transition={SC.tSfuma}>
          <motion.path d="M120 100V200" stroke={nastro} strokeWidth="20" initial={{ pathLength: k ? 0 : 1 }} animate={scarta ? SC.ritira : SC.pieno} transition={scarta ? SC.tRitira : { duration: d(0.4), delay: d(2.7) }} />
          {!scarta && <motion.path d="M110 100L130 100L124 54L116 54Z" fill={nastro} initial={{ opacity: k ? 0 : 1 }} animate={OP_PIENO} transition={{ delay: d(2.7), duration: 0 }} />}
        </motion.g>
        <motion.g key={`h${k}${scarta}`} animate={scarta ? SC.sfuma : OP_PIENO} transition={SC.tSfuma}>
          <motion.path d="M40 150H200" stroke={nastro} strokeWidth="18" initial={{ pathLength: k ? 0 : 1 }} animate={scarta ? SC.ritira : SC.pieno} transition={scarta ? SC.tRitira : { duration: d(0.4), delay: d(3.05) }} />
        </motion.g>
        {/* il fiocco, semplice: due occhielli e il nodo. Nasce con una molla; scartando si scioglie */}
        <motion.g key={`f${k}${scarta}`} initial={{ scale: k ? 0 : 1 }} animate={scarta ? SC.fiocco : SC.fioccoFermo} transition={scarta ? SC.tFiocco : { ...molla, delay: d(3.45) }} style={{ originX: 0.5, originY: 0.5 }}>
          <ellipse cx="100" cy="52" rx="20" ry="11" transform="rotate(-18 100 52)" fill={nastro} stroke="rgba(0,0,0,.25)" strokeWidth="1.2" />
          <ellipse cx="140" cy="52" rx="20" ry="11" transform="rotate(18 140 52)" fill={nastro} stroke="rgba(0,0,0,.25)" strokeWidth="1.2" />
          <circle cx="120" cy="54" r="8" fill={nastro} stroke="rgba(0,0,0,.3)" strokeWidth="1.2" />
        </motion.g>
        {/* la toppa col nome (come le toppe-parola della bacheca): arriva dall'alto; scartando si stacca e cade */}
        <motion.g key={`e${k}${scarta}`} initial={{ y: k ? -260 : 0, rotate: k ? -22 : 0 }} animate={scarta ? SC.toppa : { y: 0, rotate: k ? SC.toppaMetti : 0 }} transition={scarta ? SC.tToppa : { duration: d(0.8), delay: d(3.85) }} style={{ originX: 0.5, originY: 0 }}>
          <svg x={120 - largT / 2} y={164} width={largT} height={altT} viewBox={`0 0 ${L.w} ${L.h}`} overflow="visible">
            <ToppaParola righe={righeDa(r.per || "…")} stoffa={r.etichetta} />
          </svg>
        </motion.g>
      </motion.g>
    </svg>
  );
}

// ---------------------------------------------------------------- componenti dell'editor
// Stesse regole del guardaroba: riquadri di feltro con margine 24, titolo da 24 con 16 sotto, riquadri a 16 l'uno dall'altro.
// I campioni di colore sono alti 44 (area toccabile minima) a distanza 12.
const Campione = ({ scelto, onClick, nome, piccolo = false, children }: { scelto: boolean; onClick: () => void; nome: string; piccolo?: boolean; children: ReactNode }) => (
  <button type="button" role="radio" aria-checked={scelto} aria-label={nome} title={nome} onClick={onClick} className={`cliccabile relative rounded-full before:absolute before:-inset-[3px] before:content-[''] ${piccolo ? "aspect-square w-full" : "size-11"} ${scelto ? "outline-3 outline-offset-2 outline-vermiglio" : ""}`} style={{ ["--spessore" as string]: "rgb(0 0 0 / 0.3)" }}>
    <span className="block size-full overflow-hidden rounded-full">{children}</span>
  </button>
);
// una griglia di tre campioni per riga, per i riquadri quadrati (due per riga)
const Griglia = ({ children }: { children: ReactNode }) => <div className="mt-3 grid grid-cols-3 gap-1.5">{children}</div>;
const Tondo = ({ onClick, etichetta, attivo = false, children }: { onClick: () => void; etichetta: string; attivo?: boolean; children: ReactNode }) => (
  <button onClick={onClick} aria-label={etichetta} title={etichetta} aria-pressed={attivo} className={`tasto-tondo cucitura cliccabile ${attivo ? "stoffa-vermiglio" : "stoffa-chiara"}`}>{children}</button>
);
const Riquadro = ({ titolo, children, className = "" }: { titolo: string; children: ReactNode; className?: string }) => (
  <Feltro className={className}>
    <TitoloRiquadro>{titolo}</TitoloRiquadro>
    {children}
  </Feltro>
);
const LARGO = 285; // il regalo: largo 285 (la faccia davanti è 190, una volta e mezza la prima versione)
const RIGA_ALTA = "calc(env(safe-area-inset-top) + 96px)"; // dove si attacca il regalo: sotto la riga fissa in alto

export function PreparaRegalo({ voce: voceIniziale, regalabili = [], persone, io, onChiudi, onMetti }: { voce: Voce; regalabili?: Voce[]; persone: Volto[]; io: Volto; onChiudi: () => void; onMetti: (r: Regalo, voce: Voce) => void }) {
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
  const attrezzi = useRef<HTMLDivElement>(null);
  const sopra = useRef<HTMLDivElement>(null);
  const giu = useRef(false);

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
  const cosa = (
    <>
      <span className="relative min-w-0 flex-1 leading-tight">
        <span className="block text-[14px] text-inchiostro/70">Stai regalando</span>
        <span className="block truncate text-[16px] text-inchiostro">{nomeVoce(voce)}</span>
      </span>
    </>
  );

  return (
    <div ref={scorri} className="fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-abete text-crema">
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-5">
        {/* la riga fissa in alto: indietro e cosa stai regalando (a destra resta libero il posto del tasto dell'audio) */}
        <div className="sticky top-0 z-30 -mx-5 flex items-start gap-3 bg-gradient-to-b from-abete from-80% to-transparent px-5 pb-4" style={{ paddingTop: "calc(env(safe-area-inset-top) + 24px)" }}>
          <button onClick={onChiudi} aria-label="Torna all'albero" title="Torna all'albero" className="tasto-tondo cucitura cliccabile stoffa-chiara">{Icone.indietro}</button>
          {fase === "modifica" ? (
            <button onClick={() => setCambia(true)} className="cucitura cliccabile stoffa-chiara relative flex h-14 min-w-0 flex-1 items-center gap-2 rounded-full pr-5 pl-5 text-left" aria-label={`Stai regalando ${nomeVoce(voce)}: tocca per cambiare`}>{cosa}</button>
          ) : (
            <div className="relative flex h-14 min-w-0 flex-1 items-center gap-2 rounded-full bg-feltro pr-5 pl-5 text-left">{cosa}</div>
          )}
          <span className="w-14 flex-none" aria-hidden="true" />
        </div>

        <h1 className="font-titolo text-[32px] leading-none">Fai un regalo</h1>

        {/* il regalo: grande, resta attaccato in alto mentre scorrono le scelte (come l'avatar del guardaroba) */}
        <div className="sticky z-20 mt-4 flex justify-center" style={{ top: RIGA_ALTA }}>
          <div className="relative" style={{ width: LARGO, maxWidth: "100%", filter: "drop-shadow(0 8px 8px rgba(0,0,0,.45))" }}>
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
                  <ToppaAvatar look={persone.find((p) => p.nome === per)?.look ?? null} dimensione={64} nome={per} />
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </div>

        {fase === "modifica" && (
          <Riquadro titolo="A chi?" className="mt-4">
            <div className="mt-4"><ADestinatario persone={persone} per={per} onScegli={setPer} etichetta="A chi lo regali" /></div>
          </Riquadro>
        )}

        {fase === "modifica" ? (
          <div className="mt-6 flex flex-col gap-4" role="radiogroup">
            {/* due riquadri per riga, quadrati */}
            <div className="grid grid-cols-2 gap-4">
              <Riquadro titolo="Carta" className="aspect-square">
                <Griglia>
                  {(Object.keys(CARTE) as Regalo["carta"][]).map((k) => <Campione piccolo key={k} nome={nomeStoffa(k)} scelto={carta === k} onClick={() => setCarta(k)}><span className="block size-full" style={{ background: CARTE[k] }} /></Campione>)}
                </Griglia>
              </Riquadro>
              <Riquadro titolo="Texture" className="aspect-square">
                <Griglia>
                  {MOTIVI_CARTA.map((m) => (
                    <Campione piccolo key={m.id} nome={m.nome} scelto={motivo === m.id} onClick={() => setMotivo(m.id)}>
                      <svg viewBox="0 0 44 44" className="size-full"><rect width="44" height="44" fill={CARTE[carta]} />{m.id !== "tinta" && <rect width="44" height="44" fill={`url(#rg-${m.id})`} />}</svg>
                    </Campione>
                  ))}
                </Griglia>
              </Riquadro>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Riquadro titolo="Fiocco" className="aspect-square">
                <Griglia>
                  {(Object.keys(FIOCCHI) as Regalo["fiocco"][]).map((k) => <Campione piccolo key={k} nome={k} scelto={fiocco === k} onClick={() => setFiocco(k)}><span className="block size-full" style={{ background: FIOCCHI[k] }} /></Campione>)}
                </Griglia>
              </Riquadro>
              <Riquadro titolo="Toppa" className="aspect-square">
                <Griglia>
                  {STOFFE_REGALO.map((k) => <Campione piccolo key={k} nome={nomeStoffa(k)} scelto={etichetta === k} onClick={() => setEtichetta(k)}><span className="block size-full" style={{ background: STOFFE[k].fondo }} /></Campione>)}
                </Griglia>
              </Riquadro>
            </div>

            {/* anonimo o firmato: due tessere illustrate */}
            <Riquadro titolo="Chi lo manda?">
              <div className="mt-4"><SceltaFirma firmo={firmo} onCambia={setFirmo} io={io} /></div>
            </Riquadro>

            {/* il ricamo a punto croce: un tasto; toccato, compaiono i fili e gli attrezzi, e con la spunta si torna al tasto */}
            <div ref={attrezzi} className="scroll-mb-32">
              <Riquadro titolo="Ricamo">
                {ricama ? (
                  <>
                    <p className="mt-4 text-[16px] text-inchiostro/80">Ricama sul regalo qui sopra.</p>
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
                    <p className="mt-4 text-[16px] text-inchiostro/80">Aggiungi un disegno a punto croce sulla carta.</p>
                    <Tasto tipo="secondario" className="mt-4" onClick={apriRicamo}>Ricama</Tasto>
                  </>
                )}
              </Riquadro>
            </div>
          </div>
        ) : (
          <p className="mt-8 text-center text-[16px] text-crema/85">{fase === "imp" ? "Sto impacchettando…" : "Il regalo è pronto!"}</p>
        )}

        <div className="flex-1" />
        {/* il tasto galleggia in basso finché non si arriva in fondo; la sfumatura ammorbidisce quello che passa sotto */}
        <div className="sticky bottom-0 z-30 -mx-5 mt-6 flex flex-col gap-3 bg-gradient-to-t from-abete from-70% to-transparent px-5 pt-10 pb-[max(16px,env(safe-area-inset-bottom))]">
          {fase === "pronto" ? (
            <>
              <Tasto onClick={() => onMetti({ id: `r${Date.now()}`, per: per ?? "?", mio: true, carta, motivo, fiocco, etichetta, firma: firmo ? io.nome : undefined, punti }, voce)}>Metti sotto l&apos;albero</Tasto>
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
                <span className="text-[14px] leading-tight text-abete">{nomeVoce(v)}</span>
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

export function ApriRegalo({ r, voce, da, daLook = null, onChiudi, onPrendi }: { r: Regalo; voce: Voce; da?: string; daLook?: Look | null; onChiudi: () => void; onPrendi: () => void }) {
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
        <h1 className="text-center font-titolo text-[32px] leading-none">{finito ? "È per te!" : "Un regalo per te"}</h1>
        {/* chi te l'ha mandato: la sua toppa, oppure l'anonimo */}
        <div className="mt-4 flex flex-col items-center gap-2">
          {da ? <ToppaAvatar look={daLook} dimensione={56} nome={da} /> : <Incognito dim={56} />}
          <p className="text-[16px] text-crema/85">{da ? `Da ${da}` : "Non si sa da chi arriva…"}</p>
        </div>
        <div className="relative mx-auto mt-4 w-[300px] max-w-full">
          <RegaloSvg r={r} scarta={aperto} voce={voce} />
          {/* la cosa resta ferma nella scatola finché la scatola non va via; poi (stesso posto, stessa misura) si ingrandisce piano piano */}
          {aperto && voce && (
            <motion.div
              className="pointer-events-none absolute flex items-center justify-center"
              style={{ left: "50%", top: `${((DENTRO[voce.tipo].cy - 4) / 204) * 100}%`, width: DENTRO[voce.tipo].dim * 1.25 * 1.4, height: DENTRO[voce.tipo].dim * 1.25 * 1.4, marginLeft: -DENTRO[voce.tipo].dim * 1.25 * 0.7, marginTop: -DENTRO[voce.tipo].dim * 1.25 * 0.7 }}
              initial={{ opacity: 0, scale: 1, y: 0 }}
              animate={{ opacity: 1, scale: CRESCE[voce.tipo], y: 12 }}
              transition={{ opacity: { duration: 0, delay: 1.86 }, scale: { duration: 1.7, delay: 1.86, ease: "easeOut" }, y: { duration: 1.7, delay: 1.86, ease: "easeOut" } }}
            >
              <FiguraVoce v={voce} dim={DENTRO[voce.tipo].dim * 1.25} />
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
        {finito && <p className="mt-2 text-center text-[16px]">{nomeVoce(voce)}</p>}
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
