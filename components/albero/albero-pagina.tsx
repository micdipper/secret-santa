"use client";

// La pagina vera dell'albero del gruppo: i dati arrivano da `get_albero` (una chiamata sola) e ogni azione
// passa da una funzione del database, che controlla tutto (quote, posti, doppioni, segreti).
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AlberoGira, { type Comandi, type Mira, type Toccato, type Tipo } from "@/components/albero/albero-gira";
import { AvvisoSaluto, BustaSporgente, Mini, PillolaPresenti } from "@/components/albero/elementi-pagina";
import { ApriRegalo, PreparaRegalo } from "@/components/albero/regalo";
import { ADestinatario, NASCONDI_SCROLL, SceltaFirma } from "@/components/albero/scelte-regalo";
import { Scatolone, regalabili, voceDaChiave, type Voce } from "@/components/albero/scatolone";
import { SfondoBaita } from "@/components/albero/sfondo-baita";
import { ToppaAvatar, type Look } from "@/components/avatar";
import { PopUp } from "@/components/pop-up";
import { Tasto, Icone } from "@/components/ui";
import { POSTI, LUCI, TINSEL, pianiDa, type ColoreLuce, type ColoreTinsel, type Lettera, type Pallina, type Regalo } from "@/lib/albero";
import { usePresenzaAlbero, ATTESA_SALUTO_MS } from "@/lib/albero-presenza";
import { useBloccaScorrimento } from "@/lib/blocca-scorrimento";
import { useRiduciMovimento } from "@/lib/movimento";
import { clientSoloBrowser } from "@/lib/supabase/client";

export type Persona = { id: string; nome: string; look: Look | null };

type Dati = {
  albero: { sbloccato: boolean; crescita: number; finito: boolean; annaffiate_oggi: number; quota: { palline: number; luci: number; tinsel: number } };
  mancano: string[];
  miei: { id: string; chiave: string; posto: number | null }[];
  appesi: { tipo: "p" | "l" | "t"; posto: number; chiave: string; mio: boolean }[];
  regali: { id: string; per: string; per_me: boolean; mio: boolean; carta: Regalo["carta"]; motivo: Regalo["motivo"]; fiocco: Regalo["fiocco"]; etichetta: Regalo["etichetta"]; punti: string; firma: string | null }[];
  lettere: { id: string; per: string; per_me: boolean; mia: boolean }[];
  lettere_tenute: { id: string; testo: string; da: string | null }[];
};
type Messa<T> = { cosa: T; mia: boolean; voce?: string } | null;
type Dono = { gioco: number; posizione: number; oggetti: string[]; bonus: number };

const oraDiAdesso = () => Date.now(); // chiamata solo al tocco di un tasto, mai durante il disegno

export default function AlberoPagina({ groupId, nomeGruppo, io, persone }: { groupId: string; nomeGruppo: string; io: string; persone: Persona[] }) {
  useBloccaScorrimento();
  const fermo = useRiduciMovimento() ?? false;
  const [dati, setDati] = useState<Dati | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [notte, setNotte] = useState(false);
  const [mieEvidenti, setMieEvidenti] = useState(false);
  const [aperto, setAperto] = useState(false); // lo scotch dello scatolone è stato tagliato
  const [sheet, setSheet] = useState(false);
  const [inVolo, setInVolo] = useState<Tipo | null>(null);
  const [mira, setMira] = useState<Mira | null>(null);
  const [avviso, setAvviso] = useState<string | null>(null);
  const [presentiAperto, setPresentiAperto] = useState(false);
  const [faRegalo, setFaRegalo] = useState<Voce | null>(null);
  const [apriR, setApriR] = useState<{ r: Regalo; voce: Voce; da?: string } | null>(null);
  const [scrivi, setScrivi] = useState(false);
  const [leggi, setLeggi] = useState<{ id: string; testo: string; da: string | null } | null>(null);
  const [tenute, setTenute] = useState(false);
  const [aCui, setACui] = useState<string | null>(null);
  const [testo, setTesto] = useState("");
  const [firmaL, setFirmaL] = useState(false);
  const [doni, setDoni] = useState<Dono[]>([]);
  const [occupato, setOccupato] = useState(false);
  const [prossimi, setProssimi] = useState<Record<string, number>>({}); // per ognuno: quando posso salutarlo di nuovo (ms)
  const [adesso, setAdesso] = useState(0);
  const [trill, setTrill] = useState<{ chi: string; n: number } | null>(null);
  const comandi = useRef<Comandi | null>(null);
  const inCorsoRef = useRef(false); // una sola azione alla volta (lo stato `occupato` arriva troppo tardi per due tocchi ravvicinati)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { presenti, saluto, chiudi, manda } = usePresenzaAlbero(groupId, io, !!dati?.albero.sbloccato);

  const persona = useCallback((id: string) => persone.find((p) => p.id === id), [persone]);
  const nome = (id: string) => persona(id)?.nome ?? "";
  const nomeIo = nome(io);
  const idDi = (nomeP: string) => persone.find((p) => p.nome === nomeP)?.id ?? null;

  const dai = useCallback((t: string) => {
    setAvviso(t);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setAvviso(null), 3200);
  }, []);

  const carica = useCallback(async () => {
    const supabase = clientSoloBrowser();
    const { data, error } = await supabase.rpc("get_albero", { p_group: groupId });
    if (error) {
      setErrore("Non riesco ad aprire l'albero. Riprova tra poco.");
      return null;
    }
    setDati(data as Dati);
    return data as Dati;
  }, [groupId]);

  // all'apertura: l'albero e i doni dei giochi chiusi (la riscossione è nel database, qui si mostra solo cosa è arrivato)
  useEffect(() => {
    let vivo = true;
    (async () => {
      // i doni si riscuotono solo ad albero sbloccato: a pagina bloccata il pop-up non c'è e la persona non li vedrebbe
      const d = await carica();
      if (!vivo || !d?.albero.sbloccato) return;
      const { data: nuovi } = await clientSoloBrowser().rpc("riscuoti_tutti_doni", { p_group: groupId });
      if (vivo && Array.isArray(nuovi) && nuovi.length) {
        setDoni(nuovi as Dono[]);
        await carica();
      }
    })();
    return () => {
      vivo = false;
    };
  }, [groupId, carica]);

  // i conti alla rovescia dei saluti girano solo finché ce n'è qualcuno in corso
  // (il conto si vede solo nel pop-up dei presenti: gira solo lì, e basta un tick al secondo)
  const inCorso = presentiAperto && Object.values(prossimi).some((t) => t > adesso);
  useEffect(() => {
    if (!inCorso) return;
    const t = setInterval(() => setAdesso(Date.now()), 1000);
    return () => clearInterval(t);
  }, [inCorso]);
  const attesa = (chi: string) => Math.max(0, Math.ceil(((prossimi[chi] ?? 0) - adesso) / 1000));
  const salutaPersona = (chi: string) => {
    const ora = oraDiAdesso();
    if (ora < (prossimi[chi] ?? 0)) return;
    setAdesso(ora);
    setProssimi((m) => ({ ...m, [chi]: ora + ATTESA_SALUTO_MS }));
    setTrill((t) => ({ chi, n: (t?.chi === chi ? t.n : 0) + 1 }));
    manda(chi);
  };

  // dal database a quello che sa disegnare l'albero
  const vista = useMemo(() => {
    if (!dati) return null;
    const palline: Messa<Pallina>[] = Array.from({ length: POSTI }, () => null);
    const luci: Messa<ColoreLuce>[] = Array.from({ length: LUCI }, () => null);
    const tinsel: Messa<ColoreTinsel>[] = Array.from({ length: TINSEL }, () => null);
    for (const a of dati.appesi) {
      const mio = dati.miei.find((o) => o.posto === a.posto && o.chiave === a.chiave && a.chiave[0] === a.tipo);
      const v = voceDaChiave(mio?.id ?? "", a.chiave);
      if (a.tipo === "p") palline[a.posto] = { cosa: v.pallina!, mia: a.mio, voce: mio?.id };
      else if (a.tipo === "l") luci[a.posto] = { cosa: v.luce!, mia: a.mio, voce: mio?.id };
      else tinsel[a.posto] = { cosa: v.tinsel!, mia: a.mio, voce: mio?.id };
    }
    const voci = dati.miei.map((o) => voceDaChiave(o.id, o.chiave, o.posto !== null));
    const regali: Regalo[] = dati.regali.map((r) => ({ id: r.id, per: r.per, perMe: r.per_me, mio: r.mio, carta: r.carta, motivo: r.motivo, fiocco: r.fiocco, etichetta: r.etichetta, punti: r.punti, firma: r.firma ?? undefined }));
    const lettere: Lettera[] = dati.lettere.map((l) => ({ id: l.id, per: l.per, perMe: l.per_me, mia: l.mia }));
    return { palline, luci, tinsel, voci, regali, lettere };
  }, [dati]);

  const decorazioni = useMemo(() => (vista ? { palline: vista.palline.map((x) => x?.cosa ?? null), luci: vista.luci.map((x) => x?.cosa ?? null), tinsel: vista.tinsel.map((x) => x?.cosa ?? null) } : undefined), [vista]);
  const mie = useMemo(() => (vista ? { palline: vista.palline.map((x) => !!x?.mia), luci: vista.luci.map((x) => !!x?.mia), tinsel: vista.tinsel.map((x) => !!x?.mia) } : undefined), [vista]);

  // eseguo una funzione del database; se dice di no, mostro il suo messaggio (è già in italiano e chiaro)
  const esegui = async (funzione: string, args: Record<string, unknown>) => {
    if (inCorsoRef.current) {
      dai("Un attimo, sto finendo l'azione di prima.");
      return null;
    }
    inCorsoRef.current = true;
    setOccupato(true);
    const { data, error } = await clientSoloBrowser().rpc(funzione, args);
    inCorsoRef.current = false;
    setOccupato(false);
    if (error) {
      dai(error.message);
      await carica();
      return null;
    }
    return { data };
  };

  const quota = dati?.albero.quota;
  const finito = !!dati?.albero.finito;
  const posa = async (v: Voce, indice: number) => {
    const r = await esegui("appendi_oggetto", { p_group: groupId, p_oggetto: v.id, p_posto: indice });
    if (r) await carica();
  };
  const trascina = (fase: "inizia" | "muove" | "fine", v: Voce, x: number, y: number) => {
    if (fase === "inizia") {
      setInVolo(v.tipo);
      setSheet(false);
    }
    const indice = comandi.current?.trova(v.tipo, x, y) ?? null;
    if (fase === "fine") {
      setMira(null);
      setInVolo(null);
      setSheet(true);
      if (indice !== null) void posa(v, indice);
    } else setMira((prima) => (indice === null ? null : prima?.tipo === v.tipo && prima.indice === indice ? prima : { tipo: v.tipo, indice })); // stesso posto = niente ridisegno
  };

  const apriRegalo = async (r: Regalo) => {
    const res = await esegui("apri_regalo", { p_regalo: r.id });
    if (!res) return;
    const { chiave, da } = res.data as { chiave: string; da: string | null };
    setApriR({ r, voce: voceDaChiave("x", chiave), da: da ?? undefined });
  };
  const leggiLettera = async (l: Lettera) => {
    const res = await esegui("leggi_lettera", { p_lettera: l.id });
    if (res) setLeggi({ id: l.id, ...(res.data as { testo: string; da: string | null }) });
  };

  const tocca = (m: Toccato) => {
      if (!vista) return;
      if (m.tipo === "regalo") {
        const r = vista.regali[m.indice];
        if (!r) return;
        if (r.perMe) setTimeout(() => void apriRegalo(r), 350); // dopo il tocco: così il «clic fantasma» non finisce sulla schermata appena aperta
        else dai(`Regalo per ${r.per}: solo ${r.per} può aprirlo.${r.mio ? " L'hai fatto tu." : ""}`);
        return;
      }
      if (m.tipo === "lettera") {
        const l = vista.lettere[m.indice];
        if (!l) return;
        if (l.perMe) setTimeout(() => void leggiLettera(l), 350);
        else dai(`Lettera per ${l.per}: solo ${l.per} può leggerla.${l.mia ? " L'hai scritta tu." : ""}`);
        return;
      }
      const lista = m.tipo === "pallina" ? vista.palline : m.tipo === "luce" ? vista.luci : vista.tinsel;
      const x = lista[m.indice];
      if (!x) return;
      if (!x.mia || !x.voce) {
        dai("Questa l'ha messa qualcun altro: se la vuoi libera, puoi chiedergli con una lettera.");
        return;
      }
      void esegui("togli_oggetto", { p_oggetto: x.voce }).then((r) => r && carica());
  };

  const annaffia = async () => {
    const r = await esegui("annaffia", { p_group: groupId });
    if (r) {
      const { finito: f, annaffiate_oggi: n } = r.data as { finito: boolean; annaffiate_oggi: number };
      dai(f ? "L'albero è cresciuto!" : n >= 2 ? "Fatto! Per oggi hai finito, torna domani." : "Glu glu! Una seconda annaffiata la puoi fare oggi.");
      await carica();
    }
  };

  if (errore) return <main className="mx-auto flex min-h-[100dvh] w-full max-w-md items-center justify-center bg-feltro px-6 text-center text-crema">{errore}</main>;
  if (!dati || !vista || !quota) return <main className="mx-auto min-h-[100dvh] w-full max-w-md bg-feltro" aria-busy="true" />;

  const { albero } = dati;
  const piani = pianiDa(albero);
  const n = { palline: mie!.palline.filter(Boolean).length, luci: mie!.luci.filter(Boolean).length, tinsel: mie!.tinsel.filter(Boolean).length };
  const tuttiPresenti = presenti.map((id) => persona(id)).filter(Boolean) as Persona[];
  const nomiPresenti = tuttiPresenti.map((p) => p.nome);
  const lookDi = (nomeP: string) => persone.find((p) => p.nome === nomeP)?.look ?? null;
  const colore = notte ? "text-crema" : "text-abete";
  const freccia = (verso: 1 | -1) => (
    <svg viewBox="0 0 24 24" className="size-9 fill-none stroke-current stroke-[2.6] drop-shadow-sm" strokeLinecap="round" strokeLinejoin="round"><path d={verso === 1 ? "M9 4l8 8-8 8" : "M15 4l-8 8 8 8"} /></svg>
  );
  const altriMembri = persone.filter((p) => p.id !== io);
  const annaffiateRimaste = Math.max(0, 2 - albero.annaffiate_oggi);

  // ---- l'albero non è ancora sbloccato: si aspetta che tutti abbiano fatto sondaggio e bacheca
  if (!albero.sbloccato) {
    return (
      <main className="relative mx-auto flex min-h-[100dvh] w-full max-w-md flex-col overflow-clip bg-feltro px-5 pb-10 text-crema" style={{ paddingTop: "calc(env(safe-area-inset-top) + 24px)" }}>
        <SfondoBaita notte={false} />
        <Link href={`/gruppo/${groupId}`} aria-label={`Torna a ${nomeGruppo}`} className="tasto-tondo cucitura cliccabile stoffa-chiara relative">{Icone.indietro}</Link>
        <div className="feltro relative mt-6 p-6 text-inchiostro">
          <h1 className="font-titolo text-2xl leading-tight text-abete">Una piantina…</h1>
          <p className="mt-3 text-[16px] leading-snug">Qui c&apos;è un vasetto con una piantina. Chissà cosa diventerà! Si sveglia quando ci sono tutti nel gruppo (o dopo l&apos;estrazione) e ognuno ha fatto il sondaggio e attaccato qualcosa alla bacheca.</p>
          {dati.mancano.length > 0 && <p className="mt-3 text-[16px] leading-snug">Ci manca: <b>{dati.mancano.join(", ")}</b>.</p>}
        </div>
      </main>
    );
  }

  return (
    <main className={`relative mx-auto h-[100dvh] w-full max-w-md overflow-clip transition-colors duration-500 ${notte ? "bg-[#0d1a11]" : "bg-feltro"}`} style={{ "--testata": "calc(env(safe-area-inset-top) + 80px)" } as React.CSSProperties}>
      <SfondoBaita notte={notte} />

      <div className={`absolute inset-x-0 top-0 flex items-end justify-center ${finito ? "bottom-[104px]" : "bottom-24"}`} onClick={() => sheet && !inVolo && setSheet(false)}>
        <AlberoGira adatta altezza="min(calc((100dvh - 230px) * 1.2), calc((100% - var(--testata) - 8px) / 0.955), calc(100vw * 1.32))" piani={piani} decorazioni={finito ? decorazioni : undefined} notte={notte} posti={inVolo} mie={mie} evidenziaMie={mieEvidenti} lettere={finito ? vista.lettere : undefined} regali={finito ? vista.regali : undefined} evidenzia={mira} onTocca={tocca} riduciMovimento={fermo} registraComandi={(c) => (comandi.current = c)} />
      </div>

      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5" style={{ paddingTop: "calc(env(safe-area-inset-top) + 24px)" }}>
        <Link href={`/gruppo/${groupId}`} aria-label={`Torna a ${nomeGruppo}`} className="tasto-tondo cucitura cliccabile stoffa-chiara">{Icone.indietro}</Link>
        <PillolaPresenti nomi={nomiPresenti} look={lookDi} onClick={() => setPresentiAperto(true)} />
        <span className="size-14" aria-hidden="true" />
      </header>

      {finito && (
        <div className="absolute top-[100px] left-5 z-20 flex flex-col items-start gap-2">
          <Mini>Palline {n.palline}/{quota.palline}</Mini>
          <Mini>Luci {n.luci}/{quota.luci}</Mini>
          <Mini>Tinsel {n.tinsel}/{quota.tinsel}</Mini>
          {dati.lettere_tenute.length > 0 && <button onClick={() => setTenute(true)} className="cliccabile stoffa-chiara mt-1 min-h-11 rounded-full px-5 font-titolo text-[18px]">Le mie lettere</button>}
        </div>
      )}

      {finito && (
        <div className="absolute top-[96px] right-5 z-20 flex flex-col items-end gap-3">
          <button onClick={() => setMieEvidenti(!mieEvidenti)} aria-pressed={mieEvidenti} aria-label={mieEvidenti ? "Smetti di evidenziare le mie cose" : "Evidenzia le mie cose"} className={`tasto-tondo cucitura cliccabile ${mieEvidenti ? "stoffa-vermiglio" : "stoffa-chiara"}`}>
            <svg viewBox="0 0 24 24"><path d="M4 20l1.2-4.2L15.6 5.4a2 2 0 0 1 2.8 0l.2.2a2 2 0 0 1 0 2.8L8.2 18.8z" /><path d="M13.5 7.5l3 3" /><path d="M4 21h6" /></svg>
          </button>
          <button onClick={() => setNotte(!notte)} aria-pressed={notte} aria-label={notte ? "Accendi la luce" : "Spegni la luce: solo le luci dell'albero"} className="tasto-tondo cucitura cliccabile stoffa-chiara">
            {notte ? <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></svg> : <svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /></svg>}
          </button>
        </div>
      )}
      {finito && <BustaSporgente onClick={() => setScrivi(true)} />}

      <button onClick={() => comandi.current?.ruota(-Math.PI / 4)} aria-label="Gira a sinistra" className={`absolute top-[46%] left-0 z-20 flex size-12 items-center justify-center ${colore}`}>{freccia(-1)}</button>
      <button onClick={() => comandi.current?.ruota(Math.PI / 4)} aria-label="Gira a destra" className={`absolute top-[46%] right-0 z-20 flex size-12 items-center justify-center ${colore}`}>{freccia(1)}</button>

      {avviso && <div role="status" className="pointer-events-none absolute inset-x-5 top-[84px] z-30 mx-auto w-fit max-w-[90%] rounded-full bg-crema px-4 py-2 text-center text-sm leading-snug text-abete shadow-[0_6px_16px_-6px_rgba(0,0,0,.6)]">{avviso}</div>}

      {/* mentre cresce: il tasto per annaffiare */}
      {!finito && (
        <section className="absolute inset-x-0 bottom-0 z-30 px-5" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 16px)" }}>
          <p className="mb-2 text-center text-[14px] text-crema [text-shadow:0_1px_3px_rgba(0,0,0,.6)]">{annaffiateRimaste > 0 ? `Oggi puoi annaffiarla ancora ${annaffiateRimaste === 1 ? "1 volta" : "2 volte"}.` : "Per oggi l'hai annaffiata abbastanza: torna domani."}</p>
          <Tasto onClick={annaffia} disabled={annaffiateRimaste === 0 || occupato}>Annaffia</Tasto>
        </section>
      )}

      {/* lo scatolone, quando l'albero è cresciuto */}
      {finito && (
        <motion.section className="absolute inset-x-0 bottom-0 z-30 flex flex-col items-center px-3" animate={{ y: sheet ? 0 : "calc(100% - 96px)" }} transition={{ type: "spring", stiffness: 240, damping: 28 }} initial={false}>
          <button onClick={() => !inVolo && setSheet(true)} className={`mr-auto ml-3 flex h-10 items-center gap-2 font-titolo text-[18px] leading-none transition-opacity duration-200 ${notte ? "text-crema [text-shadow:0_0_6px_#0d1a11,0_0_3px_#0d1a11]" : "text-abete [text-shadow:0_0_6px_#f1e4c8,0_0_3px_#f1e4c8,0_0_2px_#f1e4c8]"}`} aria-label="Il tuo scatolone: apri" style={{ opacity: sheet ? 0 : 1, pointerEvents: sheet ? "none" : "auto" }}>
            Il tuo scatolone
            <motion.svg viewBox="0 0 40 28" className="h-7 w-10 fill-none stroke-current stroke-[2.4]" strokeLinecap="round" strokeLinejoin="round" animate={fermo ? {} : { y: [0, 4, 0] }} transition={{ duration: 1.4, repeat: Infinity }}>
              <path d="M4 4C16 2 28 8 31 20" /><path d="M24 17l7 5 3-8" />
            </motion.svg>
          </button>
          <div className="w-full pb-[calc(env(safe-area-inset-bottom)+6px)]" onClick={() => !sheet && setSheet(true)}>
            <Scatolone voci={vista.voci} aperto={aperto} onApri={() => setAperto(true)} onTrascina={trascina} onRegala={setFaRegalo} />
          </div>
        </motion.section>
      )}

      {/* chi sta guardando l'albero, e il saluto (uno al minuto) */}
      {typeof document !== "undefined" && createPortal(<AnimatePresence>{saluto && <AvvisoSaluto key={saluto.n} chi={nome(saluto.da) || "Qualcuno"} look={persona(saluto.da)?.look ?? null} onChiudi={chiudi} />}</AnimatePresence>, document.body)}
      <PopUp aperto={presentiAperto} etichetta="titolo-presenti">
        <h2 id="titolo-presenti" className="font-titolo text-2xl leading-tight text-abete">Chi guarda l&apos;albero</h2>
        <p className="mt-4 text-[16px] leading-snug text-inchiostro/80">Tocca «Saluta»: a lei o a lui arriva un avviso grande. Puoi salutare ognuno una volta al minuto.</p>
        <ul className={`sfuma-v -mx-6 mt-2 flex max-h-[42dvh] flex-col gap-3 overflow-y-auto px-6 pt-5 pb-9 ${NASCONDI_SCROLL}`}>
          {tuttiPresenti.map((p) => (
            <li key={p.id} className="flex items-center gap-3">
              <motion.span key={`${p.id}-${trill?.chi === p.id ? trill.n : 0}`} animate={trill?.chi === p.id ? { rotate: [0, -14, 14, -10, 10, -5, 0], y: [0, -4, 0] } : {}} transition={{ duration: 0.6 }}><ToppaAvatar look={p.look} dimensione={48} nome={p.nome} /></motion.span>
              <span className="min-w-0 flex-1 truncate text-[16px] text-abete">{p.nome}{p.id === io && " (tu)"}</span>
              {p.id !== io && (
                <button onClick={() => salutaPersona(p.id)} disabled={attesa(p.id) > 0} className="cucitura cliccabile stoffa-chiara relative flex h-14 w-[112px] flex-none items-center justify-center rounded-full font-titolo text-[18px]">
                  <span className="relative">{attesa(p.id) > 0 ? `${attesa(p.id)} s` : "Saluta"}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
        <Tasto onClick={() => setPresentiAperto(false)}>Ho finito</Tasto>
      </PopUp>

      {/* doni arrivati dai giochi chiusi */}
      <PopUp aperto={doni.length > 0} etichetta="titolo-doni">
        <h2 id="titolo-doni" className="font-titolo text-2xl leading-tight text-abete">Hai ricevuto qualcosa!</h2>
        <p className="mt-4 text-[16px] leading-snug text-inchiostro">
          {doni.reduce((s, d) => s + d.oggetti.length, 0) === 1 ? "È arrivata una cosa nel tuo scatolone." : `Sono arrivate ${doni.reduce((s, d) => s + d.oggetti.length, 0)} cose nel tuo scatolone.`}
        </p>
        {doni.some((d) => d.bonus > 0) && <p className="mt-3 text-[16px] leading-snug text-inchiostro">In più, la piantina ha bevuto un po&apos; di più grazie a te.</p>}
        <Tasto className="mt-6" onClick={() => setDoni([])}>Che bello</Tasto>
      </PopUp>

      {/* una lettera sull'albero */}
      <PopUp aperto={scrivi} etichetta="titolo-lettera">
        <h2 id="titolo-lettera" className="font-titolo text-2xl leading-tight text-abete">Una lettera sull&apos;albero</h2>
        <p className="mt-1 text-[14px] leading-snug text-inchiostro/75">Una lettera per persona. Resta incastrata tra i rami con il suo nome e solo lui può leggerla.</p>
        <textarea value={testo} onChange={(e) => setTesto(e.target.value.slice(0, 150))} maxLength={150} className="campo-cucito mt-4 h-28 w-full p-3 text-inchiostro" placeholder="Scrivi qui…" />
        <p className="mt-1 text-right text-[14px] text-inchiostro/70">{testo.length}/150</p>
        <p className="mt-2 text-[16px] font-medium text-abete">A chi?</p>
        <div className="mt-2"><ADestinatario persone={altriMembri.map((p) => p.nome)} per={aCui} onScegli={setACui} etichetta="A chi scrivi" /></div>
        <p className="mt-2 text-[16px] font-medium text-abete">Chi la scrive?</p>
        <div className="mt-3"><SceltaFirma firmo={firmaL} onCambia={setFirmaL} io={nomeIo} compatta /></div>
        <Tasto className="mt-6" disabled={!aCui || !testo.trim() || occupato} onClick={async () => {
          const r = await esegui("scrivi_lettera", { p_group: groupId, p_per: idDi(aCui!), p_testo: testo, p_firmato: firmaL });
          if (!r) return;
          setScrivi(false); dai(`Lettera incastrata tra i rami per ${aCui}.`); setACui(null); setTesto(""); setFirmaL(false);
          await carica();
        }}>Appendi all&apos;albero</Tasto>
        <Tasto tipo="secondario" className="mt-3" onClick={() => setScrivi(false)}>Dopo</Tasto>
      </PopUp>
      <PopUp aperto={!!leggi} etichetta="titolo-leggi">
        <h2 id="titolo-leggi" className="font-titolo text-2xl leading-tight text-abete">Una lettera per te</h2>
        <p className="mt-3 rounded-2xl bg-white/50 p-4 text-[16px] leading-snug text-inchiostro">{leggi?.testo}</p>
        <p className="mt-2 text-[14px] text-inchiostro/65">{leggi?.da ? `Da ${leggi.da}.` : "Non è firmata."}</p>
        <Tasto className="mt-4" disabled={occupato} onClick={async () => { const r = await esegui("tieni_lettera", { p_lettera: leggi!.id }); if (r) { setLeggi(null); dai("La lettera è nel tuo profilo."); await carica(); } }}>La tengo con me</Tasto>
        <Tasto tipo="secondario" className="mt-3" onClick={() => setLeggi(null)}>La lascio sull&apos;albero</Tasto>
      </PopUp>
      <PopUp aperto={tenute} etichetta="titolo-tenute">
        <h2 id="titolo-tenute" className="font-titolo text-2xl leading-tight text-abete">Le lettere che tieni</h2>
        <ul className={`sfuma-v -mx-6 mt-2 flex max-h-[50dvh] flex-col gap-3 overflow-y-auto px-6 pt-5 pb-9 ${NASCONDI_SCROLL}`}>
          {dati.lettere_tenute.map((l) => (
            <li key={l.id} className="rounded-2xl bg-white/50 p-4 text-[16px] leading-snug text-inchiostro">
              {l.testo}
              <span className="mt-2 block text-[14px] text-inchiostro/65">{l.da ? `Da ${l.da}.` : "Non è firmata."}</span>
            </li>
          ))}
        </ul>
        <Tasto onClick={() => setTenute(false)}>Ho finito</Tasto>
      </PopUp>

      {faRegalo && (
        <PreparaRegalo
          voce={faRegalo}
          regalabili={regalabili(vista.voci)}
          io={nomeIo}
          persone={altriMembri.map((p) => p.nome)}
          onChiudi={() => setFaRegalo(null)}
          onMetti={async (r, voceScelta) => {
            const res = await esegui("fai_regalo", { p_group: groupId, p_oggetto: voceScelta.id, p_per: idDi(r.per), p_carta: r.carta, p_motivo: r.motivo, p_fiocco: r.fiocco, p_etichetta: r.etichetta, p_punti: r.punti ?? "", p_firmato: !!r.firma });
            if (!res) return;
            setFaRegalo(null);
            dai(`Il regalo per ${r.per} è sotto l'albero.`);
            await carica();
          }}
        />
      )}
      {apriR && (
        <ApriRegalo
          r={apriR.r}
          voce={apriR.voce}
          da={apriR.da}
          onChiudi={() => { setApriR(null); void carica(); }}
          onPrendi={() => { setApriR(null); dai("È nel tuo scatolone."); void carica(); }}
        />
      )}
    </main>
  );
}
