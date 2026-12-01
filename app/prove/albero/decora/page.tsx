"use client";

// Sala prove: la schermata dell'albero come sarà nel sito vero (niente viene salvato, gruppo inventato).
// L'albero occupa tutta la schermata; in alto chi c'è e i conti; a destra i comandi; in basso lo scatolone
// (si ripiega, e mentre trascini si abbassa da solo). Lettere appese ai rami, regali sotto l'albero.
import { motion } from "framer-motion";
import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import AlberoGira, { type Comandi, type Mira, type Toccato, type Tipo } from "@/components/albero/albero-gira";
import { ApriRegalo, PERSONE_PROVA, PreparaRegalo } from "@/components/albero/regalo";
import { Scatolone, VOCI_PROVA, nomeVoce, type Voce } from "@/components/albero/scatolone";
import { ToppaAvatar, lookIniziale } from "@/components/avatar";
import { PopUp } from "@/components/pop-up";
import { Tasto, TastoTondo, Icone } from "@/components/ui";
import { COLORI, FORME, POSTI, filiPerPersona, pallinePerPersona, type ColoreLuce, type ColoreTinsel, type Lettera, type Pallina, type Regalo } from "@/lib/albero";
import { useRiduciMovimento } from "@/lib/movimento";

type Messa<T> = { cosa: T; mia: boolean; voce?: string } | null;
const IO = "Marzia";
const PRESENTI = ["Anna", "Bruno", "Carla", "Dario", "Elisa"];

function iniziale() {
  const palline: Messa<Pallina>[] = Array.from({ length: POSTI }, (_, i) => (i % 3 === 0 || i % 7 === 2 ? { cosa: { forma: FORME[(i * 5) % 9], colore: COLORI[(i * 7) % 10] }, mia: false } : null));
  // qualche pallina già mia, così si vede come si riconoscono
  [1, 4, 8].forEach((i, k) => (palline[i] = { cosa: { forma: FORME[(k * 4 + 2) % 9], colore: COLORI[(k * 3 + 1) % 10] }, mia: true, voce: `gia${k}` }));
  const luci: Messa<ColoreLuce>[] = [{ cosa: "oro", mia: false }, null, { cosa: "bianco", mia: false }, null];
  const tinsel: Messa<ColoreTinsel>[] = [null, { cosa: "argento", mia: false }, null, null];
  return { palline, luci, tinsel };
}
const REGALI0: Regalo[] = [
  { id: "g1", per: "Bruno", carta: "abete", motivo: "pois", fiocco: "oro", etichetta: "crema" },
  { id: "g2", per: IO, perMe: true, carta: "rosa", motivo: "stelle", fiocco: "vermiglio", etichetta: "abete", firma: "Anna" },
  { id: "g3", per: "Carla", carta: "senape", motivo: "righe", fiocco: "abete", etichetta: "vermiglio" },
];
const LETTERE0: Lettera[] = [
  { id: "l1", per: "Bruno" },
  { id: "l2", per: IO, perMe: true },
  { id: "l3", per: "Elisa" },
  { id: "l4", per: "Anna", mia: true },
  { id: "l5", per: "Dario" },
];

const Mini = ({ children }: { children: React.ReactNode }) => <span className="etichetta-stoffa bg-abete px-2.5 py-0.5 text-[12px] leading-snug text-crema">{children}</span>;

export default function ProvaDecora() {
  const fermo = useRiduciMovimento() ?? false;
  const [persone, setPersone] = useState(12);
  const [notte, setNotte] = useState(false);
  const [mieEvidenti, setMieEvidenti] = useState(false);
  const [aperto, setAperto] = useState(false); // lo scatolone è stato aperto
  const [sheet, setSheet] = useState(true); // lo scatolone è tirato su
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
        if (r.perMe) setApriR(r);
        else dai(`Regalo per ${r.per}: solo ${r.per} può aprirlo.${r.mio ? " L'hai fatto tu." : ""}`);
        return;
      }
      if (m.tipo === "lettera") {
        const l = lettere[m.indice];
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

  const freccia = (verso: 1 | -1) => <svg viewBox="0 0 24 24"><path d={verso === 1 ? "M9 5l7 7-7 7" : "M15 5l-7 7 7 7"} /></svg>;
  const posti = inVolo; // i posti liberi si vedono solo mentre trascini quella cosa

  return (
    <main className={`relative mx-auto h-[100dvh] w-full max-w-md overflow-hidden transition-colors duration-500 ${notte ? "bg-[#0d1a11]" : "bg-feltro"}`}>
      {/* l'albero: tutta la schermata, dal cielo al vaso */}
      <div className="absolute inset-x-0 top-[112px] bottom-[64px] flex items-end justify-center">
        <AlberoGira adatta decorazioni={decorazioni} notte={notte} posti={posti} mie={mie} evidenziaMie={mieEvidenti} lettere={lettere} regali={regali} evidenzia={mira} onTocca={tocca} riduciMovimento={fermo} registraComandi={(c) => (comandi.current = c)} />
      </div>

      {/* in alto: indietro, chi c'è sull'albero, i conti piccoli */}
      <header className="absolute inset-x-0 top-0 z-20 flex flex-col gap-1.5 px-3 pr-[84px]" style={{ paddingTop: "calc(env(safe-area-inset-top) + 10px)" }}>
        <div className="flex items-center gap-2">
          <Link href="/prove/albero" aria-label="Torna alla bozza" title="Torna alla bozza" className="tasto-tondo cucitura cliccabile stoffa-chiara !size-11 !rounded-full">{Icone.indietro}</Link>
          <button onClick={() => setPresenti(true)} className="cliccabile stoffa-chiara flex min-h-11 items-center gap-2 rounded-full py-1 pr-3 pl-2" aria-label={`${PRESENTI.length} persone sull'albero: vedi chi c'è`}>
            <span className="flex">{PRESENTI.map((p, i) => <span key={p} className={`${i ? "-ml-2.5" : ""} rounded-full ring-2 ring-[#fbf6ea]`}><ToppaAvatar look={lookIniziale(p)} dimensione={28} nome={p} /></span>)}</span>
            <span className="text-[13px] font-medium">{PRESENTI.length} qui</span>
            <svg viewBox="0 0 24 24" className="size-4 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5 pl-1">
          <Mini>Palline {n.palline}/{quotaP}</Mini>
          <Mini>Luci {n.luci}/{quotaF}</Mini>
          <Mini>Tinsel {n.tinsel}/{quotaF}</Mini>
        </div>
      </header>

      {/* a destra: i comandi */}
      <div className="absolute top-[112px] right-3 z-20 flex flex-col gap-2">
        <TastoTondo etichetta="Scrivi una lettera" onClick={() => setScrivi(true)} icona={<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 8l9 6 9-6" /></svg>} />
        <TastoTondo etichetta={mieEvidenti ? "Smetti di evidenziare le mie cose" : "Evidenzia le mie cose"} onClick={() => setMieEvidenti(!mieEvidenti)} className={mieEvidenti ? "!bg-senape !text-inchiostro" : ""} icona={<svg viewBox="0 0 24 24"><path d="M12 3l2.4 5.6 6 .5-4.6 4 1.4 5.9L12 15l-5.2 3 1.4-5.9-4.600-4 6-.5z" /></svg>} />
        <TastoTondo etichetta={notte ? "Accendi la luce" : "Spegni la luce"} onClick={() => setNotte(!notte)} icona={notte ? <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></svg> : <svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /></svg>} />
      </div>
      <div className="absolute top-1/2 left-2 z-20 translate-y-8"><TastoTondo etichetta="Gira a sinistra" onClick={() => comandi.current?.ruota(-Math.PI / 4)} icona={freccia(-1)} /></div>
      <div className="absolute top-1/2 right-2 z-20 translate-y-8"><TastoTondo etichetta="Gira a destra" onClick={() => comandi.current?.ruota(Math.PI / 4)} icona={freccia(1)} /></div>
      
      {avviso && <div className="pointer-events-none absolute inset-x-3 top-[120px] z-30 rounded-2xl bg-abete px-4 py-2 text-center text-[14px] leading-snug text-crema shadow-lg">{avviso}</div>}

      {/* lo scatolone, in basso: si tira su e si ripiega; mentre trascini si abbassa da solo */}
      <motion.section className="absolute inset-x-0 bottom-0 z-30 rounded-t-[28px] bg-abete-scuro px-4 pb-[calc(env(safe-area-inset-bottom)+10px)] shadow-[0_-8px_24px_rgba(0,0,0,.35)]" animate={{ y: sheet ? 0 : "calc(100% - 64px)" }} transition={{ type: "spring", stiffness: 260, damping: 30 }} initial={false}>
        <button onClick={() => !inVolo && setSheet(!sheet)} className="flex h-[64px] w-full items-center justify-between gap-3 text-crema" aria-expanded={sheet} aria-label="Il tuo scatolone: apri o chiudi">
          <span className="flex items-center gap-2 text-left"><span className="font-titolo text-[18px] leading-none">Il tuo scatolone</span><span className="text-[12px] text-crema/70">{voci.filter((v) => !v.usata).length} cose</span></span>
          <span className="flex size-11 items-center justify-center rounded-full bg-crema/15"><svg viewBox="0 0 24 24" className={`size-5 fill-none stroke-current stroke-2 transition-transform ${sheet ? "rotate-180" : ""}`} strokeLinecap="round" strokeLinejoin="round"><path d="M6 15l6-6 6 6" /></svg></span>
        </button>
        <div className="mx-auto w-full max-w-[300px] pb-1"><Scatolone voci={voci} aperto={aperto} onApri={() => setAperto(true)} onTrascina={trascina} onRegala={setFaRegalo} /></div>
        <div className="flex items-center justify-center gap-1.5 pt-1 pb-0.5 text-[12px] text-crema/75">
          <span>Gruppo di</span>
          {[5, 12, 20, 50].map((q) => <button key={q} onClick={() => setPersone(q)} className={`min-h-9 min-w-9 rounded-full px-2.5 ${persone === q ? "bg-vermiglio text-crema" : "bg-crema/15 text-crema"}`}>{q}</button>)}
          <span>persone</span>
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
        <Tasto className="mt-5" onClick={() => setPresenti(false)}>Ho finito</Tasto>
      </PopUp>

      {/* scrivi una lettera */}
      <PopUp aperto={scrivi} etichetta="titolo-lettera">
        <h2 id="titolo-lettera" className="font-titolo text-2xl leading-tight text-abete">Una lettera per l&apos;albero</h2>
        <p className="mt-1 text-[14px] leading-snug text-inchiostro/75">Una lettera per persona. Resta appesa all&apos;albero con il suo nome sopra e solo lui può aprirla. Sei anonimo, a meno che non scrivi il tuo nome.</p>
        <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
          {PERSONE_PROVA.filter((p) => p !== IO).map((p) => <button key={p} onClick={() => setACui(p)} aria-pressed={aCui === p} className={`flex w-14 flex-none flex-col items-center rounded-xl p-1 text-[12px] text-abete ${aCui === p ? "bg-senape" : ""}`}><ToppaAvatar look={lookIniziale(p)} dimensione={40} nome={p} />{p}</button>)}
        </div>
        <textarea className="campo-cucito mt-2 h-24 w-full p-3 text-inchiostro" placeholder="Scrivi qui…" maxLength={300} />
        <Tasto className="mt-4" disabled={!aCui} onClick={() => { setLettere((l) => [...l, { id: `l${l.length + 9}`, per: aCui!, mia: true }]); setScrivi(false); dai(`Lettera appesa all'albero per ${aCui}.`); setACui(null); }}>Appendi all&apos;albero</Tasto>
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
      {apriR && <ApriRegalo r={apriR} voce={{ id: "x", tipo: "pallina", pallina: { forma: "fiocco", colore: "oro" } }} da={apriR.firma} onChiudi={() => setApriR(null)} onPrendi={() => { setRegali((g) => g.filter((x) => x.id !== apriR.id)); setVoci((vs) => [...vs, { id: `nuovo${Date.now()}`, tipo: "pallina", pallina: { forma: "fiocco", colore: "oro" } }]); setApriR(null); dai(`${nomeVoce({ id: "x", tipo: "pallina", pallina: { forma: "fiocco", colore: "oro" } })} è nel tuo scatolone.`); }} />}
    </main>
  );
}
