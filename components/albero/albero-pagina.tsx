"use client";

// La pagina vera dell'albero del gruppo: i dati arrivano da `get_albero` (una chiamata sola) e ogni azione
// passa da una funzione del database, che controlla tutto (quote, posti, doppioni, segreti).
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AlberoGira, { ALTEZZA, STELLA, type Comandi, type Mira, type Toccato, type Tipo } from "@/components/albero/albero-gira";
import { Avviso, AvvisoSaluto, BustaSporgente, FrecceGira, Mini, PillolaPresenti, PopUpPresenti, useAvviso, useSaluti } from "@/components/albero/elementi-pagina";
import { AnimazioneAnnaffia, BarraCrescita, ContaGocce, annaffiateTotali, scriviAnnaffiate } from "@/components/albero/annaffia";
import { ApriRegalo, PreparaRegalo } from "@/components/albero/regalo";
import { ADestinatario, SceltaFirma } from "@/components/albero/scelte-regalo";
import { Scatolone, regalabili, voceDaChiave, type Voce } from "@/components/albero/scatolone";
import { SfondoBaita } from "@/components/albero/sfondo-baita";
import StellaScena, { giraAlbero, type PosStella } from "@/components/albero/stella";
import { type Stella } from "@/lib/stella";
import type { Look } from "@/components/avatar";
import { PopUp } from "@/components/pop-up";
import { Tasto, Icone } from "@/components/ui";
import { ANNAFFIATE_AL_GIORNO, POSTI, LUCI, TINSEL, pianiDa, type ColoreLuce, type ColoreTinsel, type Lettera, type Pallina, type Regalo } from "@/lib/albero";
import { usePresenzaAlbero } from "@/lib/albero-presenza";
import { useBloccaScorrimento } from "@/lib/blocca-scorrimento";
import { useRiduciMovimento } from "@/lib/movimento";
import { clientSoloBrowser } from "@/lib/supabase/client";

export type Persona = { id: string; nome: string; look: Look | null };

type Dati = {
  albero: { sbloccato: boolean; crescita: number; finito: boolean; annaffiate_oggi: number; bonus_annaffiate: number; persone: number; quota: { palline: number; luci: number; tinsel: number } };
  mancano: string[];
  miei: { id: string; chiave: string; posto: number | null }[];
  appesi: { tipo: "p" | "l" | "t"; posto: number; chiave: string; mio: boolean; oggetto: string | null }[];
  regali: { id: string; per: string; per_me: boolean; mio: boolean; carta: Regalo["carta"]; motivo: Regalo["motivo"]; fiocco: Regalo["fiocco"]; etichetta: Regalo["etichetta"]; punti: string; firma: string | null }[];
  lettere: { id: string; per: string; per_me: boolean; mia: boolean }[];
  lettere_tenute: { id: string; testo: string; da: string | null }[];
};
type Messa<T> = { cosa: T; mia: boolean; voce?: string } | null;

const ALTO_ANNAFFIA = 102; // da dove parte il disegno dell'annaffiata (stesso valore della sala prove)

// Chi risponde alle funzioni del database: di solito Supabase; la sala prove ne mette una finta (niente viene salvato)
export type Rpc = (funzione: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }>;

export default function AlberoPagina({ groupId, nomeGruppo, io, persone, rpc, onAggiorna, indietro }: { groupId: string; nomeGruppo: string; io: string; persone: Persona[]; rpc?: Rpc; onAggiorna?: () => void; indietro?: string }) {
  const tornaA = indietro ?? `/gruppo/${groupId}`;
  useBloccaScorrimento();
  const fermo = useRiduciMovimento() ?? false;
  const [dati, setDati] = useState<Dati | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  // notte: segue l'ora del telefono (dalle 18 alle 7), da sola. Cambia allo scoccare dell'ora, anche con la pagina aperta
  // (lo sfondo e l'albero fanno la trasformazione); niente tasto.
  const [notte, setNotte] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const calcola = () => {
      const h = new Date().getHours();
      return h >= 18 || h < 7;
    };
    const programma = () => {
      const ora = new Date();
      const prossima = [7, 18, 31].map((h) => new Date(ora.getFullYear(), ora.getMonth(), ora.getDate(), h, 0, 0, 0)).find((d) => d.getTime() > ora.getTime())!;
      t = setTimeout(() => {
        setNotte(calcola());
        programma();
      }, prossima.getTime() - ora.getTime() + 50);
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ora del telefono (solo nel browser)
    setNotte(calcola());
    programma();
    const torna = () => document.visibilityState === "visible" && setNotte(calcola()); // telefono tornato attivo dopo ore
    document.addEventListener("visibilitychange", torna);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", torna);
    };
  }, []);
  const [mieEvidenti, setMieEvidenti] = useState(false);
  // lo scotch dello scatolone si taglia una volta sola: ognuno (ogni posto nel gruppo) lo ritrova aperto, ricordato
  // nel telefono; nella sala prove (rpc finto) non si ricorda
  const chiaveScatolone = rpc ? null : `scatolone-aperto:${io}`;
  const [aperto, setAperto] = useState(() => {
    try {
      return !!chiaveScatolone && !!localStorage.getItem(chiaveScatolone);
    } catch {
      return false; // sul server non c'è la memoria del telefono (lo scatolone si disegna solo dopo aver letto i dati)
    }
  });
  const scartato = () => {
    setAperto(true);
    try {
      if (chiaveScatolone) localStorage.setItem(chiaveScatolone, "1");
    } catch {}
  };
  const [sheet, setSheet] = useState(false);
  const [inVolo, setInVolo] = useState<Tipo | null>(null);
  const [mira, setMira] = useState<Mira | null>(null);
  const [presentiAperto, setPresentiAperto] = useState(false);
  const [faRegalo, setFaRegalo] = useState<Voce | null>(null);
  const [apriR, setApriR] = useState<{ r: Regalo; voce: Voce; da?: string } | null>(null);
  const [scrivi, setScrivi] = useState(false);
  const [leggi, setLeggi] = useState<{ id: string; testo: string; da: string | null } | null>(null);
  const [aCui, setACui] = useState<string | null>(null);
  const [testo, setTesto] = useState("");
  const [firmaL, setFirmaL] = useState(false);
  const [occupato, setOccupato] = useState(false);
  const [pioggia, setPioggia] = useState(0);
  const [aspettaFine, setAspettaFine] = useState(false);
  const [aumento, setAumento] = useState("+1"); // di quanto è cresciuto l'albero con l'ultima annaffiata (scritto sull'animazione)
  const comandi = useRef<Comandi | null>(null);
  const inCorsoRef = useRef(false); // una sola azione alla volta (lo stato `occupato` arriva troppo tardi per due tocchi ravvicinati)
  const { avviso, dai } = useAvviso();
  const [giaFinito, setGiaFinito] = useState<boolean | null>(null); // com'era l'albero quando ho aperto la pagina
  const chiama = useCallback<Rpc>((f, a) => (rpc ? rpc(f, a) : clientSoloBrowser().rpc(f, a)), [rpc]);
  // L'albero diventa addobbabile solo dopo aver ricaricato la pagina (con il pop-up di congratulazioni), quindi `finito` = era già finito all'apertura.
  const finito = !!dati?.albero.finito && giaFinito === true;
  const completato = !!dati?.albero.finito && giaFinito === false;
  // chi guarda l'albero e i saluti ci sono solo quando l'albero si può addobbare
  const { presenti, saluto, chiudi, manda } = usePresenzaAlbero(groupId, io, finito && !rpc);

  const persona = useCallback((id: string) => persone.find((p) => p.id === id), [persone]);
  const nome = (id: string) => persona(id)?.nome ?? "";
  const nomeIo = nome(io);
  const idDi = (nomeP: string) => persone.find((p) => p.nome === nomeP)?.id ?? null;

  const carica = useCallback(async () => {
    const { data, error } = await chiama("get_albero", { p_group: groupId });
    if (error) {
      setErrore("Non riesco ad aprire l'albero. Riprova tra poco.");
      return null;
    }
    setDati(data as Dati);
    setGiaFinito((g) => g ?? (data as Dati).albero.finito);
    return data as Dati;
  }, [groupId, chiama]);

  // all'apertura: l'albero; prima si riscuotono i doni dei giochi chiusi (le cose arrivano nello scatolone, le annaffiate bonus nella scorta).
  // Il pop-up dei doni lo vede la persona nelle pagine dei giochi, qui basta riscuotere in silenzio.
  useEffect(() => {
    let vivo = true;
    (async () => {
      await chiama("riscuoti_tutti_doni", { p_group: groupId });
      if (vivo) await carica();
    })();
    return () => {
      vivo = false;
    };
  }, [groupId, carica, chiama]);

  const saluti = useSaluti(presentiAperto, manda);

  // stella luminosa: quando tutti i giochi sono finiti compare la scena (vedi components/albero/stella.tsx); il database dice a che punto siamo
  const [stella, setStella] = useState<Stella | null>(null);
  const [home, setHome] = useState<PosStella | null>(null);
  const cima = useRef<HTMLDivElement>(null);
  const [inScena, setInScena] = useState(false); // durante la scena della stella l'interfaccia sparisce
  const alFase = useCallback((nascondi: boolean) => setInScena(nascondi), []);
  useEffect(() => {
    if (!finito) return;
    let vivo = true;
    const leggi = async () => {
      const { data } = await chiama("stella_luminosa", { p_group: groupId });
      if (vivo && data) setStella(data as Stella);
    };
    void leggi();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void leggi();
    }, 4000); // finché la stella non è appesa si controlla ogni tanto: chi non la porta la vede arrivare in cima
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, [finito, groupId, chiama]);
  useEffect(() => {
    if (!finito) return;
    const misura = () => {
      const r = cima.current?.getBoundingClientRect();
      if (r && r.width > 0) setHome({ x: r.left + r.width * STELLA.x, y: r.top + r.height * STELLA.y, size: r.width * STELLA.larghezza });
    };
    misura();
    const ro = new ResizeObserver(misura);
    if (cima.current) ro.observe(cima.current);
    window.addEventListener("resize", misura);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", misura);
    };
  }, [finito, dati]);
  const avviaStella = useCallback(async () => {
    const { data } = await chiama("avvia_stella_scena", { p_group: groupId });
    if (data) setStella(data as Stella);
  }, [chiama, groupId]);
  const appendiStella = useCallback(async () => {
    const { data, error } = await chiama("appendi_stella", { p_group: groupId });
    if (error || !data) return false;
    setStella(data as Stella);
    return true;
  }, [chiama, groupId]);
  // la stella è in cima: l'albero gira su se stesso con un rimbalzo morbido e si ferma
  const giraConStella = useCallback(() => {
    const c = comandi.current;
    if (!c || fermo) return;
    giraAlbero(c);
  }, [fermo]);
  // l'introduzione la vede ognuno una volta sola (ricordato nel telefono); nella sala prove (rpc finto) non si ricorda
  const chiaveIntro = rpc ? null : `stella-intro:${groupId}`;
  const [introVista, setIntroVista] = useState<boolean | null>(null);
  useEffect(() => {
    let v = false;
    try {
      v = !!chiaveIntro && !!localStorage.getItem(chiaveIntro);
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memoria del telefono (solo nel browser)
    setIntroVista(v);
  }, [chiaveIntro]);
  const introFinita = useCallback(() => {
    try {
      if (chiaveIntro) localStorage.setItem(chiaveIntro, "1");
    } catch {}
  }, [chiaveIntro]);
  const chiHaLaStella = stella?.member_id ? persona(stella.member_id) ?? null : null;

  // dal database a quello che sa disegnare l'albero
  const vista = useMemo(() => {
    if (!dati) return null;
    const palline: Messa<Pallina>[] = Array.from({ length: POSTI }, () => null);
    const luci: Messa<ColoreLuce>[] = Array.from({ length: LUCI }, () => null);
    const tinsel: Messa<ColoreTinsel>[] = Array.from({ length: TINSEL }, () => null);
    for (const a of dati.appesi) {
      const v = voceDaChiave(a.oggetto ?? "", a.chiave);
      const voce = a.oggetto ?? undefined;
      if (a.tipo === "p") palline[a.posto] = { cosa: v.pallina!, mia: a.mio, voce };
      else if (a.tipo === "l") luci[a.posto] = { cosa: v.luce!, mia: a.mio, voce };
      else tinsel[a.posto] = { cosa: v.tinsel!, mia: a.mio, voce };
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
    const { data, error } = await chiama(funzione, args);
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
      const { finito: f, crescita } = r.data as { finito: boolean; crescita: number };
      if (dati) setAumento(`+${scriviAnnaffiate((crescita - dati.albero.crescita) * annaffiateTotali(dati.albero.persone))}`); // quello che ha fatto crescere davvero
      setPioggia((x) => x + 1);
      if (f) {
        setAspettaFine(true); // prima si vede l'acqua che cade e il numero che scorre, poi le congratulazioni
        setTimeout(() => setAspettaFine(false), 3300);
      }
      if (!f) dai("Glu glu! La piantina ringrazia."); // se è cresciuta ci pensa il pop-up di congratulazioni
      await carica();
    }
  };

  if (errore) return <main className="mx-auto flex min-h-[100dvh] w-full max-w-md items-center justify-center bg-feltro px-6 text-center text-crema">{errore}</main>;
  if (!dati || !vista || !quota) return <main className="mx-auto min-h-[100dvh] w-full max-w-md bg-feltro" aria-busy="true" />;

  const { albero } = dati;
  const piani = pianiDa(albero);
  const restano = Math.max(0, ANNAFFIATE_AL_GIORNO - albero.annaffiate_oggi);
  const n = { palline: mie!.palline.filter(Boolean).length, luci: mie!.luci.filter(Boolean).length, tinsel: mie!.tinsel.filter(Boolean).length };
  const tuttiPresenti = presenti.map((id) => persona(id)).filter(Boolean) as Persona[];
  const nomiPresenti = tuttiPresenti.map((p) => p.nome);
  const lookDi = (nomeP: string) => persone.find((p) => p.nome === nomeP)?.look ?? null;
  const colore = notte ? "text-crema" : "text-abete";
  const altriMembri = persone.filter((p) => p.id !== io);

  // ---- l'albero non è ancora sbloccato: si aspetta che tutti abbiano fatto sondaggio e bacheca
  if (!albero.sbloccato) {
    return (
      <main className="relative mx-auto flex min-h-[100dvh] w-full max-w-md flex-col overflow-clip bg-feltro px-5 pb-10 text-crema" style={{ paddingTop: "calc(env(safe-area-inset-top) + 24px)" }}>
        <SfondoBaita notte={false} />
        <Link href={tornaA} aria-label={`Torna a ${nomeGruppo}`} className="tasto-tondo cucitura cliccabile stoffa-chiara relative">{Icone.indietro}</Link>
        <div className="feltro relative mt-6 p-6 text-inchiostro">
          <h1 className="font-titolo text-2xl leading-tight text-abete">Una piantina…</h1>
          <p className="mt-3 text-[16px] leading-snug">Qui c&apos;è un vasetto con una piantina. Chissà cosa diventerà! Si sveglia quando ci sono tutti nel gruppo (o dopo l&apos;estrazione) e ognuno ha fatto il sondaggio e attaccato qualcosa alla bacheca.</p>
          {dati.mancano.length > 0 && <p className="mt-3 text-[16px] leading-snug">Ci manca: <b>{dati.mancano.join(", ")}</b>.</p>}
        </div>
      </main>
    );
  }

  return (
    <main data-scena={inScena} className={`relative mx-auto h-[100dvh] w-full max-w-md overflow-clip transition-colors duration-500 ${notte ? "bg-[#0d1a11]" : "bg-feltro"}`} style={{ "--testata": "calc(env(safe-area-inset-top) + 80px)" } as React.CSSProperties}>
      <SfondoBaita notte={notte} />

      <div data-resta className={`absolute inset-x-0 top-0 flex items-end justify-center bottom-[104px]`} onClick={() => sheet && !inVolo && setSheet(false)}>
        <div ref={cima} data-cima className="relative" style={{ height: "min(calc((100dvh - 230px) * 1.2), calc((100% - var(--testata) - 8px) / 0.955), calc(100vw * 1.32))" }}>
          <AlberoGira adatta altezza="100%" piani={piani} decorazioni={finito ? decorazioni : undefined} notte={notte} posti={inVolo} mie={mie} evidenziaMie={mieEvidenti} lettere={finito ? vista.lettere : undefined} regali={finito ? vista.regali : undefined} evidenzia={mira} onTocca={tocca} riduciMovimento={fermo} registraComandi={(c) => (comandi.current = c)} />
          {!finito && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0" style={{ height: `${((ALTEZZA - ALTO_ANNAFFIA) / ALTEZZA) * 100}%` }}>
              <AnimazioneAnnaffia chiave={pioggia} valore={aumento} alto={ALTO_ANNAFFIA} fermo={fermo} />
            </div>
          )}
        </div>
      </div>

      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5" style={{ paddingTop: "calc(env(safe-area-inset-top) + 24px)" }}>
        <Link href={tornaA} aria-label={`Torna a ${nomeGruppo}`} className="tasto-tondo cucitura cliccabile stoffa-chiara">{Icone.indietro}</Link>
        {finito ? <PillolaPresenti nomi={nomiPresenti} look={lookDi} onClick={() => setPresentiAperto(true)} /> : <BarraCrescita crescita={albero.crescita} persone={albero.persone} chiave={pioggia} fermo={fermo} />}
        <span className="size-14" aria-hidden="true" />
      </header>

      {!finito && (
        <div className="absolute top-[100px] left-5 z-20 flex flex-col items-start gap-2">
          <ContaGocce n={restano} etichetta={`Annaffiate di oggi: ne restano ${restano} su 2`} />
          <ContaGocce n={albero.bonus_annaffiate} oro etichetta={`Annaffiate bonus dei giochi: ${albero.bonus_annaffiate}`} />
        </div>
      )}

      {finito && (
        <div className="absolute top-[100px] left-5 z-20 flex flex-col items-start gap-2">
          <Mini>Palline {n.palline}/{quota.palline}</Mini>
          <Mini>Luci {n.luci}/{quota.luci}</Mini>
          <Mini>Tinsel {n.tinsel}/{quota.tinsel}</Mini>
        </div>
      )}

      {finito && (
        <div className="absolute top-[96px] right-5 z-20 flex flex-col items-end gap-3">
          <button onClick={() => setMieEvidenti(!mieEvidenti)} aria-pressed={mieEvidenti} aria-label={mieEvidenti ? "Smetti di evidenziare le mie cose" : "Evidenzia le mie cose"} className={`tasto-tondo cucitura cliccabile ${mieEvidenti ? "stoffa-vermiglio" : "stoffa-chiara"}`}>
            <svg viewBox="0 0 24 24"><path d="M4 20l1.2-4.2L15.6 5.4a2 2 0 0 1 2.8 0l.2.2a2 2 0 0 1 0 2.8L8.2 18.8z" /><path d="M13.5 7.5l3 3" /><path d="M4 21h6" /></svg>
          </button>
        </div>
      )}
      {finito && <BustaSporgente onClick={() => setScrivi(true)} />}
      {finito && introVista !== null && <StellaScena stella={stella} io={io} vincitore={chiHaLaStella} introVista={introVista} home={home} fermo={fermo} onAvvia={avviaStella} onIntroFinita={introFinita} onAppendi={appendiStella} onPosata={giraConStella} onScena={alFase} />}

      <FrecceGira comandi={comandi} className={colore} />

      <Avviso testo={avviso} />

      {/* mentre cresce: il tasto per annaffiare (prima le due del giorno, poi i bonus) */}
      {!finito && (
        <section className="absolute inset-x-0 bottom-0 z-30 px-5" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 16px)" }}>
          <Tasto onClick={annaffia} disabled={restano + albero.bonus_annaffiate === 0 || occupato}>{restano + albero.bonus_annaffiate === 0 ? "A domani!" : "Annaffia"}</Tasto>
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
            <Scatolone voci={vista.voci} aperto={aperto} onApri={scartato} onTrascina={trascina} onRegala={setFaRegalo} />
          </div>
        </motion.section>
      )}

      {/* l'albero è arrivato in fondo: si ricarica la pagina e compare la versione con gli addobbi */}
      <PopUp aperto={completato && !aspettaFine} etichetta="titolo-cresciuto">
        <h2 id="titolo-cresciuto" className="font-titolo text-2xl leading-tight text-abete">Congratulazioni!</h2>
        <p className="mt-3 text-[16px] leading-snug text-inchiostro">Insieme siete riusciti a far crescere l&apos;albero fino in cima. Ora è pronto per essere addobbato!</p>
        <Tasto className="mt-6" onClick={() => (onAggiorna ? onAggiorna() : window.location.reload())}>Vediamo</Tasto>
      </PopUp>

      {/* chi sta guardando l'albero, e il saluto (uno al minuto) */}
      {finito && typeof document !== "undefined" && createPortal(<AnimatePresence>{saluto && <AvvisoSaluto key={saluto.n} chi={nome(saluto.da) || "Qualcuno"} look={persona(saluto.da)?.look ?? null} onChiudi={chiudi} />}</AnimatePresence>, document.body)}
      <PopUpPresenti aperto={presentiAperto} persone={tuttiPresenti} io={io} saluti={saluti} onChiudi={() => setPresentiAperto(false)} />

      {/* una lettera sull'albero */}
      <PopUp aperto={scrivi} etichetta="titolo-lettera">
        <h2 id="titolo-lettera" className="font-titolo text-2xl leading-tight text-abete">Una lettera sull&apos;albero</h2>
        <p className="mt-1 text-[14px] leading-snug text-inchiostro/75">Una lettera per persona. Resta incastrata tra i rami con il suo nome e solo lui può leggerla.</p>
        <textarea value={testo} onChange={(e) => setTesto(e.target.value.slice(0, 150))} maxLength={150} className="campo-cucito mt-4 h-28 w-full p-3 text-inchiostro" placeholder="Scrivi qui…" />
        <p className="mt-1 text-right text-[14px] text-inchiostro/70">{testo.length}/150</p>
        <p className="mt-2 text-[16px] font-medium text-abete">A chi?</p>
        <div className="mt-2"><ADestinatario persone={altriMembri} per={aCui} onScegli={setACui} etichetta="A chi scrivi" /></div>
        <p className="mt-2 text-[16px] font-medium text-abete">Chi la scrive?</p>
        <div className="mt-3"><SceltaFirma firmo={firmaL} onCambia={setFirmaL} io={{ nome: nomeIo, look: lookDi(nomeIo) }} compatta /></div>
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
        <Tasto className="mt-4" disabled={occupato} onClick={async () => { const r = await esegui("tieni_lettera", { p_lettera: leggi!.id }); if (r) { setLeggi(null); dai("La lettera è sul piano della cassettiera, nella tua bacheca."); await carica(); } }}>La tengo con me</Tasto>
        <Tasto tipo="secondario" className="mt-3" onClick={() => setLeggi(null)}>La lascio sull&apos;albero</Tasto>
      </PopUp>

      {faRegalo && (
        <PreparaRegalo
          voce={faRegalo}
          regalabili={regalabili(vista.voci)}
          io={{ nome: nomeIo, look: lookDi(nomeIo) }}
          persone={altriMembri}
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
          daLook={apriR.da ? lookDi(apriR.da) : null}
          onChiudi={() => { setApriR(null); void carica(); }}
          onPrendi={() => { setApriR(null); dai("È nel tuo scatolone."); void carica(); }}
        />
      )}
    </main>
  );
}
