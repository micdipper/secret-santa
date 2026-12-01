"use client";

// Sala prove: la schermata dell'albero come sarà nel sito vero (niente viene salvato, gruppo inventato).
// L'albero occupa tutta la schermata; in alto, centrati, chi c'è e i conti; a destra i comandi; in basso sbuca
// lo scatolone (si tocca e si alza); dal bordo destro sbuca una busta per scrivere una lettera.
// Lettere incastrate tra i rami, regali sotto l'albero: tutti con la toppa col nome di chi li riceve.
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AlberoGira, { type Comandi, type Mira, type Toccato, type Tipo } from "@/components/albero/albero-gira";
import { ApriRegalo, PERSONE_PROVA, PreparaRegalo } from "@/components/albero/regalo";
import { Scatolone, vociProva, type Voce } from "@/components/albero/scatolone";
import { ToppaAvatar, lookIniziale } from "@/components/avatar";
import { PopUp } from "@/components/pop-up";
import { Tasto, Icone } from "@/components/ui";
import { COLORI, FORME, POSTI, filiPerPersona, pallinePerPersona, type ColoreLuce, type ColoreTinsel, type Lettera, type Pallina, type Regalo } from "@/lib/albero";
import { useRiduciMovimento } from "@/lib/movimento";

type Messa<T> = { cosa: T; mia: boolean; voce?: string } | null;
const IO = "Marzia";
// chi guarda l'albero in questo momento (in prova: i primi N di questa lista; il primo sono io)
const TUTTI = [IO, "Anna", "Bruno", "Carla", "Dario", "Elisa", "Fabio", "Gaia", "Hanna", "Ivo", "Luca", "Mara", "Nino", "Orso", "Pia", "Rita", "Sara", "Teo", "Ugo", "Vera", "Zoe", "Aldo", "Bea", "Ciro", "Dina", "Enzo"];
const MAX_AVATAR = 5; // nella pillola in alto si vedono al massimo 5 avatar; gli altri sono il «+N»
const ATTESA_SALUTO = 60; // secondi tra un saluto e il prossimo (uno al minuto, a testa)
const NASCONDI_SCROLL = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
// cosa c'è dentro il regalo che si scarta (in prova si sceglie)
const SCARTI: Record<Tipo, Voce> = {
  pallina: { id: "x", tipo: "pallina", pallina: { forma: "fiocco", colore: "oro" } },
  luce: { id: "x", tipo: "luce", luce: "oro" },
  tinsel: { id: "x", tipo: "tinsel", tinsel: "argento" },
};

function iniziale() {
  const palline: Messa<Pallina>[] = Array.from({ length: POSTI }, (_, i) => (i % 3 === 0 || i % 7 === 2 ? { cosa: { forma: FORME[(i * 5) % 9], colore: COLORI[(i * 7) % 10] }, mia: false } : null));
  [1, 4, 8].forEach((i, k) => (palline[i] = { cosa: { forma: FORME[(k * 4 + 2) % 9], colore: COLORI[(k * 3 + 1) % 10] }, mia: true, voce: `gia${k}` }));
  const luci: Messa<ColoreLuce>[] = [{ cosa: "oro", mia: false }, null, { cosa: "bianco", mia: false }, null];
  const tinsel: Messa<ColoreTinsel>[] = [null, { cosa: "argento", mia: false }, null, null];
  return { palline, luci, tinsel };
}
const REGALI0: Regalo[] = [
  { id: "g1", per: "Bruno", carta: "abete", motivo: "pois", fiocco: "oro", etichetta: "crema" },
  { id: "g2", per: IO, perMe: true, carta: "rosa", motivo: "zucchero", fiocco: "vermiglio", etichetta: "verde", firma: "Anna" },
  { id: "g3", per: "Carla", carta: "senape", motivo: "vichy", fiocco: "abete", etichetta: "vermiglio" },
  { id: "g4", per: "Elisa", carta: "azzurro", motivo: "maglia", fiocco: "argento", etichetta: "rosa" },
];
const LETTERE0: Lettera[] = [
  { id: "l1", per: "Bruno" },
  { id: "l2", per: IO, perMe: true },
  { id: "l3", per: "Elisa" },
  { id: "l4", per: "Anna", mia: true },
  { id: "l5", per: "Dario" },
  { id: "l6", per: "Gaia" },
];

const Chip = ({ attivo, onClick, children }: { attivo: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button onClick={onClick} aria-pressed={attivo} className={`min-h-11 min-w-11 rounded-full px-3 text-[15px] ${attivo ? "bg-vermiglio text-crema" : "bg-abete/10 text-abete"}`}>{children}</button>
);

// la pillola in alto: chi sta guardando l'albero ADESSO. Al massimo 5 avatar; se sono di più, un cerchio «+N» ne mostra gli altri.
function PillolaPresenti({ nomi, onClick }: { nomi: string[]; onClick: () => void }) {
  const visibili = nomi.slice(0, MAX_AVATAR);
  const altri = nomi.length - visibili.length;
  return (
    <button onClick={onClick} className="cucitura cliccabile stoffa-chiara relative flex h-14 items-center gap-2 rounded-full pr-4 pl-4" aria-label={`${nomi.length} ${nomi.length === 1 ? "persona sta guardando" : "persone stanno guardando"} l'albero ora: vedi chi c'è`}>
      <span className="flex items-center">
        {visibili.map((p, i) => <span key={p} className={`${i ? "-ml-2" : ""} rounded-full ring-2 ring-[#fbf6ea]`}><ToppaAvatar look={lookIniziale(p)} dimensione={26} nome={p} /></span>)}
        {altri > 0 && <span className="-ml-2 flex size-[26px] items-center justify-center rounded-full bg-vermiglio text-[11px] leading-none font-bold text-crema ring-2 ring-[#fbf6ea]">+{altri}</span>}
      </span>
      <span className="flex flex-col items-start leading-none">
        <span className="text-[18px] font-bold">{nomi.length}</span>
        <span className="mt-0.5 text-[12px] font-medium opacity-70">ora</span>
      </span>
    </button>
  );
}

// quando qualcuno ti saluta: una striscia vermiglio grande, con la sua toppa e una mano che saluta (più vistosa dell'avviso bianco)
function AvvisoSaluto({ chi, onChiudi }: { chi: string; onChiudi: () => void }) {
  useEffect(() => {
    try { navigator.vibrate?.([70, 50, 70]); } catch { /* alcuni telefoni non vibrano */ }
    const t = setTimeout(onChiudi, 5200);
    return () => clearTimeout(t);
  }, [chi, onChiudi]);
  return (
    <motion.button
      onClick={onChiudi}
      role="status"
      aria-label={`${chi} ti ha salutato. Tocca per chiudere`}
      className="cucitura cliccabile stoffa-vermiglio fixed inset-x-4 z-[70] mx-auto flex min-h-[76px] max-w-sm items-center gap-3 rounded-full py-2 pr-6 pl-3 text-left"
      style={{ top: "calc(env(safe-area-inset-top) + 12px)" }}
      initial={{ y: -140, opacity: 0, scale: 0.9 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: -140, opacity: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
    >
      <span className="relative rounded-full ring-4 ring-crema"><ToppaAvatar look={lookIniziale(chi)} dimensione={52} nome={chi} /></span>
      <span className="relative flex-1 leading-tight">
        <span className="block font-titolo text-[20px]">{chi} ti saluta!</span>
        <span className="block text-[14px] opacity-90">Sta guardando l&apos;albero con te</span>
      </span>
      <motion.span className="relative text-[34px] leading-none" style={{ transformOrigin: "70% 80%" }} animate={{ rotate: [0, 22, -14, 22, -8, 0] }} transition={{ duration: 1.1, repeat: 3, ease: "easeInOut" }} aria-hidden="true">👋</motion.span>
    </motion.button>
  );
}

const Mini = ({ children }: { children: React.ReactNode }) => <span className="etichetta-stoffa bg-abete px-3 py-0.5 text-[12px] leading-snug text-crema">{children}</span>;

// la busta che sbuca dal bordo destro dello schermo: si tocca per scrivere una lettera
function BustaSporgente({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label="Scrivi una lettera sull'albero" className="absolute top-[63%] -right-5 z-20 block h-[52px] w-[76px] origin-right transition-transform duration-200 hover:-translate-x-1 active:-translate-x-2" style={{ transform: "rotate(-9deg)" }}>
      <svg viewBox="0 0 108 74" className="size-full drop-shadow-[0_4px_5px_rgba(0,0,0,.35)]" aria-hidden="true">
        <rect x="4" y="8" width="100" height="62" fill="#f8efd8" stroke="#b59a6a" strokeWidth="1.6" />
        <path d="M4 8L54 44L104 8" fill="#efe2c2" stroke="#b59a6a" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M4 70L40 38M104 70L68 38" stroke="#b59a6a" strokeWidth="1.2" fill="none" />
        <circle cx="54" cy="44" r="9" fill="#e5481e" stroke="#9e2a0b" strokeWidth="1.2" />
        <path d="M54 39l1.6 3.6 3.9.3-3 2.5 1 3.8-3.5-2.1-3.5 2.1 1-3.8-3-2.5 3.9-.3z" fill="#f3e8cf" />
      </svg>
    </button>
  );
}

export default function ProvaDecora() {
  const fermo = useRiduciMovimento() ?? false;
  const [persone, setPersone] = useState(12);
  const [notte, setNotte] = useState(false);
  const [mieEvidenti, setMieEvidenti] = useState(false);
  const [aperto, setAperto] = useState(false); // lo scotch dello scatolone è stato tagliato
  const [sheet, setSheet] = useState(false); // lo scatolone è alzato
  const [inVolo, setInVolo] = useState<Tipo | null>(null);
  const [dec, setDec] = useState(iniziale);
  const [conti, setConti] = useState({ palline: 16, luci: 2, tinsel: 2 });
  const [voci, setVoci] = useState<Voce[]>(() => vociProva(16, 2, 2));
  const [nPresenti, setNPresenti] = useState(5);
  const [scartoTipo, setScartoTipo] = useState<Tipo>("pallina");
  const [prove, setProve] = useState(false);
  const [primaVolta, setPrimaVolta] = useState(false); // avviso alla prima apertura dello scatolone
  const [ricevuto, setRicevuto] = useState<{ chi: string; n: number } | null>(null);
  const [prossimoSaluto, setProssimoSaluto] = useState(0); // quando posso salutare di nuovo (ms)
  const [adesso, setAdesso] = useState(0);
  const [mira, setMira] = useState<Mira | null>(null);
  const [avviso, setAvviso] = useState<string | null>(null);
  const [regali, setRegali] = useState<Regalo[]>(REGALI0);
  const [lettere, setLettere] = useState<Lettera[]>(LETTERE0);
  const [faRegalo, setFaRegalo] = useState<Voce | null>(null);
  const [apriR, setApriR] = useState<Regalo | null>(null);
  const [presenti, setPresenti] = useState(false);
  const [trill, setTrill] = useState<{ chi: string; n: number } | null>(null);
  const nomiPresenti = TUTTI.slice(0, nPresenti);
  const attesa = Math.max(0, Math.ceil((prossimoSaluto - adesso) / 1000));
  const [scrivi, setScrivi] = useState(false);
  const [leggi, setLeggi] = useState<Lettera | null>(null);
  const [aCui, setACui] = useState<string | null>(null);
  const [testo, setTesto] = useState("");
  const [firmaL, setFirmaL] = useState(false);
  const comandi = useRef<Comandi | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // il conto alla rovescia del saluto gira solo finché serve
  useEffect(() => {
    if (prossimoSaluto <= Date.now()) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- il conto alla rovescia parte quando saluti
    setAdesso(Date.now());
    const t = setInterval(() => {
      setAdesso(Date.now());
      if (Date.now() >= prossimoSaluto) clearInterval(t);
    }, 500);
    return () => clearInterval(t);
  }, [prossimoSaluto]);
  const saluta = (chi: string) => {
    if (Date.now() < prossimoSaluto) return;
    setProssimoSaluto(Date.now() + ATTESA_SALUTO * 1000);
    setTrill((t) => ({ chi, n: (t?.chi === chi ? t.n : 0) + 1 }));
  };
  const chiudiSaluto = useCallback(() => setRicevuto(null), []);
  const cambiaConti = (c: Partial<typeof conti>) => {
    const n = { ...conti, ...c };
    setConti(n);
    setVoci(vociProva(n.palline, n.luci, n.tinsel));
  };

  const quotaP = pallinePerPersona(persone);
  const quotaF = filiPerPersona(persone);
  const mie = { palline: dec.palline.map((x) => !!x?.mia), luci: dec.luci.map((x) => !!x?.mia), tinsel: dec.tinsel.map((x) => !!x?.mia) };
  const n = { palline: mie.palline.filter(Boolean).length, luci: mie.luci.filter(Boolean).length, tinsel: mie.tinsel.filter(Boolean).length };

  const dai = useCallback((t: string) => {
    setAvviso(t);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setAvviso(null), 3200);
  }, []);
  const decorazioni = useMemo(() => ({ palline: dec.palline.map((x) => x?.cosa ?? null), luci: dec.luci.map((x) => x?.cosa ?? null), tinsel: dec.tinsel.map((x) => x?.cosa ?? null) }), [dec]);

  const posa = (v: Voce, indice: number) => {
    const quota = v.tipo === "pallina" ? quotaP : quotaF;
    const miei = v.tipo === "pallina" ? n.palline : v.tipo === "luce" ? n.luci : n.tinsel;
    if (miei >= quota) {
      dai(v.tipo === "pallina" ? `Puoi appendere al massimo ${quota} palline. Tocca una tua sull'albero per toglierla.` : `Puoi mettere al massimo ${quota} ${v.tipo === "luce" ? "luci" : "tinsel"}. Tocca la tua sull'albero per toglierla.`);
      return;
    }
    setDec((d) => {
      const x = { palline: [...d.palline], luci: [...d.luci], tinsel: [...d.tinsel] };
      if (v.tipo === "pallina") x.palline[indice] = { cosa: v.pallina!, mia: true, voce: v.id };
      else if (v.tipo === "luce") x.luci[indice] = { cosa: v.luce!, mia: true, voce: v.id };
      else x.tinsel[indice] = { cosa: v.tinsel!, mia: true, voce: v.id };
      return x;
    });
    setVoci((vs) => vs.map((o) => (o.id === v.id ? { ...o, usata: true } : o)));
  };
  const trascina = (fase: "inizia" | "muove" | "fine", v: Voce, x: number, y: number) => {
    if (fase === "inizia") {
      setInVolo(v.tipo);
      setSheet(false); // lo scatolone si abbassa: l'albero si vede tutto
    }
    const indice = comandi.current?.trova(v.tipo, x, y) ?? null;
    if (fase === "fine") {
      setMira(null);
      setInVolo(null);
      setSheet(true);
      if (indice !== null) posa(v, indice);
    } else setMira(indice !== null ? { tipo: v.tipo, indice } : null);
  };

  const tocca = useCallback(
    (m: Toccato) => {
      if (m.tipo === "regalo") {
        const r = regali[m.indice];
        if (!r) return;
        if (r.perMe) setTimeout(() => setApriR(r), 350); // dopo il tocco: così il «clic fantasma» non finisce sulla schermata appena aperta
        else dai(`Regalo per ${r.per}: solo ${r.per} può aprirlo.${r.mio ? " L'hai fatto tu." : ""}`);
        return;
      }
      if (m.tipo === "lettera") {
        const l = lettere[m.indice];
        if (!l) return;
        if (l.perMe) setTimeout(() => setLeggi(l), 350);
        else dai(`Lettera per ${l.per}: solo ${l.per} può leggerla.${l.mia ? " L'hai scritta tu." : ""}`);
        return;
      }
      const lista = m.tipo === "pallina" ? dec.palline : m.tipo === "luce" ? dec.luci : dec.tinsel;
      const x = lista[m.indice];
      if (!x) return;
      if (!x.mia) {
        dai("Questa l'ha messa qualcun altro: se la vuoi libera, puoi chiedergli con una lettera.");
        return;
      }
      setDec((d) => {
        const y = { palline: [...d.palline], luci: [...d.luci], tinsel: [...d.tinsel] };
        (m.tipo === "pallina" ? y.palline : m.tipo === "luce" ? y.luci : y.tinsel)[m.indice] = null;
        return y;
      });
      setVoci((vs) => vs.map((v) => (v.id === x.voce ? { ...v, usata: false } : v)));
    },
    [dec, regali, lettere, dai],
  );

  const colore = notte ? "text-crema" : "text-abete";
  const freccia = (verso: 1 | -1) => (
    <svg viewBox="0 0 24 24" className="size-9 fill-none stroke-current stroke-[2.6] drop-shadow-sm" strokeLinecap="round" strokeLinejoin="round"><path d={verso === 1 ? "M9 4l8 8-8 8" : "M15 4l-8 8 8 8"} /></svg>
  );

  return (
    <main className={`relative mx-auto h-[100dvh] w-full max-w-md overflow-clip transition-colors duration-500 ${notte ? "bg-[#0d1a11]" : "bg-feltro"}`} style={{ "--testata": "calc(env(safe-area-inset-top) + 80px)" } as React.CSSProperties}>
      {/* l'albero: 1,3 volte più grande di prima. Se in altezza non c'è posto (la stella deve restare sotto la testata) si ferma al massimo che ci sta;
          sta un po' più in basso: il vaso e il suolo finiscono dietro lo scatolone chiuso, i regali restano in vista */}
      <div className="absolute inset-x-0 top-0 bottom-[44px] flex items-end justify-center" onClick={() => sheet && !inVolo && setSheet(false)}>
        <AlberoGira adatta altezza="min(calc((100% - 186px) * 1.3), calc((100% - var(--testata) - 8px) / 0.955))" decorazioni={decorazioni} notte={notte} posti={inVolo} mie={mie} evidenziaMie={mieEvidenti} lettere={lettere} regali={regali} evidenzia={mira} onTocca={tocca} riduciMovimento={fermo} registraComandi={(c) => (comandi.current = c)} />
      </div>

      {/* in alto, come nello schizzo: indietro, la toppa con chi guarda l'albero (e quanti sono), il suono (è quello del sito, a destra) */}
      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5" style={{ paddingTop: "calc(env(safe-area-inset-top) + 24px)" }}>
        <Link href="/prove/albero" aria-label="Torna alla bozza" title="Torna alla bozza" className="tasto-tondo cucitura cliccabile stoffa-chiara">{Icone.indietro}</Link>
        <PillolaPresenti nomi={nomiPresenti} onClick={() => setPresenti(true)} />
        <span className="size-14" aria-hidden="true" />
      </header>
      {/* i tre conti, in colonna a sinistra sotto il tasto indietro */}
      <div className="absolute top-[100px] left-5 z-20 flex flex-col items-start gap-2">
        <Mini>Palline {n.palline}/{quotaP}</Mini>
        <Mini>Luci {n.luci}/{quotaF}</Mini>
        <Mini>Tinsel {n.tinsel}/{quotaF}</Mini>
        <button onClick={() => setProve(true)} className="cliccabile stoffa-chiara mt-1 min-h-11 rounded-full px-4 text-[15px]">Prove</button>
      </div>

      {/* a destra: evidenzia le mie cose (pennarello) e la luce */}
      <div className="absolute top-[96px] right-5 z-20 flex flex-col items-end gap-3">
        <button onClick={() => setMieEvidenti(!mieEvidenti)} aria-pressed={mieEvidenti} aria-label={mieEvidenti ? "Smetti di evidenziare le mie cose" : "Evidenzia le mie cose"} title="Evidenzia le mie cose" className={`tasto-tondo cucitura cliccabile ${mieEvidenti ? "stoffa-vermiglio" : "stoffa-chiara"}`}>
          <svg viewBox="0 0 24 24"><path d="M4 20l1.2-4.2L15.6 5.4a2 2 0 0 1 2.8 0l.2.2a2 2 0 0 1 0 2.8L8.2 18.8z" /><path d="M13.5 7.5l3 3" /><path d="M4 21h6" /></svg>
        </button>
        <button onClick={() => setNotte(!notte)} aria-pressed={notte} aria-label={notte ? "Accendi la luce" : "Spegni la luce: solo le luci dell'albero"} title={notte ? "Accendi la luce" : "Spegni la luce"} className="tasto-tondo cucitura cliccabile stoffa-chiara">
          {notte ? <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></svg> : <svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /></svg>}
        </button>
      </div>
      <BustaSporgente onClick={() => setScrivi(true)} />

      {/* girare l'albero: solo le frecce, senza tasto */}
      <button onClick={() => comandi.current?.ruota(-Math.PI / 4)} aria-label="Gira a sinistra" className={`absolute top-[46%] left-0 z-20 flex size-12 items-center justify-center ${colore}`}>{freccia(-1)}</button>
      <button onClick={() => comandi.current?.ruota(Math.PI / 4)} aria-label="Gira a destra" className={`absolute top-[46%] right-0 z-20 flex size-12 items-center justify-center ${colore}`}>{freccia(1)}</button>

      {avviso && <div role="status" className="pointer-events-none absolute inset-x-5 top-[84px] z-30 mx-auto w-fit max-w-[90%] rounded-full bg-crema px-4 py-2 text-center text-sm leading-snug text-abete shadow-[0_6px_16px_-6px_rgba(0,0,0,.6)]">{avviso}</div>}

      {/* lo scatolone: sbuca dal basso con la scritta sulla scatola; toccandolo si alza e la prima volta si taglia lo scotch */}
      <motion.section className="absolute inset-x-0 bottom-0 z-30 flex flex-col items-center px-3" animate={{ y: sheet ? 0 : "calc(100% - 64px)" }} transition={{ type: "spring", stiffness: 240, damping: 28 }} initial={false}>
        <div className="relative w-full pb-[calc(env(safe-area-inset-bottom)+6px)]" onClick={() => !sheet && setSheet(true)}>
          <Scatolone voci={voci} aperto={aperto} onApri={() => { setAperto(true); setPrimaVolta(true); }} onTrascina={trascina} onRegala={setFaRegalo} />
          {/* la scritta c'è solo finché lo scatolone è giù (sta scritta sul cartone); toccandolo scompare */}
          <button onClick={() => !inVolo && setSheet(true)} className="absolute top-[34px] left-7 z-30 flex h-6 items-center gap-2 font-titolo text-[18px] leading-none text-abete transition-opacity duration-200" aria-label="Il tuo scatolone: apri" style={{ opacity: sheet ? 0 : 1, pointerEvents: sheet ? "none" : "auto" }}>
            Il tuo scatolone
            <motion.svg viewBox="0 0 40 28" className="h-5 w-7 fill-none stroke-current stroke-[3]" strokeLinecap="round" strokeLinejoin="round" animate={fermo ? {} : { y: [0, -3, 0] }} transition={{ duration: 1.4, repeat: Infinity }}>
              <path d="M6 22L20 6l14 16" />
            </motion.svg>
          </button>
        </div>
      </motion.section>

      {/* chi sta guardando l'albero, e il saluto (uno al minuto) */}
      {/* nel body (fuori dalla pagina) così sta sopra a tutto, anche al tasto dell'audio */}
      {typeof document !== "undefined" && createPortal(<AnimatePresence>{ricevuto && <AvvisoSaluto key={ricevuto.n} chi={ricevuto.chi} onChiudi={chiudiSaluto} />}</AnimatePresence>, document.body)}
      <PopUp aperto={presenti} etichetta="titolo-presenti">
        <h2 id="titolo-presenti" className="font-titolo text-2xl leading-tight text-abete">Chi guarda l&apos;albero</h2>
        <p className="mt-1 text-[15px] leading-snug text-inchiostro/75">{nomiPresenti.length === 1 ? "Ci sei solo tu, per ora." : "Saluta: a lei o a lui arriva un avviso grande sullo schermo. Puoi salutare una persona al minuto."}</p>
        <ul className={`mt-4 flex max-h-[44dvh] flex-col gap-3 overflow-y-auto pr-1 ${NASCONDI_SCROLL}`}>
          {nomiPresenti.map((p) => (
            <li key={p} className="flex items-center gap-3">
              <motion.span key={`${p}-${trill?.chi === p ? trill.n : 0}`} animate={trill?.chi === p ? { rotate: [0, -14, 14, -10, 10, -5, 0], y: [0, -4, 0] } : {}} transition={{ duration: 0.6 }}><ToppaAvatar look={lookIniziale(p)} dimensione={48} nome={p} /></motion.span>
              <span className="min-w-0 flex-1 truncate text-[17px] text-abete">{p}{p === IO && " (tu)"}</span>
              {p !== IO && (
                <button onClick={() => saluta(p)} disabled={attesa > 0} className="cucitura cliccabile stoffa-chiara relative flex h-14 min-w-[104px] items-center justify-center rounded-full px-5 text-[17px] font-medium">
                  {attesa > 0 ? (trill?.chi === p ? `Salutato ✓` : `${attesa} s`) : "Saluta"}
                </button>
              )}
            </li>
          ))}
        </ul>
        {attesa > 0 && <p className="mt-3 text-center text-[14px] text-inchiostro/70">Potrai salutare di nuovo tra {attesa} secondi.</p>}
        <Tasto className="mt-4" onClick={() => setPresenti(false)}>Ho finito</Tasto>
      </PopUp>

      <PopUp aperto={primaVolta} etichetta="titolo-prima">
        <h2 id="titolo-prima" className="font-titolo text-2xl leading-tight text-abete">Lo scatolone</h2>
        <p className="mt-3 text-[16px] leading-snug text-inchiostro">Ti sembra vuoto? È perché sei povero e non hai i soldi per permetterti le decorazioni. Puoi risolvere giocando ai minigiochi.</p>
        <p className="mt-3 text-[16px] leading-snug text-inchiostro">Se invece è strapieno, significa che non hai avuto pietà nel giocare. Grande.</p>
        <Tasto className="mt-6" onClick={() => setPrimaVolta(false)}>Ho capito</Tasto>
      </PopUp>

      {/* sala prove: simulare quello che nel sito vero cambia da solo (nessuno di questi comandi esisterà) */}
      <PopUp aperto={prove} etichetta="titolo-prove">
        <h2 id="titolo-prove" className="font-titolo text-2xl leading-tight text-abete">Prove</h2>
        <div className={`mt-3 flex max-h-[58dvh] flex-col gap-4 overflow-y-auto pr-1 ${NASCONDI_SCROLL}`}>
          <section>
            <p className="font-medium text-abete">Palline nello scatolone: <b>{conti.palline}</b></p>
            <input type="range" min={0} max={92} value={conti.palline} onChange={(e) => cambiaConti({ palline: Number(e.target.value) })} className="h-11 w-full accent-vermiglio" aria-label="Quante palline" />
            <div className="flex flex-wrap gap-2">{[1, 2, 5, 14, 30, 60, 92].map((q) => <Chip key={q} attivo={conti.palline === q} onClick={() => cambiaConti({ palline: q })}>{q}</Chip>)}</div>
          </section>
          <section>
            <p className="font-medium text-abete">Luci nello scatolone</p>
            <div className="mt-1 flex gap-2">{[0, 1, 2, 3, 4].map((q) => <Chip key={q} attivo={conti.luci === q} onClick={() => cambiaConti({ luci: q })}>{q}</Chip>)}</div>
          </section>
          <section>
            <p className="font-medium text-abete">Tinsel nello scatolone</p>
            <div className="mt-1 flex gap-2">{[0, 1, 2, 3, 4].map((q) => <Chip key={q} attivo={conti.tinsel === q} onClick={() => cambiaConti({ tinsel: q })}>{q}</Chip>)}</div>
          </section>
          <section>
            <p className="font-medium text-abete">Dentro il regalo che scarti (quello per te sotto l&apos;albero)</p>
            <div className="mt-1 flex gap-2">{(["pallina", "luce", "tinsel"] as Tipo[]).map((q) => <Chip key={q} attivo={scartoTipo === q} onClick={() => setScartoTipo(q)}>{q === "pallina" ? "Pallina" : q === "luce" ? "Luci" : "Tinsel"}</Chip>)}</div>
          </section>
          <section>
            <p className="font-medium text-abete">Persone nel gruppo (cambia le quote)</p>
            <div className="mt-1 flex flex-wrap gap-2">{[5, 12, 20, 50].map((q) => <Chip key={q} attivo={persone === q} onClick={() => setPersone(q)}>{q}</Chip>)}</div>
          </section>
          <section>
            <p className="font-medium text-abete">Persone che guardano l&apos;albero ora: <b>{nPresenti}</b></p>
            <div className="mt-1 flex flex-wrap gap-2">{[1, 3, 5, 6, 8, 12, 25].map((q) => <Chip key={q} attivo={nPresenti === q} onClick={() => setNPresenti(q)}>{q}</Chip>)}</div>
          </section>
          <Tasto tipo="secondario" onClick={() => { const r = regali.find((x) => x.perMe); setProve(false); if (r) setTimeout(() => setApriR(r), 300); }}>Scarta il regalo per me</Tasto>
          <Tasto tipo="secondario" onClick={() => { setProve(false); setTimeout(() => setRicevuto((r) => ({ chi: TUTTI[1 + ((r?.n ?? 0) % 6)], n: (r?.n ?? 0) + 1 })), 300); }}>Simula un saluto ricevuto</Tasto>
        </div>
        <Tasto className="mt-4" onClick={() => setProve(false)}>Ho finito</Tasto>
      </PopUp>

      {/* una lettera sull'albero */}
      <PopUp aperto={scrivi} etichetta="titolo-lettera">
        <h2 id="titolo-lettera" className="font-titolo text-2xl leading-tight text-abete">Una lettera sull&apos;albero</h2>
        <p className="mt-1 text-[14px] leading-snug text-inchiostro/75">Una lettera per persona. Resta incastrata tra i rami con il suo nome e solo lui può leggerla.</p>
        <textarea value={testo} onChange={(e) => setTesto(e.target.value.slice(0, 150))} maxLength={150} className="campo-cucito mt-3 h-28 w-full p-3 text-inchiostro" placeholder="Scrivi qui…" />
        <p className="mt-1 text-right text-[13px] text-inchiostro/60">{testo.length}/150</p>
        <p className="mt-1 font-titolo text-lg text-abete">A chi?</p>
        <div className={`-mx-1 mt-1 flex gap-2 overflow-x-auto px-1 pb-1 ${NASCONDI_SCROLL}`}>
          {PERSONE_PROVA.filter((p) => p !== IO).map((p) => <button key={p} onClick={() => setACui(p)} aria-pressed={aCui === p} className={`flex w-14 flex-none flex-col items-center rounded-xl p-1 text-[12px] text-abete ${aCui === p ? "bg-senape" : ""}`}><ToppaAvatar look={lookIniziale(p)} dimensione={40} nome={p} />{p}</button>)}
        </div>
        <div className="mt-3 flex flex-col items-center gap-1">
          <Chip attivo={firmaL} onClick={() => setFirmaL(!firmaL)}>{firmaL ? `Firmata: da ${IO}` : "Firma con il mio nome"}</Chip>
          <span className="text-[13px] text-inchiostro/65">{firmaL ? "Chi la apre vedrà chi l'ha scritta" : "Senza: la lettera è anonima"}</span>
        </div>
        <Tasto className="mt-4" disabled={!aCui || !testo.trim()} onClick={() => { setLettere((l) => [...l, { id: `l${l.length + 9}`, per: aCui!, mia: true }]); setScrivi(false); dai(`Lettera incastrata tra i rami per ${aCui}.`); setACui(null); setTesto(""); setFirmaL(false); }}>Appendi all&apos;albero</Tasto>
        <Tasto tipo="secondario" className="mt-3" onClick={() => setScrivi(false)}>Dopo</Tasto>
      </PopUp>
      <PopUp aperto={!!leggi} etichetta="titolo-leggi">
        <h2 id="titolo-leggi" className="font-titolo text-2xl leading-tight text-abete">Una lettera per te</h2>
        <p className="mt-3 rounded-2xl bg-white/50 p-4 text-[16px] leading-snug text-inchiostro">«Quest&apos;anno mi hai fatto ridere più di tutti. Grazie del tuo albero storto. Buon Natale!»</p>
        <p className="mt-2 text-[13px] text-inchiostro/65">Non è firmata.</p>
        <Tasto className="mt-4" onClick={() => { setLettere((l) => l.filter((x) => x.id !== leggi?.id)); setLeggi(null); dai("La lettera è nel tuo profilo."); }}>La tengo con me</Tasto>
        <Tasto tipo="secondario" className="mt-3" onClick={() => setLeggi(null)}>La lascio sull&apos;albero</Tasto>
      </PopUp>

      {faRegalo && (
        <PreparaRegalo
          voce={faRegalo}
          regalabili={voci.filter((v) => v.doppione && !v.usata)}
          io={IO}
          persone={PERSONE_PROVA.filter((p) => p !== IO)}
          onChiudi={() => setFaRegalo(null)}
          onMetti={(r, voceScelta) => {
            setRegali((g) => [...g, r]);
            setVoci((vs) => vs.map((v) => (v.id === voceScelta.id ? { ...v, usata: true } : v)));
            setFaRegalo(null);
            dai(`Il regalo per ${r.per} è sotto l'albero.`);
          }}
        />
      )}
      {apriR && (
        <ApriRegalo
          r={apriR}
          voce={SCARTI[scartoTipo]}
          da={apriR.firma}
          onChiudi={() => setApriR(null)}
          onPrendi={() => {
            setRegali((g) => g.filter((x) => x.id !== apriR.id));
            setVoci((vs) => [...vs, { ...SCARTI[scartoTipo], id: `nuovo${vs.length}` }]);
            setApriR(null);
            dai("È nel tuo scatolone.");
          }}
        />
      )}
    </main>
  );
}
