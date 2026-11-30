"use client";

// Sala prove: BOZZA dell'albero del gruppo (niente database, niente viene salvato).
// Serve a far approvare a Marzia come sarà fatto prima di costruirlo davvero.
import { motion } from "framer-motion";
import { useMemo, useRef, useState, type ReactNode } from "react";
import AlberoGira, { type Comandi } from "@/components/albero/albero-gira";
import { AnimazioneAnnaffia } from "@/components/albero/annaffia";
import { PallinaCanvas } from "@/components/albero/pallina";
import { CassettoPalline, CONTENUTO_PROVA, Scatolone, nomePallina } from "@/components/albero/scatolone";
import { TinselSvg } from "@/components/albero/tinsel";
import { COLORI, COLORI_LUCI, COLORI_PALLINE, FORME, LUCI, PIANI, POSTI, TINSEL, filiPerPersona, pallinePerPersona, valoreAnnaffiata, type ColoreLuce, type ColoreTinsel, type Pallina } from "@/lib/albero";
import { EtichettaStoffa, Feltro, Icone, Tasto, TestataInterna, TitoloRiquadro } from "@/components/ui";

const LUCI_PROVA: ColoreLuce[] = ["oro", "rosso", "verde", "bianco"];
const TINSEL_PROVA: ColoreTinsel[] = ["rosso", "argento", "oro", "verde"];

function pallineDiProva(riempite: number): (Pallina | null)[] {
  return Array.from({ length: POSTI }, (_, i) => {
    if (i >= riempite) return null;
    if (i === 3) return { forma: "tonda", colore: "olo" };
    if (i === 11) return { forma: "cuore", colore: "luminosa" };
    return { forma: FORME[(i * 4) % 9], colore: COLORI[(i * 3 + (i > 9 ? 1 : 0)) % 10] };
  });
}

function Sezione({ numero, titolo, children, nota }: { numero: string; titolo: string; children: ReactNode; nota?: ReactNode }) {
  return (
    <Feltro>
      <EtichettaStoffa colore="vermiglio">{numero}</EtichettaStoffa>
      <TitoloRiquadro className="mt-3">{titolo}</TitoloRiquadro>
      {nota && <div className="mt-2 text-[15px] leading-snug text-inchiostro/80">{nota}</div>}
      <div className="mt-4">{children}</div>
    </Feltro>
  );
}

function Chip({ attivo, onClick, children }: { attivo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={attivo} className={`cliccabile ${attivo ? "stoffa-vermiglio" : "stoffa-chiara"} min-h-11 rounded-full px-4 text-[15px]`}>
      {children}
    </button>
  );
}

const Pannello = ({ children, notte = false, className = "" }: { children: ReactNode; notte?: boolean; className?: string }) => (
  <div className={`relative overflow-hidden rounded-[24px] p-2 transition-colors duration-500 ${notte ? "bg-[#0d1a11]" : "bg-feltro ring-2 ring-abete/15"} ${className}`}>{children}</div>
);

const pct = (x: number) => `${(x * 100).toLocaleString("it-IT", { maximumFractionDigits: 2 })}%`;

export default function ProvaAlbero() {
  const [giorno, setGiorno] = useState(6);
  const [oggi, setOggi] = useState(0);
  const [animazione, setAnimazione] = useState(0);
  const [persone, setPersone] = useState(12);
  // l'albero che ruota
  const [riempimento, setRiempimento] = useState(70);
  const [notte, setNotte] = useState(false);
  const [stella, setStella] = useState(false);
  const [posti, setPosti] = useState(true);
  const [giraDaSolo, setGiraDaSolo] = useState(false);
  const [cassetto, setCassetto] = useState(false);
  const comandi = useRef<Comandi | null>(null);

  const decorazioni = useMemo(
    () => ({
      palline: pallineDiProva(Math.round((POSTI * riempimento) / 100)),
      luci: LUCI_PROVA.map((c, i) => (i === LUCI - 1 && riempimento < 100 ? null : c)),
      tinsel: TINSEL_PROVA.map((c, i) => (i === TINSEL - 1 && riempimento < 100 ? null : c)),
    }),
    [riempimento],
  );

  const pianiGiorno = giorno === 0 ? 0 : Math.max(1, Math.ceil((giorno / 10) * PIANI));
  const annaffia = () => {
    if (oggi >= 2) return;
    setOggi(oggi + 1);
    setAnimazione((a) => a + 1);
  };
  const scuotiIlTelefono = async () => {
    const DM = (window as unknown as { DeviceMotionEvent?: { requestPermission?: () => Promise<string> } }).DeviceMotionEvent;
    try {
      if (DM?.requestPermission) await DM.requestPermission(); // iPhone: il permesso si chiede a un tocco
    } catch {
      /* se non lo dà, resta il tasto che fa dondolare */
    }
    comandi.current?.dondola();
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-16">
      <TestataInterna indietro="/prove" etichettaIndietro="Torna alla sala prove" contesto="Sala prove · bozza · niente viene salvato" titolo="L'albero del gruppo" sottotitolo="Grafica 2D di feltro che simula il 3D: trascina l'albero (sezione 5) e scuoti il telefono." />
      <div className="mt-6 flex flex-col gap-6">
        {/* 1. La card nella pagina del gruppo */}
        <Sezione numero="1" titolo="La card nella pagina del gruppo" nota="Sta sotto Santa Chat e Mini giochi, a tutta larghezza. Tre momenti: bloccata, in crescita, scatolone pronto.">
          <div className="flex flex-col gap-4">
            <div className="feltro cliccabile flex items-center gap-4 p-4 opacity-55">
              <div className="relative w-20 flex-none"><AlberoGira piani={0} ritaglia={1} interattivo={false} /><span className="absolute -right-1 bottom-1 flex size-6 items-center justify-center rounded-full bg-vermiglio text-crema [&>svg]:size-3.5 [&>svg]:fill-none [&>svg]:stroke-current [&>svg]:stroke-[2.6]">{Icone.lucchetto}</span></div>
              <div><span className="block font-titolo text-lg leading-tight text-abete">L&apos;albero del gruppo</span><span className="mt-1 block text-sm leading-snug text-inchiostro/70">Si apre quando tutti hanno fatto il sondaggio e messo qualcosa in bacheca. Mancano: Bruno, Gaia.</span></div>
            </div>
            <div className="feltro cliccabile flex items-center gap-4 p-4">
              <div className="w-20 flex-none"><AlberoGira piani={3} ritaglia={3} interattivo={false} /></div>
              <div><span className="block font-titolo text-lg leading-tight text-abete">Fai crescere e addobba l&apos;albero del gruppo</span><span className="mt-2 flex flex-wrap gap-2"><EtichettaStoffa colore="verde">Albero al 42%</EtichettaStoffa><EtichettaStoffa>2 annaffiate oggi</EtichettaStoffa></span></div>
            </div>
            <div className="feltro cliccabile flex items-center gap-4 p-4">
              <div className="w-20 flex-none"><AlberoGira piani={7} ritaglia={7} interattivo={false} /></div>
              <div><span className="block font-titolo text-lg leading-tight text-abete">Il tuo scatolone è pronto</span><span className="mt-2 flex flex-wrap gap-2"><EtichettaStoffa colore="vermiglio">È cresciuto!</EtichettaStoffa><EtichettaStoffa>Palline 12/5</EtichettaStoffa></span></div>
            </div>
          </div>
        </Sezione>

        {/* 2. Crescita */}
        <Sezione numero="2" titolo="Come cresce in 10 giorni" nota="Parte dal vaso con un germoglio e ogni piano nasce con le annaffiate. Con tutte le annaffiate di tutti, in 10 giorni è finito. Sposta il cursore.">
          <Pannello><AlberoGira piani={pianiGiorno} ritaglia={7} /></Pannello>
          <label className="mt-4 flex flex-col gap-2 text-[15px] text-inchiostro">
            <span className="flex items-center justify-between"><span>Giorno</span><EtichettaStoffa colore="verde">{giorno} di 10 · {giorno * 10}%</EtichettaStoffa></span>
            <input type="range" min={0} max={10} value={giorno} onChange={(e) => setGiorno(Number(e.target.value))} className="h-11 w-full accent-vermiglio" />
          </label>
        </Sezione>

        {/* 3. Annaffiare */}
        <Sezione numero="3" titolo="Annaffiare" nota="Due al giorno a testa (ora italiana). L'animazione la vedi solo tu, non gli altri: l'annaffiatoio versa, l'albero fa un balzo e spuntano stelline.">
          <Pannello>
            <motion.div key={animazione} animate={animazione ? { scale: [1, 1, 1.04, 0.99, 1] } : undefined} transition={{ duration: 0.9, delay: 1, times: [0, 0.01, 0.35, 0.7, 1] }} style={{ transformOrigin: "50% 90%" }}>
              <AlberoGira piani={4} ritaglia={4} interattivo={false} />
            </motion.div>
            <AnimazioneAnnaffia chiave={animazione} valore="+1" />
          </Pannello>
          <div className="mt-4 flex flex-wrap items-center gap-2"><EtichettaStoffa colore="verde">Oggi: {oggi} su 2</EtichettaStoffa><EtichettaStoffa>Albero: 214 annaffiate</EtichettaStoffa></div>
          <Tasto className="mt-4" onClick={annaffia} disabled={oggi >= 2}>{oggi >= 2 ? "A domani!" : "Annaffia"}</Tasto>
        </Sezione>

        {/* 4. Stesso albero per tutti */}
        <Sezione numero="4" titolo="Stesso albero per tutti" nota={<>L&apos;albero finito è <b>sempre lo stesso</b>: {POSTI} palline, {LUCI} luci, {TINSEL} tinsel. Cambia solo quanto vale una annaffiata: in un gruppo piccolo vale di più, in uno grande di meno, e così in 10 giorni ci arrivano tutti. Cambia anche quante palline puoi appendere: da solo, quante servono per coprire tutto l&apos;albero. Le annaffiate bonus del podio valgono la metà.</>}>
          <label className="flex flex-col gap-2 text-[15px] text-inchiostro">
            <span className="flex items-center justify-between"><span>Persone nel gruppo</span><EtichettaStoffa colore="verde">{persone}</EtichettaStoffa></span>
            <input type="range" min={2} max={50} value={persone} onChange={(e) => setPersone(Number(e.target.value))} className="h-11 w-full accent-vermiglio" />
          </label>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {[
              ["Una annaffiata", pct(valoreAnnaffiata(persone)) + " dell'albero"],
              ["Una bonus (podio)", pct(valoreAnnaffiata(persone) / 2)],
              ["Palline a testa", `fino a ${pallinePerPersona(persone)}`],
              ["Luci e tinsel a testa", `${filiPerPersona(persone)} + ${filiPerPersona(persone)}`],
            ].map(([a, b]) => (
              <div key={a} className="rounded-2xl bg-abete/10 p-3"><span className="block text-[13px] text-inchiostro/70">{a}</span><span className="block font-titolo text-lg leading-tight text-abete">{b}</span></div>
            ))}
          </div>
          <p className="mt-3 text-[14px] leading-snug text-inchiostro/70">Il calcolo usa le persone entrate quando si sblocca l&apos;albero. Chi non annaffia rallenta tutti: 10 giorni sono il minimo, se manca qualcuno ce ne vogliono di più. Con 50 persone i posti sono {POSTI}: si prendono finché ce n&apos;è.</p>
        </Sezione>

        {/* 5. L'albero che ruota */}
        <Sezione numero="5" titolo="L'albero che gira" nota="Trascina a destra e a sinistra: palline, luci e tinsel girano attorno all'albero, i posti (cerchietti) sono su tutti i lati. Girando, o scuotendo il telefono, le palline dondolano. Luci e tinsel fanno spirali in versi opposti e si incrociano.">
          <Pannello notte={notte}>
            <AlberoGira piani={PIANI} decorazioni={decorazioni} notte={notte} stella={stella} mostraPosti={posti} giraDaSolo={giraDaSolo} registraComandi={(c) => (comandi.current = c)} />
          </Pannello>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <EtichettaStoffa>{decorazioni.palline.filter(Boolean).length}/{POSTI} palline</EtichettaStoffa>
            <EtichettaStoffa>{decorazioni.luci.filter(Boolean).length}/{LUCI} luci</EtichettaStoffa>
            <EtichettaStoffa>{decorazioni.tinsel.filter(Boolean).length}/{TINSEL} tinsel</EtichettaStoffa>
          </div>
          <label className="mt-4 flex flex-col gap-1 text-[15px] text-inchiostro">
            <span className="flex items-center justify-between"><span>Quanto è addobbato</span><EtichettaStoffa colore="verde">{riempimento}%</EtichettaStoffa></span>
            <input type="range" min={0} max={100} step={5} value={riempimento} onChange={(e) => setRiempimento(Number(e.target.value))} className="h-11 w-full accent-vermiglio" />
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            <Chip attivo={notte} onClick={() => setNotte(!notte)}>Notte: solo le luci</Chip>
            <Chip attivo={stella} onClick={() => setStella(!stella)}>Stella in cima</Chip>
            <Chip attivo={posti} onClick={() => setPosti(!posti)}>Mostra i posti</Chip>
            <Chip attivo={giraDaSolo} onClick={() => setGiraDaSolo(!giraDaSolo)}>Gira da solo</Chip>
          </div>
          <Tasto tipo="secondario" className="mt-4" onClick={scuotiIlTelefono}>Scuoti il telefono (o tocca qui)</Tasto>
        </Sezione>

        {/* 6. Scatolone */}
        <Sezione numero="6" titolo="Il tuo scatolone «per natale»" nota="Compare sulla schermata dell'albero quando è cresciuto, sempre visto dall'alto. Passi il dito sullo scotch e si apre. Dentro ha gli scomparti, come i cassetti della bacheca: la targhetta dice quante cose hai e le cose galleggiano sparse. Tocca uno scomparto per aprire il cassetto.">
          <div className="rounded-[24px] bg-abete-scuro/90 p-4"><Scatolone onCassetto={(k) => setCassetto(k === "palline")} /></div>
          <p className="mt-3 text-[14px] leading-snug text-inchiostro/70">Il primo giorno dentro c&apos;è solo il kit di partenza (2 palline, 1 luce, 1 tinsel); il resto lo collezioni coi giochi. Ogni cosa si appende una volta sola: appena è sull&apos;albero sparisce dallo scatolone, e se la togli ritorna.</p>
          <p className="mt-5 font-titolo text-lg text-abete">Il cassetto delle palline{cassetto ? "" : " (tocca «Palline» sopra, dopo aver aperto)"}</p>
          <div className="mt-3 rounded-[24px] bg-abete-scuro/90 p-4 pb-8"><CassettoPalline palline={CONTENUTO_PROVA.palline} /></div>
          <p className="mt-3 text-[14px] leading-snug text-inchiostro/70">Tocchi una pallina e il suo nome compare in una pillola in basso, poi la trascini su un posto dell&apos;albero.</p>
        </Sezione>

        {/* 7. Catalogo */}
        <Sezione numero="7" titolo="Palline, luci, tinsel e stella" nota={<>Nove forme × dieci colori = 90 palline diverse, più 2 speciali. Si vincono facilmente: nei giochi il 1° ne prende <b>due insieme</b> (stesso colore e forma diversa, o stessa forma e colore diverso); il 2° e il 3° una a testa. Le speciali solo al 1°.</>}>
          <p className="font-titolo text-lg text-abete">Le nove forme</p>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {FORME.map((f, i) => (
              <div key={f} className="flex flex-col items-center"><PallinaCanvas p={{ forma: f, colore: COLORI[(i * 3) % 10] }} dimensione={58} sfondo="#2f5a3a" className="w-full max-w-14" /><span className="text-[11px] text-inchiostro/70">{f}</span></div>
            ))}
          </div>
          <p className="mt-4 font-titolo text-lg text-abete">I dieci colori</p>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {COLORI.map((c, i) => (
              <div key={c} className="flex flex-col items-center"><PallinaCanvas p={{ forma: i % 2 ? "goccia" : "tonda", colore: c }} dimensione={58} sfondo="#2f5a3a" className="w-full max-w-14" /><span className="text-[11px] text-inchiostro/70">{c}</span></div>
            ))}
          </div>
          <p className="mt-4 font-titolo text-lg text-abete">Il premio del 1°: due palline insieme</p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {[
              { t: "Stesso colore, forme diverse", a: { forma: "stella", colore: "turchese" }, b: { forma: "cuore", colore: "turchese" } },
              { t: "Stessa forma, colori diversi", a: { forma: "campana", colore: "oro" }, b: { forma: "campana", colore: "lilla" } },
            ].map((x) => (
              <div key={x.t} className="flex flex-col items-center gap-1 rounded-2xl bg-abete/10 p-2">
                <div className="flex"><PallinaCanvas p={x.a as Pallina} dimensione={56} /><PallinaCanvas p={x.b as Pallina} dimensione={56} /></div>
                <span className="text-center text-[12px] leading-tight text-inchiostro/80">{x.t}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 font-titolo text-lg text-abete">Speciali (solo 1° classificato)</p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {([{ forma: "tonda", colore: "olo" }, { forma: "stella", colore: "olo" }, { forma: "tonda", colore: "luminosa" }, { forma: "cuore", colore: "luminosa" }] as Pallina[]).map((p, i) => (
              <div key={i} className="flex flex-col items-center"><PallinaCanvas p={p} dimensione={64} sfondo={i < 2 ? "#2f5a3a" : "#1c3a26"} className="w-full max-w-16" /><span className="text-[11px] text-inchiostro/70">{i < 2 ? "olografica" : "illuminata"}</span></div>
            ))}
          </div>
          <p className="mt-4 font-titolo text-lg text-abete">Luci</p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {(Object.keys(COLORI_LUCI) as ColoreLuce[]).map((c) => (
              <div key={c} className="flex flex-col items-center">
                <svg viewBox="0 0 60 60" className="w-full max-w-14"><rect width="60" height="60" fill="#1c3a26" rx="8" /><path d="M6 22q24 20 48 0" fill="none" stroke="#000" strokeOpacity=".5" />{[0, 1, 2, 3].map((k) => <g key={k}><circle cx={12 + k * 12} cy={30 + Math.sin((k / 3) * Math.PI) * 6} r="8" fill={COLORI_LUCI[c]} opacity=".3" /><ellipse cx={12 + k * 12} cy={30 + Math.sin((k / 3) * Math.PI) * 6} rx="3.2" ry="4" fill={COLORI_LUCI[c]} /></g>)}</svg>
                <span className="text-[12px] text-inchiostro">{c}</span>
                <span className="text-[11px] text-inchiostro/60">{c === "oro" || c === "bianco" ? "solo 1°" : "anche 2° e 3°"}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 font-titolo text-lg text-abete">Tinsel</p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {(["rosso", "verde", "argento", "oro"] as ColoreTinsel[]).map((c, i) => (
              <div key={c} className="flex flex-col items-center gap-1">
                <div className="w-full rounded-2xl bg-[#3f7d4a] p-2"><TinselSvg colore={c} className="w-full" seme={11 + i * 5} /></div>
                <span className="text-[13px] text-inchiostro">{c}</span>
                <span className="text-[12px] text-inchiostro/60">{c === "oro" || c === "argento" ? "solo 1°" : "anche 2° e 3°"}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[14px] leading-snug text-inchiostro/70">Esempio di nome nella pillola del cassetto: «{nomePallina({ forma: "fiocco", colore: "argento" })}». Colori disponibili: {Object.keys(COLORI_PALLINE).join(", ")}.</p>
        </Sezione>
      </div>
    </main>
  );
}
