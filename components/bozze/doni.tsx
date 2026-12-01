"use client";

// BOZZE dei doni nuovi (PIANO-GIOCHI.md sezione 12): disegni da far approvare a Marzia PRIMA di entrare nel sito.
// Niente di questo è collegato ad Avatar o al database: i disegni sono sovrapposti al personaggio vero (viewBox 0 0 100 100).
// Quando Marzia approva, ogni pezzo diventa un componente dentro components/avatar.tsx (come CappelloCowboy, Paraorecchie…).
import { Avatar, COLORI_CAPELLI, LOOK_BASE, MAGLIONI, PELLI, type Look } from "@/components/avatar";

// Colori nuovi solo per la bozza (nel sito andranno in COLORI_CAPELLI e MAGLIONI, in coda)
const ZENZERO = "#b5601f";
const PANNA_LANA = "#c8b08a"; // lana color avena (si stacca dalla toppa crema)
if (!COLORI_CAPELLI.includes(ZENZERO)) COLORI_CAPELLI.push(ZENZERO);
if (!MAGLIONI.includes(PANNA_LANA)) MAGLIONI.push(PANNA_LANA);
const IDX_ZENZERO = COLORI_CAPELLI.indexOf(ZENZERO);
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

function Matita({ pelle }: { pelle: string }) {
  return (
    <g>
      <g transform="translate(71 41.5) rotate(112)">
        <rect x="-1.9" y="-13" width="3.8" height="20" rx=".5" fill="#f6c94a" />
        <path d="M-.6 -13v20M.6 -13v20" stroke="#c28a10" strokeWidth=".3" />
        <rect x="-1.9" y="-16.4" width="3.8" height="3.6" rx="1" fill="#ee8fb0" />
        <rect x="-1.9" y="-13.4" width="3.8" height="1.8" fill="#b7bcc2" />
        <path d="M-1.9 7l1.9 4.6 1.9-4.6z" fill="#e8c9a0" />
        <path d="M-.7 10l.7 1.7.7-1.7z" fill="#2a2a2e" />
      </g>
      {/* l'orecchio sopra la matita: sembra infilata dietro */}
      <circle cx="69.5" cy="47" r="3.5" fill={pelle} />
    </g>
  );
}

function CiuffoIntruso() {
  return (
    <g>
      <path d="M52 21c6 2 10 8 10 15 0 4-2 7-4.5 9-.5-4-1.5-7-3.5-10-1.7-2.6-4-4.4-6-5.4z" fill="#ff4fae" />
      <path d="M55 25c2 2 3.5 5 4 8" stroke="#fff" strokeOpacity=".65" strokeWidth="1" fill="none" strokeLinecap="round" />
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

function SpillaPacchetto() {
  return (
    <g transform="translate(29 79) scale(1.35) rotate(-8)">
      <path d="M-1.5 9l11 .6" stroke="#c3c8ce" strokeWidth=".7" strokeLinecap="round" />
      <rect x="0" y="2" width="8.5" height="7" rx=".9" fill="#e5481e" stroke="#fff" strokeWidth=".55" />
      <rect x="3.5" y="2" width="1.6" height="7" fill="#fbf6ea" />
      <rect x="0" y="4.7" width="8.5" height="1.5" fill="#fbf6ea" />
      <path d="M4.3 2c-2.8-3.4-5.4-1.6-3.8.2.9 1.1 2.7.9 3.8-.2zM4.3 2c2.8-3.4 5.4-1.6 3.8.2-.9 1.1-2.7.9-3.8-.2z" fill="#fbf6ea" stroke="#cdbb94" strokeWidth=".3" />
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

function Caramelle() {
  const candy = (a: number) => {
    const x = 50 + 44 * Math.cos(a);
    const y = 50 + 44 * Math.sin(a);
    const gradi = (a * 180) / Math.PI;
    return (
      <g key={a} transform={`translate(${x} ${y}) rotate(${gradi + 90})`}>
        <path d="M-7 -3l4 3-4 3zM7 -3l-4 3 4 3z" fill="#fbf6ea" stroke="#cdbb94" strokeWidth=".4" />
        <circle r="4" fill="#e5481e" stroke="#fff" strokeWidth=".6" />
        <path d="M-3 -2.5c2 1 4 3 6 6" stroke="#fff" strokeWidth="1.2" fill="none" />
      </g>
    );
  };
  return (
    <g>
      <circle cx="50" cy="50" r="44" fill="none" stroke="#fbf6ea" strokeWidth="3.6" />
      <circle cx="50" cy="50" r="44" fill="none" stroke="#e5481e" strokeWidth="3.6" strokeDasharray="6.9 6.9" />
      {[0.8, 2.37, 3.94, 5.51].map(candy)}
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
  const pelle = PELLI[base.pelle];
  return (
    <div className="grid grid-cols-2 gap-3">
      <Scheda titolo="Bigodini" gioco="2 · La tombola" note="taglio: chioma con i bigodini colorati">
        <Sovrapposto look={{ ...base, capelli: 5 }} extra={<Bigodini />} dimensione={150} />
      </Scheda>
      <Scheda titolo="Cappello regalo" gioco="23 · Impila i regali" note="un cappello: niente altri cappelli insieme">
        <Sovrapposto look={{ ...base, capelli: 0 }} extra={<CappelloRegalo />} dimensione={150} />
      </Scheda>
      <Scheda titolo="Berretto da capotreno" gioco="7 · Il trenino" note="un cappello">
        <Sovrapposto look={{ ...base, capelli: 0 }} extra={<BerrettoCapotreno />} dimensione={150} />
      </Scheda>
      <Scheda titolo="Matita dietro l'orecchio" gioco="15 · Il conto dell'elfo" note="conta come cappello">
        <Sovrapposto look={{ ...base, capelli: 0 }} extra={<Matita pelle={pelle} />} dimensione={150} />
      </Scheda>
      <Scheda titolo="Ciuffo Intruso" gioco="19 · Trova l'intruso" note="una ciocca di un altro colore (qui rosa)">
        <Sovrapposto look={{ ...base, capelli: 0 }} extra={<CiuffoIntruso />} dimensione={150} />
      </Scheda>
      <Scheda titolo="Baffi di panna" gioco="6 · Le tre tazze" note="una barba in più nell'editor">
        <Sovrapposto look={{ ...base, capelli: 0 }} extra={<BaffiPanna />} dimensione={150} />
      </Scheda>
      <Scheda titolo="Spilla a pacchetto" gioco="11 · Pacchi sul nastro" note="sul maglione (qui verde)">
        <Sovrapposto look={{ ...base, capelli: 0 }} extra={<SpillaPacchetto />} dimensione={150} />
      </Scheda>
      <Scheda titolo="Maglione a trecce" gioco="13 · Il gomitolo" note="lana panna con trecce">
        <Sovrapposto look={{ ...base, capelli: 0, maglione: IDX_LANA }} extra={<Trecce />} dimensione={150} />
      </Scheda>
      <div className="col-span-2">
        <Scheda titolo="Cucitura Caramelle" gioco="5 · Dolcetti in fila" note="il bordo della toppa a strisce rosse e crema, con quattro caramelle">
          <div className="relative" style={{ width: 170, height: 170 }}>
            <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
              <circle cx="50" cy="50" r="48" fill="#f3e8cf" />
            </svg>
            <div className="absolute inset-[5%]">
              <Avatar look={{ ...base, capelli: 0 }} className="h-full w-full" />
            </div>
            <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
              <Caramelle />
            </svg>
          </div>
        </Scheda>
      </div>
      <div className="col-span-2">
        <Scheda titolo='Colore "Zenzero"' gioco="4 · Biscotti allo zenzero" note="vale per capelli, barba e baffi (come tutti i colori dei capelli); a destra i vicini già esistenti">
          <div className="flex items-end gap-1">
            <Sovrapposto look={{ ...base, capelli: 4, coloreCapelli: 4, barba: 2 }} dimensione={96} />
            <Sovrapposto look={{ ...base, capelli: 4, coloreCapelli: IDX_ZENZERO, barba: 2 }} dimensione={120} />
            <Sovrapposto look={{ ...base, capelli: 4, coloreCapelli: 2, barba: 2 }} dimensione={96} />
          </div>
          <p className="mt-1 text-xs text-inchiostro/70">arancio (c&apos;è già) · ZENZERO · castano (c&apos;è già)</p>
        </Scheda>
      </div>
    </div>
  );
}
