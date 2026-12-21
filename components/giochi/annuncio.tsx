"use client";

import confetti from "canvas-confetti";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ToppaAvatar, lookConDono, type Look } from "@/components/avatar";
import { DONI_NON_INDOSSABILI, ImmagineDono } from "@/components/dono";
import { ARCOBALENO, FiguraAlbero, SPECIALE, notaAlbero, schedeDi, type DonoAlbero, type SchedaAlbero, type StatoAlbero } from "@/components/giochi/doni-albero";
import { segnaPremioVisto } from "@/components/avviso-premi";
import { Tasto, TitoloRiquadro } from "@/components/ui";
import { VITTORIE_ARCOBALENO, infoGioco } from "@/lib/giochi/elenco";
import { leggi, scrivi } from "@/lib/memoria";
import { suoni } from "@/lib/suoni";
import { clientSoloBrowser } from "@/lib/supabase/client";

// ex aequo: `nome` = tutti i vincitori, `look` = il primo, `pari` = gli altri (stesso dono per tutti)
export type Vittoria = { n: number; nome: string; look: Look | null; mio: boolean; pari?: { nome: string; look: Look | null }[] };

const chiaveVinc = (gruppo: string) => `vincitori-visti:${gruppo}`;
const chiaveDoni = (gruppo: string) => `doni-visti:${gruppo}`;
const segna = (chiave: string, ns: number[]) => scrivi(chiave, [...new Set([...leggi<number[]>(chiave, []), ...ns])]);

type Scheda =
  | { tipo: "vincitore"; n: number; v: Vittoria }
  | { tipo: "albero"; n: number; s: SchedaAlbero }
  | { tipo: "arcobaleno"; n: number };

/*
  I doni di un gioco arrivano TUTTI INSIEME in UN pop-up (uno per gioco), a schede che si scorrono verso destra col dito
  (o con i pallini): il vincitore col dono del personaggio, le cose per l'albero (palline, luci, tinsel, annaffiate bonus)
  e, alla 7ª vittoria, le luci arcobaleno. Il tasto in basso cambia con la scheda che si vede. Più giochi chiusi: un pop-up dopo l'altro, dal più vecchio.
  Le cose già mostrate sono ricordate nel telefono (vincitori-visti:<gruppo> e doni-visti:<gruppo>; l'arcobaleno come gioco + 1000);
  gruppo = null (sala prove) = non si ricorda niente (e `prova` dà i doni finti).
  REGOLE FISSE DI DISPOSIZIONE: ogni scheda ha le stesse misure (figura 176, nome 56, nota 48), i tasti stanno sotto la corsia
  e non cambiano mai posto: scorrendo non si sposta e non si ridimensiona niente.
*/
export function AnnunciVincitori({
  gruppo,
  vittorie,
  onFinito,
  prova,
}: {
  gruppo: string | null;
  vittorie: Vittoria[];
  onFinito?: () => void;
  prova?: { doni: DonoAlbero[]; stato: StatoAlbero };
}) {
  const router = useRouter();
  const [visti, setVisti] = useState<{ vinc: number[]; doni: number[] } | null>(null);
  const [doni, setDoni] = useState<DonoAlbero[] | null>(prova ? prova.doni : gruppo ? null : []);
  const [stato, setStato] = useState<StatoAlbero>(prova?.stato ?? "bloccato");
  const [chiuso, setChiuso] = useState(false);
  const [corrente, setCorrente] = useState(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memoria del telefono (solo nel browser)
    setVisti(gruppo ? { vinc: leggi<number[]>(chiaveVinc(gruppo), []), doni: leggi<number[]>(chiaveDoni(gruppo), []) } : { vinc: [], doni: [] });
  }, [gruppo]);

  // i doni dell'albero dei giochi chiusi (riscuote i nuovi e ridà l'elenco completo; il telefono filtra i già visti)
  useEffect(() => {
    if (!gruppo) return;
    let vivo = true;
    (async () => {
      const supabase = clientSoloBrowser();
      const { data: elenco } = await supabase.rpc("riscuoti_tutti_doni", { p_group: gruppo });
      const { data: albero } = await supabase.rpc("get_albero", { p_group: gruppo });
      if (!vivo) return;
      setStato(!albero?.albero?.sbloccato ? "bloccato" : albero.albero.finito ? "finito" : "cresce");
      setDoni(Array.isArray(elenco) ? (elenco as DonoAlbero[]) : []);
    })();
    return () => {
      vivo = false;
    };
  }, [gruppo]);

  // tutte le schede da mostrare, gioco dopo gioco (dal più vecchio)
  const tutte = useMemo(() => {
    if (!visti || !doni) return [];
    const out: Scheda[] = [];
    const giochi = new Set<number>([...vittorie.map((v) => v.n), ...doni.map((d) => d.gioco)]);
    for (const n of [...giochi].sort((a, b) => a - b)) {
      const v = vittorie.find((x) => x.n === n);
      // il pop-up di vittoria è solo per chi ha vinto: di quello che hanno vinto gli altri non si dice niente
      if (v?.mio && !visti.vinc.includes(n)) out.push({ tipo: "vincitore", n, v });
      const d = doni.find((x) => x.gioco === n);
      if (d && !visti.doni.includes(n)) for (const s of schedeDi(d, stato)) out.push({ tipo: "albero", n, s });
      if (d?.oggetti.includes(ARCOBALENO) && !visti.doni.includes(n + SPECIALE)) out.push({ tipo: "arcobaleno", n });
    }
    return out;
  }, [visti, doni, vittorie, stato]);

  // UN pop-up per gioco: le schede del primo gioco non ancora visto (quando lo chiudi compare quello del gioco dopo)
  const gioco = tutte[0]?.n ?? null;
  const schede = useMemo(() => tutte.filter((s) => s.n === gioco), [tutte, gioco]);
  const aperto = !chiuso && schede.length > 0;
  const miei = schede.filter((s) => (s.tipo === "vincitore" ? s.v.mio : true)).length;

  // fanfara e coriandoli quando compare (una volta sola: la pagina si ridisegna ogni secondo)
  useEffect(() => {
    if (!aperto) return;
    suoni.fanfara();
    confetti({ particleCount: 110, spread: 90, origin: { y: 0.4 }, colors: ["#e5481e", "#e9a81c", "#f3e8cf", "#2c4a32"], zIndex: 80 });
  }, [aperto, gioco]);

  function chiudi() {
    if (gruppo) {
      segna(chiaveVinc(gruppo), schede.filter((s) => s.tipo === "vincitore").map((s) => s.n));
      segna(chiaveDoni(gruppo), schede.flatMap((s) => (s.tipo === "arcobaleno" ? [s.n + SPECIALE] : s.tipo === "albero" ? [s.n] : [])));
      // chi ha vinto vede il dono qui: il pop-up "Hai ricevuto un dono!" del guardaroba non serve più
      for (const s of schede) if (s.tipo === "vincitore" && s.v.mio) segnaPremioVisto(infoGioco(s.n)!.premio);
    }
    // il gioco dopo (se c'è) ha il suo pop-up, dalla prima scheda
    setCorrente(0);
    const resto = tutte.some((s) => s.n !== gioco);
    if (resto) setVisti((v) => (v ? { vinc: [...v.vinc, ...(gioco !== null ? [gioco] : [])], doni: [...v.doni, ...(gioco !== null ? [gioco, gioco + SPECIALE] : [])] } : v));
    else {
      setChiuso(true);
      onFinito?.();
    }
  }

  const attuale = schede[Math.min(corrente, schede.length - 1)];
  const guardaroba = gruppo ? `/gruppo/${gruppo}/guardaroba` : "/prove/personaggio";
  const albero = gruppo ? `/gruppo/${gruppo}/albero` : "/prove/albero/annaffia";
  // il tasto principale cambia con la scheda che si vede; senza azione resta "Chiudi" (il secondo tasto resta come ombra, per non spostare niente)
  const azione =
    attuale?.tipo === "vincitore"
      ? attuale.v.mio
        ? { testo: "Vai al guardaroba", vai: guardaroba, spento: false }
        : null
      : attuale?.tipo === "albero"
        ? attuale.s.tipo === "bonus"
          ? { testo: "Vai ad annaffiare", vai: albero, spento: stato !== "cresce" } // si annaffia solo mentre la piantina cresce
          : { testo: "Vai all'albero", vai: albero, spento: stato !== "finito" } // gli addobbi si appendono solo a albero cresciuto
        : attuale?.tipo === "arcobaleno"
          ? { testo: "Vai all'albero", vai: albero, spento: stato !== "finito" }
          : null;

  // con più doni, i tasti si accendono solo all'ultima scheda: prima bisogna scorrerli tutti
  const ultima = corrente >= schede.length - 1;
  const daScorrere = !ultima;
  const corsia = useRef<HTMLDivElement>(null);
  const riduci = useReducedMotion();

  // all'apertura la corsia fa un piccolo «assaggio» verso destra e torna indietro, per far capire che si scorre
  useEffect(() => {
    if (!aperto || schede.length < 2 || riduci) return;
    const el = corsia.current;
    if (!el) return;
    const a = setTimeout(() => el.scrollTo({ left: 56, behavior: "smooth" }), 700);
    const b = setTimeout(() => el.scrollTo({ left: 0, behavior: "smooth" }), 1200);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [aperto, gioco, schede.length, riduci]);

  return (
    <AnimatePresence>
      {aperto && attuale && (
        <motion.div
          key={`doni-giochi-${gioco}`}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-inchiostro/60 px-5"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-label="Doni dei mini giochi"
        >
          <motion.div
            className="feltro max-h-[calc(100dvh-32px)] w-full max-w-sm overflow-y-auto overflow-x-hidden p-6 text-center"
            initial={{ scale: 0.7, y: 40, rotate: -4 }}
            animate={{ scale: 1, y: 0, rotate: 0 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 16 }}
          >
            <p className="text-sm text-inchiostro/70">
              Gioco {gioco}
              {infoGioco(gioco ?? 0) ? ` · ${infoGioco(gioco ?? 0)!.nome}` : ""}
            </p>
            <TitoloRiquadro className="mt-1">{miei === 0 ? "Novità dai mini giochi" : miei === 1 ? "Hai ricevuto un dono!" : `Hai ricevuto ${miei} doni!`}</TitoloRiquadro>
            {schede.length > 1 && (
              <p className="mt-1 flex items-center justify-center gap-1 text-sm font-medium text-vermiglio-scuro">
                {daScorrere ? "Scorri verso destra per vederli tutti" : "Li hai visti tutti"}
                {daScorrere && (
                  <motion.span aria-hidden="true" animate={riduci ? undefined : { x: [0, 6, 0] }} transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}>
                    →
                  </motion.span>
                )}
              </p>
            )}
            <div
              ref={corsia}
              className="relative -mx-6 mt-3 flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              onScroll={(e) => setCorrente(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
            >
              {schede.map((s, i) => (
                <div key={i} className="w-full flex-none snap-center px-6" aria-label={`Dono ${i + 1} di ${schede.length}`}>
                  <SchedaDono s={s} stato={stato} />
                </div>
              ))}
            </div>
            <div className="mt-2 flex h-3 items-center justify-center gap-1.5" aria-hidden="true">
              {schede.length > 1 && schede.map((_, i) => <span key={i} className={`size-1.5 rounded-full transition-colors ${i === corrente ? "bg-vermiglio" : "bg-inchiostro/25"}`} />)}
            </div>
            {azione ? (
              <Tasto
                tipo={azione.spento || daScorrere ? "grigio" : "primario"}
                className="mt-4"
                disabled={azione.spento || daScorrere}
                onClick={() => {
                  chiudi();
                  router.push(azione.vai);
                }}
              >
                {azione.testo}
              </Tasto>
            ) : (
              <Tasto className="mt-4" onClick={chiudi}>
                Chiudi
              </Tasto>
            )}
            <div className={azione ? "" : "invisible"} aria-hidden={!azione}>
              <Tasto tipo="secondario" className="mt-3" onClick={chiudi} tabIndex={azione ? 0 : -1}>
                Chiudi
              </Tasto>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Una scheda: figura (176) · nome del dono (56) · nota (48)
function SchedaDono({ s, stato }: { s: Scheda; stato: StatoAlbero }) {
  const info = infoGioco(s.n);
  if (s.tipo === "vincitore") {
    const { v } = s;
    const premio = info?.premio ?? "";
    const gente = [{ nome: v.nome, look: v.look }, ...(v.pari ?? [])].slice(0, 4);
    return (
      <>
        <motion.span className="flex h-44 items-center justify-center" initial={{ scale: 0.5, rotate: -10 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 300, damping: 11, delay: 0.15 }}>
          {DONI_NON_INDOSSABILI.includes(premio) ? (
            <ImmagineDono dono={premio} look={v.look} dimensione={128} />
          ) : v.pari?.length ? (
            <span className="flex flex-wrap justify-center gap-2">
              {gente.map((g, i) => (
                <ToppaAvatar key={i} look={g.look && lookConDono(g.look, premio)} dimensione={88} nome={g.nome} />
              ))}
            </span>
          ) : (
            <ToppaAvatar look={v.look && lookConDono(v.look, premio)} dimensione={128} nome={v.nome} />
          )}
        </motion.span>
        <div className="flex h-14 items-center justify-center">
          <span className="etichetta-stoffa bg-senape font-titolo leading-tight text-inchiostro">{info?.nomePremio}</span>
        </div>
        <p className="flex h-12 items-center justify-center text-[14px] leading-snug text-inchiostro/80">
          {v.pari?.length
            ? v.mio
              ? "Avete vinto a pari merito: ricevete questo dono."
              : `Hanno vinto ${v.nome}: ricevono questo dono.`
            : v.mio
              ? "Hai vinto tu! Ricevi questo dono."
              : `Ha vinto ${v.nome}: riceve questo dono.`}
        </p>
      </>
    );
  }
  if (s.tipo === "arcobaleno")
    return (
      <>
        <FiguraAlbero chiave={ARCOBALENO} />
        <div className="flex h-14 items-center justify-center">
          <span className="etichetta-stoffa bg-senape font-titolo leading-tight text-inchiostro">Luci arcobaleno</span>
        </div>
        <p className="flex h-12 items-center justify-center text-[14px] leading-snug text-inchiostro/80">
          Dono speciale: hai vinto {VITTORIE_ARCOBALENO} giochi! Lampeggiano piano sul tuo albero.
        </p>
      </>
    );
  return (
    <>
      <FiguraAlbero chiave={s.s.tipo === "cosa" ? s.s.chiave : undefined} bonus={s.s.tipo === "bonus" ? s.s.n : undefined} />
      <div className="flex h-14 items-center justify-center">
        <span className="etichetta-stoffa bg-senape font-titolo leading-tight text-inchiostro">{s.s.nome}</span>
      </div>
      <p className="flex h-12 items-center justify-center text-[14px] leading-snug text-inchiostro/80">{notaAlbero(s.s.tipo, stato)}</p>
    </>
  );
}
