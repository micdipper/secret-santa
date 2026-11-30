"use client";

// Sala prove: BOZZA dell'albero del gruppo (niente database, niente viene salvato).
// Serve a far approvare a Marzia come sarà fatto prima di costruirlo davvero.
import dynamic from "next/dynamic";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Annaffiatoio, Albero, Campione, DefsAlbero, PallinaSvg, StellaCima } from "@/components/albero/disegni";
import type { Comandi3D } from "@/components/albero/albero-3d";
import { Scatolone } from "@/components/albero/scatolone";
import { TinselSvg } from "@/components/albero/tinsel";
import { COLORI_LUCI, FORME, TAGLIE, type ColoreLuce, type ColoreTinsel, type Pallina } from "@/lib/albero";
import { EtichettaStoffa, Feltro, Icone, Tasto, TestataInterna, TitoloRiquadro } from "@/components/ui";

// three si carica solo qui, quando serve
const Albero3D = dynamic(() => import("@/components/albero/albero-3d"), { ssr: false, loading: () => <div className="grid h-full place-items-center text-sm text-inchiostro/60">Carico l&apos;albero…</div> });

const PALETTE = ["vermiglio", "senape", "rosa", "crema", "azzurro"] as const;
const LUCI_PROVA: ColoreLuce[] = ["oro", "rosso", "verde", "bianco"];
const TINSEL_PROVA: ColoreTinsel[] = ["rosso", "argento", "oro", "verde"];

function pallineDiProva(totali: number, riempite: number): (Pallina | null)[] {
  return Array.from({ length: totali }, (_, i) => {
    if (i >= riempite) return null;
    if (i === 3) return { forma: "tonda", colore: "olo" };
    if (i === 11) return { forma: "stella", colore: "luminosa" };
    return { forma: FORME[(i * 3) % 5], colore: PALETTE[(i * 2 + (i > 9 ? 1 : 0)) % 5] };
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

// interruttore a pillola (cliccabile = in rilievo)
function Chip({ attivo, onClick, children }: { attivo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={attivo} className={`cliccabile ${attivo ? "stoffa-vermiglio" : "stoffa-chiara"} min-h-11 rounded-full px-4 text-[15px]`}>
      {children}
    </button>
  );
}

export default function ProvaAlbero() {
  const [giorno, setGiorno] = useState(6);
  const [oggi, setOggi] = useState(0);
  const [goccia, setGoccia] = useState(false);
  // l'albero in 3D
  const [chiave, setChiave] = useState<"minuscolo" | "medio" | "grande" | "enorme">("grande");
  const [riempimento, setRiempimento] = useState(65);
  const [notte, setNotte] = useState(false);
  const [stella, setStella] = useState(false);
  const [posti, setPosti] = useState(true);
  const [giraDaSolo, setGiraDaSolo] = useState(true);
  const comandi = useRef<Comandi3D | null>(null);

  const taglia = TAGLIE[chiave];
  const palline = useMemo(() => pallineDiProva(taglia.palline, Math.round((taglia.palline * riempimento) / 100)), [taglia, riempimento]);
  const luci = useMemo(() => Array.from({ length: taglia.luci }, (_, i) => (i === taglia.luci - 1 && riempimento < 100 ? null : LUCI_PROVA[i])), [taglia, riempimento]);
  const tinsel = useMemo(() => Array.from({ length: taglia.tinsel }, (_, i) => (i === taglia.tinsel - 1 && riempimento < 100 ? null : TINSEL_PROVA[i])), [taglia, riempimento]);

  const pianiGiorno = Math.round((giorno / 10) * 5);
  const annaffia = () => {
    if (oggi >= 2) return;
    setOggi(oggi + 1);
    setGoccia(true);
    setTimeout(() => setGoccia(false), 1300);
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
      <DefsAlbero />
      <TestataInterna indietro="/prove" etichettaIndietro="Torna alla sala prove" contesto="Sala prove · bozza · niente viene salvato" titolo="L'albero del gruppo" sottotitolo="Le sezioni 1-4 sono ancora disegni; dalla 5 l'albero è vero 3D e si gira col dito." />
      <div className="mt-6 flex flex-col gap-6">
        {/* 1. La card nella pagina del gruppo */}
        <Sezione numero="1" titolo="La card nella pagina del gruppo" nota="Sta sotto Santa Chat e Mini giochi, a tutta larghezza. Tre momenti: bloccata, in crescita, scatolone pronto.">
          <div className="flex flex-col gap-4">
            <div className="feltro cliccabile flex items-center gap-4 p-4 opacity-55">
              <div className="relative w-20 flex-none"><Albero piani={0} mostraSlot={false} ritaglia /><span className="absolute -right-1 bottom-1 flex size-6 items-center justify-center rounded-full bg-vermiglio text-crema [&>svg]:size-3.5 [&>svg]:fill-none [&>svg]:stroke-current [&>svg]:stroke-[2.6]">{Icone.lucchetto}</span></div>
              <div><span className="block font-titolo text-lg leading-tight text-abete">L&apos;albero del gruppo</span><span className="mt-1 block text-sm leading-snug text-inchiostro/70">Si apre quando tutti hanno fatto il sondaggio e messo qualcosa in bacheca. Mancano: Bruno, Gaia.</span></div>
            </div>
            <div className="feltro cliccabile flex items-center gap-4 p-4">
              <div className="w-20 flex-none"><Albero piani={3} mostraSlot={false} ritaglia /></div>
              <div><span className="block font-titolo text-lg leading-tight text-abete">Fai crescere e addobba l&apos;albero del gruppo</span><span className="mt-2 flex flex-wrap gap-2"><EtichettaStoffa colore="verde">Giorno 4 di 10</EtichettaStoffa><EtichettaStoffa>2 annaffiate oggi</EtichettaStoffa></span></div>
            </div>
            <div className="feltro cliccabile flex items-center gap-4 p-4">
              <div className="w-20 flex-none"><Albero piani={5} mostraSlot={false} ritaglia /></div>
              <div><span className="block font-titolo text-lg leading-tight text-abete">Il tuo scatolone è pronto</span><span className="mt-2 flex flex-wrap gap-2"><EtichettaStoffa colore="vermiglio">È cresciuto!</EtichettaStoffa><EtichettaStoffa>Palline 12/20</EtichettaStoffa></span></div>
            </div>
          </div>
        </Sezione>

        {/* 2. Crescita */}
        <Sezione numero="2" titolo="Come cresce in 10 giorni" nota="Parte dal vaso con un germoglio e ogni piano nasce con le annaffiate. Sposta il cursore per vedere i giorni.">
          <div className="rounded-[24px] bg-feltro p-2 ring-2 ring-abete/15"><Albero piani={pianiGiorno} ritaglia={5} mostraSlot={false} className="w-full" /></div>
          <label className="mt-4 flex flex-col gap-2 text-[15px] text-inchiostro">
            <span className="flex items-center justify-between"><span>Giorno</span><EtichettaStoffa colore="verde">{giorno} di 10</EtichettaStoffa></span>
            <input type="range" min={0} max={10} value={giorno} onChange={(e) => setGiorno(Number(e.target.value))} className="h-11 w-full accent-vermiglio" />
          </label>
        </Sezione>

        {/* 3. Annaffiare */}
        <Sezione numero="3" titolo="Annaffiare" nota="Due annaffiate al giorno a testa (ora italiana). Gli altri li vedremo in diretta: dove mettere i personaggi lo decidiamo nella schermata vera.">
          <div className="relative rounded-[24px] bg-feltro p-2 ring-2 ring-abete/15">
            <Albero piani={3} ritaglia mostraSlot={false} className="w-full" />
            {goccia && <div className="absolute top-[26%] left-[6%] w-28 -rotate-6"><Annaffiatoio /></div>}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2"><EtichettaStoffa colore="verde">Oggi: {oggi} su 2</EtichettaStoffa><EtichettaStoffa>Albero: 214 annaffiate</EtichettaStoffa></div>
          <Tasto className="mt-4" onClick={annaffia} disabled={oggi >= 2}>{oggi >= 2 ? "A domani!" : "Annaffia"}</Tasto>
        </Sezione>

        {/* 4. Taglie */}
        <Sezione numero="4" titolo="Dieci giorni per tutti, alberi diversi" nota={<>Tutti crescono per 10 giorni, ma l&apos;albero diventa grande quanto le annaffiate ricevute: <b>10 annaffiate = 1 posto per una pallina</b> (le bonus valgono metà). Il massimo sono <b>{TAGLIE.enorme.palline} posti</b> (30 persone attive): oltre, l&apos;albero non cresce più. Stessa scala: scorri →</>}>
          <div className="-mx-2 flex snap-x gap-3 overflow-x-auto px-2 pb-2">
            {[
              { t: TAGLIE.minuscolo, chi: "3 attivi su 20" },
              { t: TAGLIE.piccolo, chi: "5 persone attive" },
              { t: TAGLIE.medio, chi: "10 persone attive" },
              { t: TAGLIE.grande, chi: "20 persone attive" },
              { t: TAGLIE.enorme, chi: "30 o più attive" },
            ].map(({ t, chi }) => (
              <div key={chi} className="flex w-44 flex-none snap-center flex-col items-center gap-2">
                <div className="w-full rounded-[20px] bg-feltro p-1 ring-2 ring-abete/15"><Albero piani={t.piani} mostraSlot={false} /></div>
                <EtichettaStoffa colore="verde">{chi}</EtichettaStoffa>
                <span className="text-center text-[13px] leading-tight text-inchiostro/80">{t.palline} palline · {t.luci} luci · {t.tinsel} tinsel</span>
              </div>
            ))}
          </div>
        </Sezione>

        {/* 5. L'albero in 3D */}
        <Sezione numero="5" titolo="L'albero in 3D" nota="Trascina per girarlo: i posti per le palline (cerchietti) sono su tutti i lati. Luci e tinsel fanno spirali lungo tutto l'albero, in versi opposti, quindi si incrociano; si fermano a metà per lasciare posto agli altri fili.">
          <div className={`relative overflow-hidden rounded-[28px] transition-colors duration-500 ${notte ? "bg-[#0d1a11]" : "bg-feltro"}`} style={{ boxShadow: "inset 0 -4px 10px rgba(0,0,0,.15)" }}>
            <span className="pointer-events-none absolute inset-[5px] z-10 rounded-[23px] border-2 border-dashed opacity-30" style={{ borderColor: notte ? "#f3e8cf" : "#2c4a32" }} />
            <div className="h-[520px] w-full">
              <Albero3D className="h-full w-full" taglia={taglia} palline={palline} luci={luci} tinsel={tinsel} notte={notte} mostraPosti={posti} stella={stella} giraDaSolo={giraDaSolo} registraComandi={(c) => (comandi.current = c)} />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <EtichettaStoffa>{palline.filter(Boolean).length}/{taglia.palline} palline</EtichettaStoffa>
            <EtichettaStoffa>{luci.filter(Boolean).length}/{taglia.luci} luci</EtichettaStoffa>
            <EtichettaStoffa>{tinsel.filter(Boolean).length}/{taglia.tinsel} tinsel</EtichettaStoffa>
          </div>
          <p className="mt-4 text-[15px] text-inchiostro">Dimensione dell&apos;albero</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(["minuscolo", "medio", "grande", "enorme"] as const).map((k) => (
              <Chip key={k} attivo={chiave === k} onClick={() => setChiave(k)}>{TAGLIE[k].palline} posti</Chip>
            ))}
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
        <Sezione numero="6" titolo="Il tuo scatolone «per natale»" nota="Compare sulla schermata dell'albero quando è cresciuto, sempre visto dall'alto. Prima volta: passi il dito sullo scotch dall'alto in basso e si apre. Le cose dentro galleggiano, sparse e un po' storte. Da lì le trascinerai sull'albero.">
          <div className="rounded-[24px] bg-abete-scuro/90 p-4"><Scatolone /></div>
          <p className="mt-3 text-[14px] leading-snug text-inchiostro/70">All&apos;inizio dentro: 2 palline, 1 luce e 1 tinsel (rosso o verde, alternati tra una persona e l&apos;altra). Lo scomparto tratteggiato si riempie coi doni dei mini giochi.</p>
          <p className="mt-4 text-[15px] text-inchiostro">Com&apos;è dopo l&apos;apertura:</p>
          <div className="mt-2 rounded-[24px] bg-abete-scuro/90 p-4"><Scatolone aperto /></div>
        </Sezione>

        {/* 7. Catalogo */}
        <Sezione numero="7" titolo="Palline, luci, tinsel e stella" nota="Cinque forme × cinque colori del sito. In ogni gioco 1°, 2° e 3° vincono una pallina diversa; le speciali (olografica e illuminata) solo il 1°. Luci e tinsel oro/argento solo ai primi; rossi e verdi anche a 2° e 3°.">
          <p className="font-titolo text-lg text-abete">Palline</p>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {FORME.flatMap((f, i) => [0, 2].map((o) => ({ f, c: PALETTE[(i + o) % 5], k: f + o }))).map(({ f, c, k }) => (
              <Campione key={k} nome=""><rect width="60" height="60" fill="#2f5a3a" rx="8" /><PallinaSvg x={30} y={34} r={15} p={{ forma: f, colore: c }} /></Campione>
            ))}
          </div>
          <p className="mt-4 font-titolo text-lg text-abete">Speciali (solo 1° classificato)</p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            <Campione nome="Olografica"><rect width="60" height="60" fill="#2f5a3a" rx="8" /><PallinaSvg x={30} y={34} r={16} p={{ forma: "tonda", colore: "olo" }} /></Campione>
            <Campione nome="Olografica"><rect width="60" height="60" fill="#2f5a3a" rx="8" /><PallinaSvg x={30} y={34} r={16} p={{ forma: "stella", colore: "olo" }} /></Campione>
            <Campione nome="Illuminata"><rect width="60" height="60" fill="#1c3a26" rx="8" /><PallinaSvg x={30} y={34} r={13} p={{ forma: "tonda", colore: "luminosa" }} /></Campione>
            <Campione nome="Illuminata"><rect width="60" height="60" fill="#1c3a26" rx="8" /><PallinaSvg x={30} y={34} r={13} p={{ forma: "cuore", colore: "luminosa" }} /></Campione>
          </div>
          <p className="mt-4 font-titolo text-lg text-abete">Luci</p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {(Object.keys(COLORI_LUCI) as ColoreLuce[]).map((c) => (
              <Campione key={c} nome={c} nota={c === "oro" || c === "bianco" ? "solo 1°" : "anche 2° e 3°"}>
                <rect width="60" height="60" fill="#1c3a26" rx="8" />
                <path d="M6 22q24 20 48 0" fill="none" stroke="#000" strokeOpacity=".5" />
                {[0, 1, 2, 3].map((k) => <g key={k}><circle cx={12 + k * 12} cy={30 + Math.sin((k / 3) * Math.PI) * 6} r="8" fill={COLORI_LUCI[c]} opacity=".3" /><ellipse cx={12 + k * 12} cy={30 + Math.sin((k / 3) * Math.PI) * 6} rx="3.200" ry="4" fill={COLORI_LUCI[c]} /></g>)}
              </Campione>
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
          <p className="mt-4 font-titolo text-lg text-abete">Stella luminosa</p>
          <div className="mt-2 flex items-center gap-4">
            <svg viewBox="0 0 100 100" className="size-24 flex-none rounded-2xl bg-abete-scuro"><StellaCima x={50} y={68} notte /></svg>
            <p className="text-[15px] leading-snug text-inchiostro/80">Per chi ha perso di più tra chi li ha giocati tutti. Sulla card: «Non è un premio di consolazione: te lo sei meritato, ci hai provato fino alla fine.»</p>
          </div>
        </Sezione>
      </div>
    </main>
  );
}
