"use client";

// Sala prove: la schermata dell'albero come sarà nel sito vero (niente viene salvato, gruppo inventato).
// L'albero occupa tutta la schermata; in alto, centrati, chi c'è e i conti; a destra i comandi; in basso sbuca
// lo scatolone (si tocca e si alza); dal bordo destro sbuca una busta per scrivere una lettera.
// Lettere incastrate tra i rami, regali sotto l'albero: tutti con la toppa col nome di chi li riceve.
import { motion } from "framer-motion";
import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import AlberoGira, { type Comandi, type Mira, type Toccato, type Tipo } from "@/components/albero/albero-gira";
import { ApriRegalo, PERSONE_PROVA, PreparaRegalo } from "@/components/albero/regalo";
import { Scatolone, VOCI_PROVA, type Voce } from "@/components/albero/scatolone";
import { ToppaAvatar, lookIniziale } from "@/components/avatar";
import { PopUp } from "@/components/pop-up";
import { Tasto, Icone } from "@/components/ui";
import { COLORI, FORME, POSTI, filiPerPersona, pallinePerPersona, type ColoreLuce, type ColoreTinsel, type Lettera, type Pallina, type Regalo } from "@/lib/albero";
import { useRiduciMovimento } from "@/lib/movimento";

type Messa<T> = { cosa: T; mia: boolean; voce?: string } | null;
const IO = "Marzia";
const PRESENTI = ["Anna", "Bruno", "Carla", "Dario", "Elisa"];
const NASCONDI_SCROLL = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
const VOCE_REGALO: Voce = { id: "x", tipo: "pallina", pallina: { forma: "fiocco", colore: "oro" } };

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

const Mini = ({ children }: { children: React.ReactNode }) => <span className="etichetta-stoffa bg-abete px-3 py-0.5 text-[12px] leading-snug text-crema">{children}</span>;

// l'interruttore della luce: uno switch con il sole e la luna
function Interruttore({ acceso, onChange, etichetta }: { acceso: boolean; onChange: (v: boolean) => void; etichetta: string }) {
  return (
    <button role="switch" aria-checked={acceso} aria-label={etichetta} onClick={() => onChange(!acceso)} className="relative h-11 w-[84px] flex-none rounded-full border-2 border-dashed border-[#c9b48a] shadow-[0_3px_0_#c9b48a]" style={{ background: acceso ? "#24304a" : "#fbf6ea", transition: "background 300ms" }}>
      <svg viewBox="0 0 24 24" className="absolute top-1/2 left-3 size-4 -translate-y-1/2 fill-none stroke-[#c9930c] stroke-2" strokeLinecap="round"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></svg>
      <svg viewBox="0 0 24 24" className="absolute top-1/2 right-3 size-4 -translate-y-1/2 fill-none stroke-[#c9d4ee] stroke-2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /></svg>
      <motion.span className="absolute top-1 left-1 size-8 rounded-full shadow-md" animate={{ x: acceso ? 40 : 0, backgroundColor: acceso ? "#f3e8cf" : "#e9a81c" }} transition={{ type: "spring", stiffness: 420, damping: 28 }} />
    </button>
  );
}

// la busta che sbuca dal bordo destro dello schermo: si tocca per scrivere una lettera
function BustaSporgente({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label="Scrivi una lettera sull'albero" className="absolute top-[40%] -right-5 z-20 block h-[52px] w-[76px] origin-right transition-transform duration-200 hover:-translate-x-1 active:-translate-x-2" style={{ transform: "rotate(-9deg)" }}>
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
  const [voci, setVoci] = useState<Voce[]>(VOCI_PROVA);
  const [mira, setMira] = useState<Mira | null>(null);
  const [avviso, setAvviso] = useState<string | null>(null);
  const [regali, setRegali] = useState<Regalo[]>(REGALI0);
  const [lettere, setLettere] = useState<Lettera[]>(LETTERE0);
  const [faRegalo, setFaRegalo] = useState<Voce | null>(null);
  const [apriR, setApriR] = useState<Regalo | null>(null);
  const [presenti, setPresenti] = useState(false);
  const [trill, setTrill] = useState<{ chi: string; n: number } | null>(null);
  const [scrivi, setScrivi] = useState(false);
  const [leggi, setLeggi] = useState<Lettera | null>(null);
  const [aCui, setACui] = useState<string | null>(null);
  const [testo, setTesto] = useState("");
  const [firmaL, setFirmaL] = useState(false);
  const comandi = useRef<Comandi | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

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
        if (r.perMe) setApriR(r);
        else dai(`Regalo per ${r.per}: solo ${r.per} può aprirlo.${r.mio ? " L'hai fatto tu." : ""}`);
        return;
      }
      if (m.tipo === "lettera") {
        const l = lettere[m.indice];
        if (!l) return;
        if (l.perMe) setLeggi(l);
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
    <main className={`relative mx-auto h-[100dvh] w-full max-w-md overflow-hidden transition-colors duration-500 ${notte ? "bg-[#0d1a11]" : "bg-feltro"}`}>
      {/* l'albero: tutta la schermata, dal cielo al vaso (le palline si vedono fino ai bordi) */}
      <div className="absolute inset-x-0 top-[36px] bottom-[96px] flex items-end justify-center">
        <AlberoGira adatta decorazioni={decorazioni} notte={notte} posti={inVolo} mie={mie} evidenziaMie={mieEvidenti} lettere={lettere} regali={regali} evidenzia={mira} onTocca={tocca} riduciMovimento={fermo} registraComandi={(c) => (comandi.current = c)} />
      </div>

      {/* in alto, tutto centrato: indietro a sinistra; la toppa dei presenti e sotto i tre conti ben distanziati */}
      <header className="absolute inset-x-0 top-0 z-20 flex flex-col items-center gap-4 px-3" style={{ paddingTop: "calc(env(safe-area-inset-top) + 12px)" }}>
        <div className="relative flex w-full justify-center">
          <Link href="/prove/albero" aria-label="Torna alla bozza" title="Torna alla bozza" className="tasto-tondo cucitura cliccabile stoffa-chiara absolute top-0 left-0">{Icone.indietro}</Link>
          <button onClick={() => setPresenti(true)} className="cucitura cliccabile stoffa-chiara relative flex h-14 items-center gap-2.5 rounded-full px-5" aria-label={`${PRESENTI.length} persone sull'albero: vedi chi c'è`}>
            <span className="flex">{PRESENTI.map((p, i) => <span key={p} className={`${i ? "-ml-2.5" : ""} rounded-full ring-2 ring-[#fbf6ea]`}><ToppaAvatar look={lookIniziale(p)} dimensione={28} nome={p} /></span>)}</span>
            <span className="text-[15px] font-medium">{PRESENTI.length} qui</span>
          </button>
        </div>
        <div className="flex justify-center gap-3">
          <Mini>Palline {n.palline}/{quotaP}</Mini>
          <Mini>Luci {n.luci}/{quotaF}</Mini>
          <Mini>Tinsel {n.tinsel}/{quotaF}</Mini>
        </div>
      </header>

      {/* a destra: evidenzia le mie cose (pennarello) e l'interruttore della luce; sotto la busta della lettera */}
      <div className="absolute top-[92px] right-3 z-20 flex flex-col items-end gap-3">
        <button onClick={() => setMieEvidenti(!mieEvidenti)} aria-pressed={mieEvidenti} aria-label={mieEvidenti ? "Smetti di evidenziare le mie cose" : "Evidenzia le mie cose"} title="Evidenzia le mie cose" className={`tasto-tondo cucitura cliccabile ${mieEvidenti ? "stoffa-vermiglio" : "stoffa-chiara"}`}>
          <svg viewBox="0 0 24 24"><path d="M4 20l1.2-4.2L15.6 5.4a2 2 0 0 1 2.8 0l.2.2a2 2 0 0 1 0 2.8L8.2 18.8z" /><path d="M13.5 7.5l3 3" /><path d="M4 21h6" /></svg>
        </button>
        <Interruttore acceso={notte} onChange={setNotte} etichetta="Spegni la luce: solo le luci dell'albero" />
      </div>
      <BustaSporgente onClick={() => setScrivi(true)} />

      {/* girare l'albero: solo le frecce, senza tasto */}
      <button onClick={() => comandi.current?.ruota(-Math.PI / 4)} aria-label="Gira a sinistra" className={`absolute top-[55%] left-0 z-20 flex size-12 items-center justify-center ${colore}`}>{freccia(-1)}</button>
      <button onClick={() => comandi.current?.ruota(Math.PI / 4)} aria-label="Gira a destra" className={`absolute top-[55%] right-0 z-20 flex size-12 items-center justify-center ${colore}`}>{freccia(1)}</button>

      {avviso && <div className="pointer-events-none absolute inset-x-3 top-[132px] z-30 rounded-2xl bg-abete px-4 py-2 text-center text-[14px] leading-snug text-crema shadow-lg">{avviso}</div>}

      {/* lo scatolone: sbuca dal basso con la scritta e una freccia; toccandolo si alza e la prima volta si taglia lo scotch */}
      <motion.section className="absolute inset-x-0 bottom-0 z-30 flex flex-col items-center" animate={{ y: sheet ? 0 : "calc(100% - 92px)" }} transition={{ type: "spring", stiffness: 240, damping: 28 }} initial={false}>
        <button onClick={() => !inVolo && setSheet(!sheet)} className={`flex h-9 items-center gap-2 font-titolo text-[18px] leading-none ${colore} ${notte ? "[text-shadow:0_0_6px_#0d1a11,0_0_3px_#0d1a11]" : "[text-shadow:0_0_6px_#f1e4c8,0_0_3px_#f1e4c8,0_0_2px_#f1e4c8]"}`} aria-expanded={sheet} aria-label="Il tuo scatolone: apri o chiudi">
          Il tuo scatolone
          {!sheet && (
            <motion.svg viewBox="0 0 40 28" className="h-7 w-10 fill-none stroke-current stroke-[2.4]" strokeLinecap="round" strokeLinejoin="round" animate={fermo ? {} : { y: [0, 4, 0] }} transition={{ duration: 1.4, repeat: Infinity }}>
              <path d="M4 4C16 2 28 8 31 20" /><path d="M24 17l7 5 3-8" />
            </motion.svg>
          )}
        </button>
        <div className="w-[300px] max-w-[86%] pb-[calc(env(safe-area-inset-bottom)+8px)]" onClick={() => !sheet && setSheet(true)}>
          <Scatolone voci={voci} aperto={aperto} onApri={() => setAperto(true)} onTrascina={trascina} onRegala={setFaRegalo} />
        </div>
      </motion.section>

      {/* chi c'è sull'albero, e il trill */}
      <PopUp aperto={presenti} etichetta="titolo-presenti">
        <h2 id="titolo-presenti" className="font-titolo text-2xl leading-tight text-abete">Chi c&apos;è sull&apos;albero</h2>
        <p className="mt-1 text-[15px] text-inchiostro/75">Fai un «trill»: la sua toppa trema e suona un campanellino.</p>
        <ul className="mt-4 flex flex-col gap-2">
          {PRESENTI.map((p) => (
            <li key={p} className="flex items-center gap-3">
              <motion.span key={`${p}-${trill?.chi === p ? trill.n : 0}`} animate={trill?.chi === p ? { rotate: [0, -14, 14, -10, 10, -5, 0], y: [0, -4, 0] } : {}} transition={{ duration: 0.6 }}><ToppaAvatar look={lookIniziale(p)} dimensione={48} nome={p} /></motion.span>
              <span className="flex-1 text-[17px] text-abete">{p}</span>
              <button onClick={() => setTrill((t) => ({ chi: p, n: (t?.chi === p ? t.n : 0) + 1 }))} className="cliccabile stoffa-chiara min-h-11 rounded-full px-4 text-[15px]">{trill?.chi === p ? "Trill! ✓" : "Trill"}</button>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[13px] text-inchiostro/70">
          <span>(solo prova) gruppo di</span>
          {[5, 12, 20, 50].map((q) => <button key={q} onClick={() => setPersone(q)} className={`min-h-9 min-w-9 rounded-full px-2.5 ${persone === q ? "bg-vermiglio text-crema" : "bg-abete/10 text-abete"}`}>{q}</button>)}
        </div>
        <Tasto className="mt-4" onClick={() => setPresenti(false)}>Ho finito</Tasto>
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
        <label className="mt-3 flex min-h-11 items-center gap-3 text-[15px] text-inchiostro">
          <input type="checkbox" checked={firmaL} onChange={(e) => setFirmaL(e.target.checked)} className="size-6 accent-vermiglio" />
          <span>Firma con il mio nome <span className="block text-[13px] text-inchiostro/65">{firmaL ? `Si leggerà: «da ${IO}»` : "Senza: la lettera è anonima"}</span></span>
        </label>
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
          io={IO}
          persone={PERSONE_PROVA.filter((p) => p !== IO)}
          onChiudi={() => setFaRegalo(null)}
          onMetti={(r) => {
            setRegali((g) => [...g, r]);
            setVoci((vs) => vs.map((v) => (v.id === faRegalo.id ? { ...v, usata: true } : v)));
            setFaRegalo(null);
            dai(`Il regalo per ${r.per} è sotto l'albero.`);
          }}
        />
      )}
      {apriR && (
        <ApriRegalo
          r={apriR}
          voce={VOCE_REGALO}
          da={apriR.firma}
          onChiudi={() => setApriR(null)}
          onPrendi={() => {
            setRegali((g) => g.filter((x) => x.id !== apriR.id));
            setVoci((vs) => [...vs, { id: `nuovo${vs.length}`, tipo: "pallina", pallina: { forma: "fiocco", colore: "oro" } }]);
            setApriR(null);
            dai("Fiocco di neve · oro è nel tuo scatolone.");
          }}
        />
      )}
    </main>
  );
}
