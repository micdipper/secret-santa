"use client";

// Sala prove: l'albero come sarà nel sito vero. Tagli lo scotch, trascini palline, luci e tinsel dallo scatolone
// sull'albero (il posto che si illumina è quello dove cadono), tocchi una cosa tua per toglierla.
// Niente viene salvato. Il gruppo è inventato: puoi cambiare quante persone ci sono per vedere le quote.
import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import AlberoGira, { type Comandi, type Mira, type Tipo } from "@/components/albero/albero-gira";
import { Scatolone, VOCI_PROVA, type Voce } from "@/components/albero/scatolone";
import { COLORI, FORME, LUCI, POSTI, TINSEL, filiPerPersona, pallinePerPersona, type ColoreLuce, type ColoreTinsel, type Pallina } from "@/lib/albero";
import { useRiduciMovimento } from "@/lib/movimento";
import { EtichettaStoffa, Icone, TastoTondo } from "@/components/ui";

type Messa<T> = { cosa: T; mia: boolean; voce?: string } | null;

// quello che hanno già appeso gli altri (inventato)
function iniziale() {
  const palline: Messa<Pallina>[] = Array.from({ length: POSTI }, (_, i) =>
    i % 3 === 0 || i % 7 === 2 ? { cosa: { forma: FORME[(i * 5) % 9], colore: COLORI[(i * 7) % 10] }, mia: false } : null,
  );
  const luci: Messa<ColoreLuce>[] = [{ cosa: "oro", mia: false }, null, { cosa: "bianco", mia: false }, null];
  const tinsel: Messa<ColoreTinsel>[] = [null, { cosa: "argento", mia: false }, null, null];
  return { palline, luci, tinsel };
}

export default function ProvaDecora() {
  const fermo = useRiduciMovimento() ?? false;
  const [persone, setPersone] = useState(12);
  const [notte, setNotte] = useState(false);
  const [aperto, setAperto] = useState(false);
  const [dec, setDec] = useState(iniziale);
  const [voci, setVoci] = useState<Voce[]>(VOCI_PROVA);
  const [mira, setMira] = useState<Mira | null>(null);
  const [avviso, setAvviso] = useState<string | null>(null);
  const comandi = useRef<Comandi | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const quotaP = pallinePerPersona(persone);
  const quotaF = filiPerPersona(persone);
  const mie = {
    palline: dec.palline.filter((x) => x?.mia).length,
    luci: dec.luci.filter((x) => x?.mia).length,
    tinsel: dec.tinsel.filter((x) => x?.mia).length,
  };
  const piene = { palline: dec.palline.filter(Boolean).length, luci: dec.luci.filter(Boolean).length, tinsel: dec.tinsel.filter(Boolean).length };

  const dai = useCallback((t: string) => {
    setAvviso(t);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setAvviso(null), 3200);
  }, []);

  const decorazioni = useMemo(() => ({ palline: dec.palline.map((x) => x?.cosa ?? null), luci: dec.luci.map((x) => x?.cosa ?? null), tinsel: dec.tinsel.map((x) => x?.cosa ?? null) }), [dec]);

  const tipoDi = (v: Voce): Tipo => v.tipo;
  const posa = (v: Voce, indice: number) => {
    const quota = v.tipo === "pallina" ? quotaP : quotaF;
    const miei = v.tipo === "pallina" ? mie.palline : v.tipo === "luce" ? mie.luci : mie.tinsel;
    if (miei >= quota) {
      dai(v.tipo === "pallina" ? `Puoi appendere al massimo ${quota} palline. Tocca una tua sull'albero per toglierla.` : `Puoi mettere al massimo ${quota} ${v.tipo === "luce" ? "luci" : "tinsel"}. Tocca la tua sull'albero per toglierla.`);
      return;
    }
    setDec((d) => {
      const n = { palline: [...d.palline], luci: [...d.luci], tinsel: [...d.tinsel] };
      if (v.tipo === "pallina") n.palline[indice] = { cosa: v.pallina!, mia: true, voce: v.id };
      else if (v.tipo === "luce") n.luci[indice] = { cosa: v.luce!, mia: true, voce: v.id };
      else n.tinsel[indice] = { cosa: v.tinsel!, mia: true, voce: v.id };
      return n;
    });
    setVoci((vs) => vs.map((x) => (x.id === v.id ? { ...x, usata: true } : x)));
  };

  const trascina = (fase: "inizia" | "muove" | "fine", v: Voce, x: number, y: number) => {
    const indice = comandi.current?.trova(tipoDi(v), x, y) ?? null;
    if (fase === "fine") {
      setMira(null);
      if (indice !== null) posa(v, indice);
    } else setMira(indice !== null ? { tipo: v.tipo, indice } : null);
  };

  // tocco su una cosa già appesa: se è tua torna nello scatolone
  const tocca = useCallback(
    (m: Mira) => {
      const lista = m.tipo === "pallina" ? dec.palline : m.tipo === "luce" ? dec.luci : dec.tinsel;
      const x = lista[m.indice];
      if (!x) return;
      if (!x.mia) {
        dai("Questa l'ha messa qualcun altro: se la vuoi libera, puoi chiedergli con una lettera.");
        return;
      }
      setDec((d) => {
        const n = { palline: [...d.palline], luci: [...d.luci], tinsel: [...d.tinsel] };
        (m.tipo === "pallina" ? n.palline : m.tipo === "luce" ? n.luci : n.tinsel)[m.indice] = null;
        return n;
      });
      setVoci((vs) => vs.map((v) => (v.id === x.voce ? { ...v, usata: false } : v)));
    },
    [dec, dai],
  );

  const frecce = (verso: 1 | -1) => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={verso === 1 ? "M9 5l7 7-7 7" : "M15 5l-7 7 7 7"} />
    </svg>
  );

  return (
    <main className="mx-auto flex h-[100dvh] w-full max-w-md flex-col gap-2 px-3 pt-3 pb-3">
      {/* in alto: indietro, conti, notte */}
      <header className="flex items-center gap-2">
        <Link href="/prove/albero" aria-label="Torna alla bozza" title="Torna alla bozza" className="tasto-tondo cucitura cliccabile stoffa-chiara">
          {Icone.indietro}
        </Link>
        <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          <EtichettaStoffa colore="verde">Palline {mie.palline}/{quotaP}</EtichettaStoffa>
          <EtichettaStoffa colore="verde">Luci {mie.luci}/{quotaF}</EtichettaStoffa>
          <EtichettaStoffa colore="verde">Tinsel {mie.tinsel}/{quotaF}</EtichettaStoffa>
        </div>
        <TastoTondo etichetta={notte ? "Accendi la luce" : "Spegni la luce"} onClick={() => setNotte(!notte)} icona={notte ? <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></svg> : <svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /></svg>} />
      </header>

      {/* l'albero */}
      <div className={`relative flex min-h-0 flex-1 items-end justify-center overflow-hidden rounded-[24px] transition-colors duration-500 ${notte ? "bg-[#0d1a11]" : "bg-feltro"}`} style={{ boxShadow: "inset 0 -4px 10px rgba(0,0,0,.15)" }}>
        <AlberoGira adatta decorazioni={decorazioni} notte={notte} evidenzia={mira} onTocca={tocca} riduciMovimento={fermo} registraComandi={(c) => (comandi.current = c)} />
        <div className="absolute bottom-2 left-2"><TastoTondo etichetta="Gira a sinistra" onClick={() => comandi.current?.ruota(-Math.PI / 4)} icona={frecce(-1)} /></div>
        <div className="absolute right-2 bottom-2"><TastoTondo etichetta="Gira a destra" onClick={() => comandi.current?.ruota(Math.PI / 4)} icona={frecce(1)} /></div>
        {avviso && <div className="pointer-events-none absolute inset-x-3 top-12 rounded-2xl bg-abete px-4 py-2 text-center text-[14px] leading-snug text-crema shadow-lg">{avviso}</div>}
      </div>

      {/* lo scatolone */}
      <div className="rounded-[24px] bg-abete-scuro/90 p-2.5">
        <Scatolone voci={voci} aperto={aperto} onApri={() => setAperto(true)} onTrascina={trascina} />
      </div>
      <div className="flex items-center justify-center gap-1.5 text-[13px] text-crema/80">
        <span>Gruppo di</span>
        {[5, 12, 20, 50].map((n) => (
          <button key={n} onClick={() => setPersone(n)} className={`min-h-9 rounded-full px-3 ${persone === n ? "bg-vermiglio text-crema" : "bg-crema/15 text-crema"}`}>{n}</button>
        ))}
        <span>persone</span>
      </div>
    </main>
  );
}
