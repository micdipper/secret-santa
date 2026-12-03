"use client";

// BOZZE dei doni nuovi (PIANO-GIOCHI.md sezione 12): disegni da far approvare a Marzia PRIMA di entrare nel sito.
// Niente di questo è collegato ad Avatar o al database: i disegni sono sovrapposti al personaggio vero (viewBox 0 0 100 100).
// Quando Marzia approva, ogni pezzo diventa un componente dentro components/avatar.tsx (come CappelloCowboy, Paraorecchie…).
import { Avatar, LOOK_BASE, MAGLIONI, type Look } from "@/components/avatar";

// Colori nuovi solo per la bozza (nel sito andranno in COLORI_CAPELLI e MAGLIONI, in coda)
const BORDO = "#a8321f";
const MARRONE_ZENZERO = "#8c5a2f";
const PANNA_LANA = "#c8b08a"; // lana color avena (si stacca dalla toppa crema)
for (const c of [PANNA_LANA, BORDO, MARRONE_ZENZERO]) if (!MAGLIONI.includes(c)) MAGLIONI.push(c);
const IDX_ZENZERO = MAGLIONI.indexOf(MARRONE_ZENZERO);
const IDX_BORDO = MAGLIONI.indexOf(BORDO);
const IDX_LANA = MAGLIONI.indexOf(PANNA_LANA);

const base: Look = { ...LOOK_BASE, pelle: 1, capelli: 0, coloreCapelli: 1, maglione: 1 };

// ---- i disegni (sovrapposti) ----
function Bigodini() {
  const rulli: [number, number, number, string][] = [[33, 31, -52, "#f4a9c4"], [37.5, 22, -30, "#7fd3ff"], [46, 17.5, -8, "#f6c94a"], [56, 17.5, 10, "#9dff8a"], [64, 22, 32, "#f4a9c4"], [68, 31, 52, "#7fd3ff"], [50, 25, 0, "#f6c94a"]];
  return (
    <g>
      {/* la chioma, piena: castano, con due ciocche ai lati */}
      <path d="M26 50c-4-22 7-34 24-34s28 12 24 34c-1-6-4-11-8-14-4 3-9 4-16 4s-12-1-16-4c-4 3-7 8-8 14z" fill="#5a3520" />
      <circle cx="28.5" cy="55" r="3.6" fill="#5a3520" />
      <circle cx="71.5" cy="55" r="3.6" fill="#5a3520" />
      {rulli.map(([x, y, a, c], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${a})`}>
          <rect x="-6.4" y="-4.1" width="12.8" height="8.2" rx="4.1" fill={c} stroke="#7a5a3a" strokeWidth=".6" />
          <path d="M-3.6 -4.1v8.2M0 -4.1v8.2M3.6 -4.1v8.2" stroke="#fff" strokeOpacity=".65" strokeWidth=".8" />
        </g>
      ))}
    </g>
  );
}

function CappelloRegalo() {
  return (
    <g transform="rotate(-6 50 24)">
      <rect x="33" y="17" width="34" height="13" rx="1.5" fill="#e5481e" />
      <path d="M35 27.5h30" stroke="#fbf6ea" strokeWidth=".7" strokeDasharray="2 1.6" opacity=".75" />
      <rect x="30.5" y="12" width="39" height="6.5" rx="1.5" fill="#c0392b" />
      <rect x="47" y="12" width="6" height="18" fill="#fbf6ea" />
      <path d="M50 12c-4-8-13-7-12-1.2.9 3.4 6.4 2.8 12 1.2zM50 12c4-8 13-7 12-1.2-.9 3.4-6.4 2.8-12 1.2z" fill="#fbf6ea" stroke="#cdbb94" strokeWidth=".5" />
      <circle cx="50" cy="12" r="2.2" fill="#f3e8cf" stroke="#cdbb94" strokeWidth=".4" />
    </g>
  );
}

function BerrettoCapotreno() {
  return (
    <g transform="rotate(-4 50 28)">
      <path d="M32.5 29c-2.5-10 0-16.5 6.5-17.5 7-1.2 15-1.2 22 0 6.5 1 9 7.5 6.5 17.5z" fill="#24304a" />
      <ellipse cx="50" cy="13.2" rx="11.5" ry="2.2" fill="#37497a" />
      <path d="M32.2 25.5c11.5 3.2 24 3.2 35.6 0l.6 4.6c-12.2 3.3-24.6 3.3-36.8 0z" fill="#c0392b" />
      <path d="M32.4 25.3c11.5 3.2 23.7 3.2 35.2 0" stroke="#e9a81c" strokeWidth=".9" fill="none" />
      <path d="M36.5 30.5c8 3.6 19 3.6 27 0-1 5-6.5 7.2-13.5 7.2s-12.5-2.2-13.5-7.2z" fill="#15151a" />
      <path d="M50 22.4l1.2 2.5 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4z" fill="#e9a81c" stroke="#b97c0c" strokeWidth=".35" />
    </g>
  );
}

function BaffiPanna() {
  const lobo = (l: number) => (
    <g key={l}>
      {[[5, 53.5, 4.2], [10, 54.5, 3.7], [14, 53, 3.2], [16.5, 49.8, 2.6]].map(([dx, y, r], i) => (
        <circle key={i} cx={50 + l * dx} cy={y} r={r} fill="#fffdf6" stroke="#d9ccae" strokeWidth=".6" />
      ))}
    </g>
  );
  return (
    <g>
      {lobo(-1)}
      {lobo(1)}
      <ellipse cx="50" cy="52.6" rx="5" ry="3" fill="#fffdf6" stroke="#d9ccae" strokeWidth=".6" />
      <path d="M44 52.5c2 1 4 1 6 0 2 1 4 1 6 0" stroke="#e7dcc3" strokeWidth=".8" fill="none" strokeLinecap="round" />
    </g>
  );
}

function MaglionePalline() {
  // maglione bordeaux con una fila di grosse palline di Natale appese (diverso dalle lucine: niente filo, palline grandi e ferme)
  const palle: [number, string][] = [[27, "#f3e8cf"], [38.5, "#e9a81c"], [50, "#7fd3ff"], [61.5, "#e9a81c"], [73, "#f3e8cf"]];
  return (
    <g>
      <defs>
        <clipPath id="clip-palline">
          <path d="M14 100c0-18 14-30 36-30s36 12 36 30z" />
        </clipPath>
      </defs>
      <g clipPath="url(#clip-palline)">
        <rect x="0" y="75.5" width="100" height="25" fill="#a8321f" />
        <path d="M14 79c8-2 14-3 22-3s14 1 22 3 14 2 28 0" stroke="#f3e8cf" strokeWidth="1.3" strokeDasharray="3 2.6" fill="none" strokeLinecap="round" opacity=".9" />
        {palle.map(([x, c], i) => (
          <g key={i}>
            <path d={`M${x} 80v3`} stroke="#f3e8cf" strokeWidth=".8" />
            <rect x={x - 1.8} y="82.4" width="3.6" height="2.2" rx=".6" fill="#e9a81c" />
            <circle cx={x} cy="90.2" r="5.6" fill={c} stroke="rgba(0,0,0,.25)" strokeWidth=".6" />
            <path d={`M${x - 4.4} ${90 + (i % 2 ? 0.8 : -0.4)}q4.4 2 8.8 0`} stroke="#fff" strokeOpacity=".7" strokeWidth=".9" fill="none" />
            <circle cx={x - 1.9} cy="87.6" r="1.1" fill="#fff" opacity=".6" />
          </g>
        ))}
      </g>
    </g>
  );
}

function MaglioneZenzero() {
  // maglione marrone "pan di zenzero" con un omino di glassa bianca e bottoni
  return (
    <g>
      <defs>
        <clipPath id="clip-zenzero">
          <path d="M14 100c0-18 14-30 36-30s36 12 36 30z" />
        </clipPath>
      </defs>
      <g clipPath="url(#clip-zenzero)">
        <rect x="0" y="75.5" width="100" height="25" fill="#8c5a2f" />
        <path d="M14 79.5c10-2 20-3 36-3s26 1 36 3" stroke="#fbf6ea" strokeWidth="1.2" strokeDasharray="2 2" fill="none" strokeLinecap="round" />
        <g transform="translate(50 92) scale(1.3) translate(-50 -92)">
        <g fill="#c9915a" stroke="#fbf6ea" strokeWidth="1" strokeLinejoin="round">
          <circle cx="50" cy="82.6" r="4.4" />
          <rect x="45.4" y="86.6" width="9.2" height="9" rx="2.6" />
          <rect x="35.6" y="87" width="11" height="4.2" rx="2.1" />
          <rect x="53.4" y="87" width="11" height="4.2" rx="2.1" />
          <rect x="45.4" y="94" width="4.4" height="8" rx="2.2" />
          <rect x="50.2" y="94" width="4.4" height="8" rx="2.2" />
        </g>
        <circle cx="48.4" cy="82" r=".7" fill="#fbf6ea" />
        <circle cx="51.6" cy="82" r=".7" fill="#fbf6ea" />
        <path d="M48.4 84.2c.9.8 2.3.8 3.2 0" stroke="#fbf6ea" strokeWidth=".7" fill="none" strokeLinecap="round" />
        <circle cx="50" cy="89.4" r="1.1" fill="#e5481e" />
        <circle cx="50" cy="92.6" r="1.1" fill="#3f8f5a" />
        </g>
      </g>
    </g>
  );
}

function OcchialiMezzaluna() {
  // montatura dorata sottile, lenti a mezzaluna (piatte sopra) abbassate sul naso, come un contabile
  const lente = (cx: number) => `M${cx - 6.4} 45.6h12.8a6.4 5.6 0 0 1-12.8 0z`;
  return (
    <g>
      <path d="M30.5 46c1.5-.6 3-.7 4.5-.5M69.5 46c-1.5-.6-3-.7-4.5-.5" stroke="#d9a441" strokeWidth="1" fill="none" strokeLinecap="round" />
      <path d="M49.6 46.4c.2-.8.6-1.1.9-1.1s.7.3.9 1.1" stroke="#d9a441" strokeWidth="1" fill="none" />
      {[43, 57].map((x) => (
        <g key={x}>
          <path d={lente(x)} fill="#dff3ff" fillOpacity=".4" stroke="#d9a441" strokeWidth="1.3" strokeLinejoin="round" />
          <path d={`M${x - 4} 47.6c1.4.8 3 1 4.6.6`} stroke="#fff" strokeWidth=".8" fill="none" strokeLinecap="round" opacity=".8" />
        </g>
      ))}
    </g>
  );
}

function CappelloDetective() {
  // il classico "deerstalker": tweed a quadri, due visiere e le paraorecchie legate sopra con un fiocco
  return (
    <g transform="rotate(-3 50 28)">
      <path d="M31 30c-1.5-11 4-18 11-19.5 5-1 11-1 16 0 7 1.5 12.5 8.5 11 19.5z" fill="#a6824f" />
      <g stroke="#6e5230" strokeWidth=".6" opacity=".7" fill="none">
        <path d="M38 12v18M44 11v19M50 10.8v19.2M56 11v19M62 12v18" />
        <path d="M32 17h36M31.4 22h37.2M31.2 27h37.6" />
      </g>
      <path d="M44 11c2-4 10-4 12 0" fill="#8c6a3c" />
      <path d="M50 11c-3-5-9-4.5-8-1.2.7 2.2 4.3 2.2 8 1.2zM50 11c3-5 9-4.5 8-1.2-.7 2.2-4.3 2.2-8 1.2z" fill="#6b4a26" />
      <circle cx="50" cy="11" r="1.6" fill="#8c6a3c" />
      <path d="M31.6 30c7 5.5 29.8 5.5 36.8 0-1 4.6-8 7-18.4 7s-17.4-2.4-18.4-7z" fill="#6b4a26" />
      <path d="M33 31c5 2.4 29 2.4 34 0" stroke="#d9c08a" strokeWidth=".6" strokeDasharray="1.4 1.2" fill="none" />
    </g>
  );
}

function Trecce() {
  const colonne = [22, 36, 50, 64, 78];
  const passo = 0.5;
  const filo = (x: number, fase: number) => {
    const pts: string[] = [];
    for (let y = 76; y <= 100; y += passo) pts.push(`${(x + 2.6 * Math.sin(((y - 76) / 3.4) * Math.PI + fase)).toFixed(2)} ${y}`);
    return "M" + pts.join("L");
  };
  return (
    <g>
      <defs>
        <clipPath id="clip-trecce">
          <path d="M14 100c0-18 14-30 36-30s36 12 36 30z" />
          <rect x="0" y="0" width="0" height="0" />
        </clipPath>
      </defs>
      <g clipPath="url(#clip-trecce)">
        <rect x="0" y="75.5" width="100" height="25" fill={PANNA_LANA} />
        {/* coste verticali tra le trecce */}
        {[29, 43, 57, 71].map((x) => (
          <path key={x} d={`M${x} 76v24`} stroke="#cdbf9d" strokeWidth=".8" strokeDasharray="1.2 1.2" />
        ))}
        {colonne.map((x) => (
          <g key={x} fill="none" strokeLinecap="round">
            <path d={filo(x, 0)} stroke="#b9a678" strokeWidth="2.1" />
            <path d={filo(x, Math.PI)} stroke="#d4c6a2" strokeWidth="2.1" />
            <path d={filo(x, 0)} stroke="#a8946a" strokeWidth=".4" opacity=".6" />
          </g>
        ))}
      </g>
    </g>
  );
}

function Caramelle({ dimensione }: { dimensione: number }) {
  // una cucitura "di lusso": segue la stessa linea della filza (dentro il bordo della toppa) e sta SOTTO il busto
  const R = ((dimensione / 2 - Math.max(4, dimensione * 0.07) - 0.75) * 100) / dimensione;
  const candy = (gradi: number) => {
    const a = (gradi * Math.PI) / 180;
    const x = 50 + R * Math.cos(a);
    const y = 50 + R * Math.sin(a);
    return (
      <g key={gradi} transform={`translate(${x} ${y}) rotate(${gradi + 90})`}>
        <path d="M-5.6 -2.4l3.4 2.4-3.4 2.4zM5.6 -2.4l-3.4 2.4 3.4 2.4z" fill="#fbf6ea" stroke="rgba(44,74,50,.55)" strokeWidth=".5" />
        <circle r="3.1" fill="#e5481e" stroke="#fbf6ea" strokeWidth=".7" />
        <path d="M-2.2 -1.4c1.6.8 3 2.2 4.4 4.4" stroke="#fbf6ea" strokeWidth=".9" fill="none" />
      </g>
    );
  };
  return (
    <g>
      <circle cx="50" cy="50" r={R} fill="none" stroke="#fbf6ea" strokeWidth="3" />
      <circle cx="50" cy="50" r={R} fill="none" stroke="#e5481e" strokeWidth="3" strokeDasharray="5.4 5.4" />
      {[-155, -115, -75, -35].map(candy)}
    </g>
  );
}

// ---- come si compongono ----
function Sovrapposto({ look, extra, dimensione = 170 }: { look: Look; extra?: React.ReactNode; dimensione?: number }) {
  return (
    <div className="relative" style={{ width: dimensione, height: dimensione }}>
      <Avatar look={look} className="absolute inset-0 h-full w-full" />
      {extra && (
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          {extra}
        </svg>
      )}
    </div>
  );
}

function Scheda({ titolo, gioco, note, children }: { titolo: string; gioco: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[20px] bg-crema/95 p-3 text-center">
      <div className="rounded-full bg-[#f3e8cf] p-1">{children}</div>
      <p className="mt-2 font-titolo text-[17px] leading-tight text-abete">{titolo}</p>
      <p className="text-xs text-inchiostro/70">{gioco}</p>
      {note && <p className="mt-1 text-xs text-inchiostro/80">{note}</p>}
    </div>
  );
}

export function SchedeDoni() {
  const dim = 150;
  return (
    <div className="grid grid-cols-2 gap-3">
      <Scheda titolo="Maglione Palline" gioco="1 · Il barattolo delle palline" note="bordeaux, palline grosse e ferme (le lucine sono un filo con lampadine)">
        <Sovrapposto look={{ ...base, capelli: 0, maglione: IDX_BORDO }} extra={<MaglionePalline />} dimensione={dim} />
      </Scheda>
      <Scheda titolo="Maglione Omino di zenzero" gioco="4 · Biscotti allo zenzero" note="marrone con l'omino di glassa e i bottoni">
        <Sovrapposto look={{ ...base, capelli: 0, maglione: IDX_ZENZERO }} extra={<MaglioneZenzero />} dimensione={dim} />
      </Scheda>
      <Scheda titolo="Occhiali a mezzaluna" gioco="15 · Il conto dell'elfo" note="da contabile: montatura dorata, lenti basse">
        <Sovrapposto look={{ ...base, capelli: 0 }} extra={<OcchialiMezzaluna />} dimensione={dim} />
      </Scheda>
      <Scheda titolo="Cappello da detective" gioco="19 · Trova l'intruso" note="tweed a quadri, due visiere; è un cappello">
        <Sovrapposto look={{ ...base, capelli: 0 }} extra={<CappelloDetective />} dimensione={dim} />
      </Scheda>
      <Scheda titolo="Bigodini" gioco="2 · La tombola" note="taglio: chioma con i bigodini colorati">
        <Sovrapposto look={{ ...base, capelli: 5 }} extra={<Bigodini />} dimensione={dim} />
      </Scheda>
      <Scheda titolo="Cappello regalo" gioco="23 · Impila i regali" note="un cappello">
        <Sovrapposto look={{ ...base, capelli: 0 }} extra={<CappelloRegalo />} dimensione={dim} />
      </Scheda>
      <Scheda titolo="Berretto da capotreno" gioco="7 · Il trenino" note="un cappello">
        <Sovrapposto look={{ ...base, capelli: 0 }} extra={<BerrettoCapotreno />} dimensione={dim} />
      </Scheda>
      <Scheda titolo="Baffi di panna" gioco="6 · Le tre tazze" note="una barba in più nell'editor">
        <Sovrapposto look={{ ...base, capelli: 0 }} extra={<BaffiPanna />} dimensione={dim} />
      </Scheda>
      <Scheda titolo="Maglione a trecce" gioco="13 · Il gomitolo" note="lana color avena con trecce">
        <Sovrapposto look={{ ...base, capelli: 0, maglione: IDX_LANA }} extra={<Trecce />} dimensione={dim} />
      </Scheda>
      <Scheda titolo="Cucitura Caramelle" gioco="5 · Dolcetti in fila" note="come le altre cuciture: nel bordo della toppa, sotto il personaggio">
        <span className="toppa toppa-senza-cucitura overflow-hidden" style={{ width: dim, height: dim }}>
          <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
            <Caramelle dimensione={dim} />
          </svg>
          <Avatar look={{ ...base, capelli: 0 }} className="relative top-[8%] h-full w-full" />
        </span>
      </Scheda>
    </div>
  );
}
