"use client";

// Sala prove: BOZZA GRAFICA dell'albero del gruppo (niente 3D, niente database, niente viene salvato).
// Serve a far approvare a Marzia come sarà fatto prima di costruirlo.
import { useState, type ReactNode } from "react";
import { Annaffiatoio, Albero, Campione, DefsAlbero, PallinaSvg, ScatoloneAperto, ScatoloneChiuso, StellaCima, TAGLIE, COLORI_LUCI, COLORI_TINSEL, FORME, type Pallina, type StatoAlbero, type Taglia } from "@/components/albero/disegni";
import { ToppaAvatar, lookIniziale } from "@/components/avatar";
import { EtichettaStoffa, Feltro, Icone, Tasto, TastoTondo, TestataInterna, TitoloRiquadro } from "@/components/ui";

const NOMI = ["Anna", "Bruno", "Carla", "Dario", "Elisa", "Fabio", "Gaia", "Luca"];
const PALETTE = ["vermiglio", "senape", "rosa", "crema", "azzurro"] as const;

// palline di prova: forme e colori vari
function palline(quante: number, offset = 0): (Pallina | null)[] {
  return Array.from({ length: quante }, (_, i) => ({ forma: ["tonda", "goccia", "stella", "cuore", "campana"][(i * 3 + offset) % 5] as Pallina["forma"], colore: PALETTE[(i * 2 + offset) % 5] }));
}
function riempi(t: Taglia, quante: number, extra?: Partial<StatoAlbero>): StatoAlbero {
  const p = palline(t.palline).map((b, i) => (i < quante ? b : null));
  if (quante > 6) p[3] = { forma: "tonda", colore: "olo" };
  if (quante > 10) p[8] = { forma: "stella", colore: "luminosa" };
  return {
    palline: p,
    luci: Array.from({ length: t.luci }, (_, i) => (i === 0 ? "oro" : i === 1 ? "rosso" : null)),
    tinsel: Array.from({ length: t.tinsel }, (_, i) => (i === 0 ? "rosso" : i === 1 ? "oro" : null)),
    ...extra,
  };
}

// La scena: albero + personaggi in cerchio attorno al vaso (quelli dietro più piccoli e dietro al vaso)
function Scena({ children, notte, personaggi = 6, annaffia = false, ritaglia = 0 }: { children: ReactNode; notte: boolean; personaggi?: number; annaffia?: boolean; ritaglia?: number }) {
  const gente = NOMI.slice(0, personaggi).map((n, i) => {
    const a = Math.PI * 0.5 + (i / personaggi) * Math.PI * 2 + 0.35;
    const dietro = Math.sin(a) < -0.05;
    return { n, x: 50 + Math.cos(a) * 43, y: (ritaglia ? 99 : 99.5) + Math.sin(a) * 3.2, dietro };
  });
  const toppa = (g: (typeof gente)[number]) => (
    <span key={g.n} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${g.x}%`, top: `${g.y}%`, zIndex: g.dietro ? 0 : 20, transform: `translate(-50%,-50%) scale(${g.dietro ? 0.78 : 1})` }}>
      <ToppaAvatar look={lookIniziale(g.n)} dimensione={40} nome={g.n} />
    </span>
  );
  return (
    <div className={`relative overflow-hidden rounded-[28px] pb-10 ${notte ? "bg-[#0d1a11]" : "bg-feltro"} transition-colors duration-500`} style={{ boxShadow: "inset 0 -4px 10px rgba(0,0,0,.15)" }}>
      <span className="pointer-events-none absolute inset-[5px] rounded-[23px] border-2 border-dashed opacity-30" style={{ borderColor: notte ? "#f3e8cf" : "#2c4a32" }} />
      <div className="relative mx-auto w-full" style={{ aspectRatio: ritaglia ? `300 / ${360 - Math.max(-36, 304 - (ritaglia - 1) * 38 - 58 - 70)}` : "300 / 396" }}>
        {gente.filter((g) => g.dietro).map(toppa)}
        <div className="absolute inset-0 z-10">{children}</div>
        {gente.filter((g) => !g.dietro).map(toppa)}
        {annaffia && (
          <div className="absolute top-[44%] left-[8%] z-30 w-28 -rotate-6">
            <Annaffiatoio />
          </div>
        )}
      </div>
    </div>
  );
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

export default function ProvaAlbero() {
  const [notte, setNotte] = useState(false);
  const [giorno, setGiorno] = useState(6);
  const [oggi, setOggi] = useState(0);
  const [goccia, setGoccia] = useState(false);
  const [scatola, setScatola] = useState<0 | 1 | 2>(0);
  const pianiGiorno = Math.round((giorno / 10) * 5); // gruppo medio: 5 piani a fine crescita

  const annaffia = () => {
    if (oggi >= 2) return;
    setOggi(oggi + 1);
    setGoccia(true);
    setTimeout(() => setGoccia(false), 1300);
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-16">
      <DefsAlbero />
      <TestataInterna indietro="/prove" etichettaIndietro="Torna alla sala prove" contesto="Sala prove · bozza grafica · niente viene salvato" titolo="L'albero del gruppo" sottotitolo="Disegni di come sarà (nella versione vera sarà in 3D e si girerà col dito: stessa forma, stessi colori)." />
      <div className="mt-6 flex flex-col gap-6">
        {/* 1. La card nella pagina del gruppo */}
        <Sezione numero="1" titolo="La card nella pagina del gruppo" nota="Sta sotto Santa Chat e Mini giochi, a tutta larghezza. Tre momenti: bloccata, in crescita, scatolone pronto.">
          <div className="flex flex-col gap-4">
            <div className="feltro cliccabile flex items-center gap-4 p-4 opacity-55" style={{ ["--fondo-feltro" as string]: "#f1e4c8" }}>
              <div className="relative w-20 flex-none"><Albero piani={0} mostraSlot={false} /><span className="absolute -right-1 bottom-1 flex size-6 items-center justify-center rounded-full bg-vermiglio text-crema [&>svg]:size-3.5 [&>svg]:fill-none [&>svg]:stroke-current [&>svg]:stroke-[2.6]">{Icone.lucchetto}</span></div>
              <div><span className="block font-titolo text-lg leading-tight text-abete">L&apos;albero del gruppo</span><span className="mt-1 block text-sm leading-snug text-inchiostro/70">Si apre quando tutti hanno fatto il sondaggio e messo qualcosa in bacheca. Mancano: Bruno, Gaia.</span></div>
            </div>
            <div className="feltro cliccabile flex items-center gap-4 p-4">
              <div className="w-20 flex-none"><Albero piani={3} mostraSlot={false} /></div>
              <div><span className="block font-titolo text-lg leading-tight text-abete">Fai crescere e addobba l&apos;albero del gruppo</span><span className="mt-2 flex flex-wrap gap-2"><EtichettaStoffa colore="verde">Giorno 4 di 10</EtichettaStoffa><EtichettaStoffa>2 annaffiate oggi</EtichettaStoffa></span></div>
            </div>
            <div className="feltro cliccabile flex items-center gap-4 p-4">
              <div className="w-20 flex-none"><Albero piani={5} mostraSlot={false} /></div>
              <div><span className="block font-titolo text-lg leading-tight text-abete">Il tuo scatolone è pronto</span><span className="mt-2 flex flex-wrap gap-2"><EtichettaStoffa colore="vermiglio">È cresciuto!</EtichettaStoffa><EtichettaStoffa>Palline 12/20</EtichettaStoffa></span></div>
            </div>
          </div>
        </Sezione>

        {/* 2. Crescita */}
        <Sezione numero="2" titolo="Come cresce in 10 giorni" nota="Parte dal vaso con un germoglio e ogni piano nasce con le annaffiate. Sposta il cursore per vedere i giorni.">
          <Scena notte={false} personaggi={0} ritaglia={5}>
            <Albero piani={pianiGiorno} ritaglia={5} />
          </Scena>
          <label className="mt-4 flex flex-col gap-2 text-[15px] text-inchiostro">
            <span className="flex items-center justify-between"><span>Giorno</span><EtichettaStoffa colore="verde">{giorno} di 10</EtichettaStoffa></span>
            <input type="range" min={0} max={10} value={giorno} onChange={(e) => setGiorno(Number(e.target.value))} className="h-11 w-full accent-vermiglio" />
          </label>
          <div className="mt-3 grid grid-cols-6 items-end gap-1">
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="flex flex-col items-center"><Albero piani={n} mostraSlot={false} className="w-full" ritaglia={5} /><span className="text-[11px] text-inchiostro/60">{n === 0 ? "seme" : `${n}°`}</span></div>
            ))}
          </div>
        </Sezione>

        {/* 3. Annaffiare */}
        <Sezione numero="3" titolo="Annaffiare" nota="Due annaffiate al giorno a testa (ora italiana). Si vedono in diretta anche quelle degli altri: il loro personaggio versa l'acqua.">
          <Scena notte={false} personaggi={6} annaffia={goccia} ritaglia={3}>
            <Albero piani={3} ritaglia />
          </Scena>
          <div className="mt-4 flex flex-wrap items-center gap-2"><EtichettaStoffa colore="verde">Oggi: {oggi} su 2</EtichettaStoffa><EtichettaStoffa>Albero: 214 annaffiate</EtichettaStoffa></div>
          <Tasto className="mt-4" onClick={annaffia} disabled={oggi >= 2}>{oggi >= 2 ? "A domani!" : "Annaffia"}</Tasto>
        </Sezione>

        {/* 4. Taglie */}
        <Sezione numero="4" titolo="Dieci giorni per tutti, alberi diversi" nota={<>Tutti crescono per 10 giorni, ma l&apos;albero diventa grande quanto le annaffiate ricevute: <b>10 annaffiate = 1 posto per una pallina</b> (le bonus valgono metà). Quindi i posti sono sempre quelli di chi ha davvero partecipato. Stessa scala: scorri →</>}>
          <div className="-mx-2 flex snap-x gap-3 overflow-x-auto px-2 pb-2">
            {[
              { t: TAGLIE.minuscolo, chi: "3 attivi su 20", n: 1 },
              { t: TAGLIE.piccolo, chi: "5 persone attive", n: 3 },
              { t: TAGLIE.medio, chi: "10 persone attive", n: 6 },
              { t: TAGLIE.grande, chi: "20 persone attive", n: 14 },
            ].map(({ t, chi, n }) => (
              <div key={chi} className="flex w-52 flex-none snap-center flex-col items-center gap-2">
                <div className="w-full rounded-[20px] bg-feltro p-1 ring-2 ring-abete/15"><Albero piani={t.piani} taglia={t} stato={riempi(t, n)} /></div>
                <EtichettaStoffa colore="verde">{chi}</EtichettaStoffa>
                <span className="text-center text-[13px] leading-tight text-inchiostro/80">{t.palline} palline · {t.luci} luci · {t.tinsel} tinsel</span>
              </div>
            ))}
          </div>
        </Sezione>

        {/* 5. Addobbato di giorno, con gli slot */}
        <Sezione numero="5" titolo="L'albero addobbato" nota="I cerchietti tratteggiati sono i posti liberi: si tocca la decorazione nello scatolone e si trascina su un posto (il più vicino la prende). Luci e tinsel hanno i loro festoni. In alto la stella, per chi ha perso di più.">
          <Scena notte={notte} personaggi={7}>
            <Albero piani={TAGLIE.grande.piani} taglia={TAGLIE.grande} stato={riempi(TAGLIE.grande, 27, { luci: ["oro", "rosso", null, null], tinsel: ["rosso", "argento", "oro", null] })} notte={notte} />
          </Scena>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <EtichettaStoffa>27/40 palline</EtichettaStoffa>
            <EtichettaStoffa>2/4 luci</EtichettaStoffa>
            <EtichettaStoffa>3/4 tinsel</EtichettaStoffa>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <TastoTondo etichetta={notte ? "Accendi la luce della stanza" : "Spegni la luce: solo le luci dell'albero"} icona={notte ? <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.500" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.900 4.900l2.100 2.100M17 17l2.100 2.100M4.900 19.100L7 17M17 7l2.100-2.100" /></svg> : <svg viewBox="0 0 24 24"><path d="M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z" /></svg>} onClick={() => setNotte(!notte)} />
            <span className="text-[15px] text-inchiostro/80">{notte ? "Solo le luci accese. Tocca per riaccendere la stanza." : "Interruttore: spegni la stanza e guarda solo le luci."}</span>
          </div>
        </Sezione>

        {/* 6. Di notte (sempre visibile) */}
        <Sezione numero="6" titolo="Di notte, solo le luci" nota="Con l'interruttore: l'albero scompare e restano le luci, il tinsel che luccica, le palline illuminate e la stella. La pallina illuminata (premio) brilla anche di giorno.">
          <Scena notte personaggi={7}>
            <Albero piani={TAGLIE.grande.piani} taglia={TAGLIE.grande} stato={riempi(TAGLIE.grande, 27, { luci: ["oro", "rosso", "verde", "bianco"], tinsel: ["rosso", "argento", "oro", "verde"] })} notte stella />
          </Scena>
        </Sezione>

        {/* 7. Scatolone */}
        <Sezione numero="7" titolo="Il tuo scatolone «per natale»" nota="Compare quando l'albero ha finito di crescere: uno a testa. Prima volta: passi il dito sullo scotch per tagliarlo, poi si apre e dentro ci sono gli scomparti.">
          <div className="flex gap-2">
            {(["Scotch", "Aperto", "Scomparti"] as const).map((n, i) => (
              <button key={n} onClick={() => setScatola(i === 0 ? 0 : i === 1 ? 1 : 2)} className={`tasto-toppa cliccabile flex-1 rounded-full px-3 py-2 text-[15px] ${scatola === i ? "stoffa-vermiglio" : "stoffa-chiara"}`} style={{ width: "auto", minHeight: 44 }}>
                {n}
              </button>
            ))}
          </div>
          <div className="relative mt-4 rounded-[24px] bg-abete-scuro/90 p-3">
            {scatola === 0 && (
              <div className="relative">
                <ScatoloneChiuso className="w-full" />
                <svg viewBox="0 0 280 230" className="pointer-events-none absolute inset-0 w-full" aria-hidden="true"><path d="M140 40 C150 70 128 100 140 150" fill="none" stroke="#f3e8cf" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 8" /><path d="M134 140l6 14 7 -14" fill="none" stroke="#f3e8cf" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <span className="absolute right-2 bottom-2"><EtichettaStoffa colore="crema">Passa il dito sullo scotch</EtichettaStoffa></span>
              </div>
            )}
            {scatola === 1 && <ScatoloneChiuso className="w-full" aperto />}
            {scatola === 2 && <ScatoloneAperto className="w-full" />}
          </div>
          {scatola === 2 && (
            <div className="mt-3 flex flex-wrap gap-2">
              <EtichettaStoffa>Palline 2/2</EtichettaStoffa>
              <EtichettaStoffa>Luci 1/1</EtichettaStoffa>
              <EtichettaStoffa>Tinsel 1/1</EtichettaStoffa>
              <EtichettaStoffa colore="vermiglio">Vinti nei giochi</EtichettaStoffa>
            </div>
          )}
          <p className="mt-3 text-[14px] leading-snug text-inchiostro/70">Dentro all&apos;inizio: 2 palline, 1 luce e 1 tinsel (rosso o verde, alternati tra una persona e l&apos;altra). Lo scomparto tratteggiato si riempie con i doni dei mini giochi.</p>
        </Sezione>

        {/* 8. Catalogo */}
        <Sezione numero="8" titolo="Palline, luci, tinsel e stella" nota="Cinque forme × cinque colori del sito. In ogni gioco 1°, 2° e 3° vincono una pallina diversa. Le speciali (olografica e illuminata) solo al 1°. Luci e tinsel oro/argento solo ai primi; rossi e verdi anche a 2° e 3°.">
          <p className="font-titolo text-lg text-abete">Palline</p>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {FORME.map((f, i) => (
              <Campione key={f} nome={f}><rect width="60" height="60" fill="#2f5a3a" rx="8" /><PallinaSvg x={30} y={34} r={15} p={{ forma: f, colore: PALETTE[i] }} cucita /></Campione>
            ))}
            {FORME.map((f, i) => (
              <Campione key={f + "b"} nome=""><rect width="60" height="60" fill="#2f5a3a" rx="8" /><PallinaSvg x={30} y={34} r={15} p={{ forma: f, colore: PALETTE[(i + 2) % 5] }} cucita /></Campione>
            ))}
          </div>
          <p className="mt-4 font-titolo text-lg text-abete">Speciali (solo 1° classificato)</p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            <Campione nome="Olografica"><rect width="60" height="60" fill="#2f5a3a" rx="8" /><PallinaSvg x={30} y={34} r={16} p={{ forma: "tonda", colore: "olo" }} cucita /></Campione>
            <Campione nome="Olografica"><rect width="60" height="60" fill="#2f5a3a" rx="8" /><PallinaSvg x={30} y={34} r={16} p={{ forma: "stella", colore: "olo" }} cucita /></Campione>
            <Campione nome="Illuminata"><rect x="0" y="0" width="60" height="60" fill="#1c3a26" rx="8" /><PallinaSvg x={30} y={34} r={13} p={{ forma: "tonda", colore: "luminosa" }} /></Campione>
            <Campione nome="Illuminata"><rect x="0" y="0" width="60" height="60" fill="#1c3a26" rx="8" /><PallinaSvg x={30} y={34} r={13} p={{ forma: "cuore", colore: "luminosa" }} /></Campione>
          </div>
          <p className="mt-4 font-titolo text-lg text-abete">Luci</p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {(Object.keys(COLORI_LUCI) as (keyof typeof COLORI_LUCI)[]).map((c) => (
              <Campione key={c} nome={c} nota={c === "oro" || c === "bianco" ? "solo 1°" : "anche 2° e 3°"}>
                <rect x="0" y="0" width="60" height="60" fill="#1c3a26" rx="8" />
                <path d="M6 22q24 20 48 0" fill="none" stroke="#000" strokeOpacity=".5" />
                {[0, 1, 2, 3].map((k) => <g key={k}><circle cx={12 + k * 12} cy={30 + Math.sin((k / 3) * Math.PI) * 6} r="8" fill={COLORI_LUCI[c]} opacity=".3" /><ellipse cx={12 + k * 12} cy={30 + Math.sin((k / 3) * Math.PI) * 6} rx="3.200" ry="4" fill={COLORI_LUCI[c]} /></g>)}
              </Campione>
            ))}
          </div>
          <p className="mt-4 font-titolo text-lg text-abete">Tinsel</p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {(Object.keys(COLORI_TINSEL) as (keyof typeof COLORI_TINSEL)[]).map((c) => (
              <Campione key={c} nome={c} nota={c === "oro" || c === "argento" ? "solo 1°" : "anche 2° e 3°"}>
                <rect x="0" y="0" width="60" height="60" fill="#3f7d4a" rx="8" />
                <path d="M6 40C18 18 28 52 54 20" fill="none" stroke="#000" strokeOpacity=".25" strokeWidth="9" strokeLinecap="round" transform="translate(0 1.500)" />
                <path d="M6 40C18 18 28 52 54 20" fill="none" stroke={COLORI_TINSEL[c]} strokeWidth="8" strokeLinecap="round" />
                <path d="M6 40C18 18 28 52 54 20" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="2.600" strokeLinecap="round" strokeDasharray="1.500 4" />
              </Campione>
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
