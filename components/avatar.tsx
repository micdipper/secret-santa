// Avatar originale a mezzobusto, stile feltro, disegnato da noi in SVG.
import type { ReactNode, Ref } from "react";
import { BadgeTotem } from "@/components/totem";
import { Capelli } from "@/components/avatar-capelli";
import type { StileCard } from "@/components/card-regalo";
import type { Profilo } from "@/lib/totem";

export type Look = {
  pelle: number;
  capelli: number;
  coloreCapelli: number;
  coloreVelo?: number; // colore del velo (taglio Hijab), indice in COLORI_VELO
  barba: number;
  occhiali: number;
  maglione: number;
  accessori: string[];
  orecchini?: number; // anelli alle orecchie: 0 niente · 1 uno (a sinistra di chi guarda) · 2 l'altro · 3 tutti e due
  girocollo?: boolean; // girocollo nero con l'anellino
  stellina?: boolean; // stellina "da brufolo" sulla guancia
  cucitura?: number; // cucitura intorno alla toppa (0 = filza, le altre si sbloccano col premio "cuciture")
  card?: StileCard; // come il tuo Secret Santa vede la tua card "Il tuo regalo è per…" (classica, o una delle 3 vinte)
};

export const PELLI = ["#f3bf9b", "#e3a47c", "#cc8a5f", "#a9683f", "#7f4c2e", "#53311f"];
// Gli ultimi colori sono premi: olografico (tutti i premi), neon (gioco 1), brina (gioco 19)
export const COLORI_CAPELLI = ["#2b1d14", "#5a3520", "#9a5b2c", "#d9a441", "#e0662a", "#b8442b", "#7c7c7c", "url(#avatar-olografico)", "#ff2bd6", "url(#avatar-brina)"];
// Gli ultimi maglioni sono premi: vermiglio con GODO bianco a punto croce (gioco 3), nero con le lucine (gioco 18)
// 8 maglione classico di Natale a motivi nordici (gioco 1; prima era con le palline: il numero e il dono "palline" restano gli stessi, sono salvati nei personaggi e nel database), 9 omino di zenzero (gioco 4), 10 trecce (gioco 13)
export const MAGLIONI = ["#e5481e", "#2c4a32", "#e9a81c", "#24304a", "#f4a9c4", "#7d3c5a", "#e5481e", "#1c1c1c", "#e2d4b0", "#8c5a2f", "#c8b08a"];
// 12 e 13 sono premi: Super (Santa Chat) ed Esplosione (gioco 2). I tagli aggiunti dopo vanno IN CODA
// (il numero è salvato nei personaggi: non si riordina mai), l'editor mostra comunque i premi per ultimi.
export const NOMI_CAPELLI = ["Corti", "Caschetto", "Lunghi", "Chignon", "Ricci", "Pelato", "Cresta", "Afro", "Ciuffo", "Codini", "Treccia", "Spettinati", "Super", "Esplosione", "Riga in mezzo", "Bigodini",
  // tagli aggiunti dopo i premi (12, 13 e 15): maschili 16-20, femminili 21-25
  "Mullet riccio", "Pompadour", "Man bun", "Frangia dritta", "Sfumato", "Pixie riccio", "Shag a tendina", "Lob a onde", "Coda alta", "Due chignon",
  // 26: velo hijab, il colore si sceglie tra quelli di COLORI_VELO
  "Hijab"];
// Colori del velo: la palette del sito (niente nero, niente crema/kraft: sparirebbe sulla toppa)
export const COLORI_VELO = ["#e5481e", "#2c4a32", "#e9a81c", "#f4a9c4", "#24304a", "#7d3c5a"];
export const NOMI_VELO = ["Vermiglio", "Abete", "Senape", "Rosa", "Blu notte", "Prugna"];
export const CAPELLI_HIJAB = 26;
// Nell'editor l'Hijab sta in mezzo agli altri tagli (non in fondo, come se fosse esclusivo); il numero salvato resta 26.
// I tagli premio vanno sempre per ultimi.
export function ordinaTagli<T extends { i: number }>(voci: T[]): T[] {
  const normali = voci.filter((t) => !PREMI_TAGLI[t.i] && t.i !== CAPELLI_HIJAB);
  const premi = voci.filter((t) => PREMI_TAGLI[t.i]);
  const hijab = voci.filter((t) => t.i === CAPELLI_HIJAB);
  const meta = Math.floor(normali.length / 2);
  return [...normali.slice(0, meta), ...hijab, ...normali.slice(meta), ...premi];
}
export const NOMI_BARBA = ["Niente", "Barba corta", "Barba folta", "Baffoni", "Pizzetto", "Baffi di panna", "Baffo performativo"];
export const NOMI_OCCHIALI = ["Niente", "Tondi", "Grandi"];

export const CAPELLI_SUPER = 12;
export const CAPELLI_PAZZO = 13;
export const COLORE_OLOGRAFICO = 7;
export const COLORE_NEON = 8;
export const COLORE_BRINA = 9;
export const MAGLIONE_GODO = 6;
export const MAGLIONE_LUCINE = 7;
export const CUCITURA_LUCINE = 5;
export const CUCITURA_CARAMELLE = 6;
export const CAPELLI_BIGODINI = 15;
export const BARBA_PANNA = 5;
export const MAGLIONE_NATALE = 8;
export const BARBA_PERFORMATIVO = 6;
export const BARBA_MANUBRIO = 3; // i baffoni
// Un solo tasto: a ogni tocco si passa da uno stato al successivo (0 → 1 → 2 → 3 → 0)
export const NOMI_ORECCHINI = ["Orecchini", "Un orecchino", "L'altro orecchino", "Tutti e due gli orecchini"];
export const prossimoOrecchini = (stato: number) => (stato + 1) % NOMI_ORECCHINI.length;
export const MAGLIONE_ZENZERO = 9;
export const MAGLIONE_TRECCE = 10;

// Premi che sono una scelta normale dell'editor (taglio, colore, maglione): compaiono solo se sbloccati
export const PREMI_TAGLI: Record<number, string> = { [CAPELLI_SUPER]: "super", [CAPELLI_PAZZO]: "pazzo", [CAPELLI_BIGODINI]: "bigodini" };
export const PREMI_BARBE: Record<number, string> = { [BARBA_PANNA]: "baffi_panna" };
export const PREMI_COLORI: Record<number, string> = { [COLORE_OLOGRAFICO]: "olografico", [COLORE_NEON]: "neon", [COLORE_BRINA]: "brina" };
export const PREMI_MAGLIONI: Record<number, string> = { [MAGLIONE_GODO]: "godo", [MAGLIONE_LUCINE]: "lucine", [MAGLIONE_NATALE]: "palline", [MAGLIONE_ZENZERO]: "zenzero", [MAGLIONE_TRECCE]: "trecce" };
// I tre stili di card che si vincono (la classica è per tutti)
export const PREMI_CARD: Record<string, string> = { nordica: "card_nordica", vintage: "card_vintage", olografica: "card_olografica" };
export const NOMI_CARD: Record<StileCard, string> = { classica: "Classica", nordica: "Nordica", vintage: "Vintage", olografica: "Olografica" };

export const ACCESSORI: { id: string; nome: string; comeSbloccarlo: string }[] = [
  { id: "sciarpa", nome: "Lupetto grigio da restituire", comeSbloccarlo: "Tutte le 8 toppe del tuo totem sulla bacheca, più il tuo simbolo o la tua parola." },
  { id: "occhiali", nome: "Occhiali veloci", comeSbloccarlo: "Apri la tua busta." },
  { id: "occhiali_olo", nome: "Occhiali veloci olografici", comeSbloccarlo: "Ricevi tutti gli altri doni." },
  { id: "mezzaluna", nome: "Occhiali a mezzaluna", comeSbloccarlo: "Vinci il gioco Il conto dell'elfo." },
  { id: "cowboy", nome: "Cappello da cowboy", comeSbloccarlo: "Vinci il gioco Palle di neve." },
  { id: "natale", nome: "Cappello di Natale", comeSbloccarlo: "È un segreto." },
  { id: "paraorecchie", nome: "Paraorecchie di pelo", comeSbloccarlo: "Vinci il gioco Affetta il panettone." },
  { id: "corna", nome: "Cerchietto con le corna di renna", comeSbloccarlo: "Vinci il gioco La renna saltatrice." },
  { id: "capotreno", nome: "Berretto da capotreno", comeSbloccarlo: "Vinci il gioco Il trenino." },
  { id: "regalo", nome: "Cappello regalo", comeSbloccarlo: "Vinci il gioco Impila i regali." },
  { id: "detective", nome: "Cappello da detective", comeSbloccarlo: "Vinci il gioco Trova l'intruso." },
  // Dono per chi ha donato al sito (assegnato a mano: group_members.dono_oro). Non si disegna nel personaggio:
  // è lo sfondo oro olografico della toppa, in ogni posto dove compare (ToppaAvatar).
  { id: "sfondo_oro", nome: "Sfondo oro olografico", comeSbloccarlo: "Dono di ringraziamento per chi ha donato al sito." },
];
export const SFONDO_ORO = "sfondo_oro";
// Copricapo (categoria dell'editor): uno solo alla volta. Il cerchietto con le corna e i paraorecchie sono copricapo come i cappelli.
export const CAPPELLI = ["cowboy", "natale", "corna", "paraorecchie", "capotreno", "regalo", "detective"];
// Tutti i gruppi di doni che non si indossano insieme (un dono può stare in più gruppi)
// Il lupetto sostituisce il maglione: sta nella categoria Maglione.
export const ESCLUSIVI = ["sciarpa"];
// Occhiali dono: o uno o l'altro (e sostituiscono Tondi/Grandi, nella categoria Occhiali).
export const OCCHIALI_VELOCI = ["occhiali", "occhiali_olo", "mezzaluna"];
export const GRUPPI_ESCLUSIVI = [ESCLUSIVI, OCCHIALI_VELOCI, CAPPELLI];

// Cuciture intorno alla toppa del personaggio: 0 filza (per tutti) · 1 catenella = premio "cuciture"
// (un post nelle Novità + 5 reazioni) · 2 tulipano, 3 felce, 4 punto croce = "cornici", premio del gioco 4 (PIANO-GIOCHI.md)
// · 5 lucine = "cornice_lucine", premio del gioco Il puntale
export const NOMI_CUCITURE = ["Filza", "Catenella", "Tulipano", "Felce", "Punto croce", "Lucine", "Caramelle"];
export const premioCucitura = (i: number) => (i === 0 ? null : i === 1 ? "cuciture" : i === CUCITURA_LUCINE ? "cornice_lucine" : i === CUCITURA_CARAMELLE ? "cornice_caramelle" : "cornici");

// Il personaggio che indossa un dono (pop-up "Hai ricevuto un dono!" e annuncio del vincitore dei giochi)
export function lookConDono(look: Look, dono: string): Look {
  const parti: Record<string, Partial<Look>> = {
    super: { capelli: CAPELLI_SUPER },
    pazzo: { capelli: CAPELLI_PAZZO },
    olografico: { coloreCapelli: COLORE_OLOGRAFICO },
    neon: { coloreCapelli: COLORE_NEON },
    brina: { coloreCapelli: COLORE_BRINA },
    godo: { maglione: MAGLIONE_GODO },
    lucine: { maglione: MAGLIONE_LUCINE },
    cuciture: { cucitura: 1 },
    cornici: { cucitura: 2 },
    cornice_lucine: { cucitura: CUCITURA_LUCINE },
    cornice_caramelle: { cucitura: CUCITURA_CARAMELLE },
    bigodini: { capelli: CAPELLI_BIGODINI },
    baffi_panna: { barba: BARBA_PANNA },
    palline: { maglione: MAGLIONE_NATALE },
    zenzero: { maglione: MAGLIONE_ZENZERO },
    trecce: { maglione: MAGLIONE_TRECCE },
    card_nordica: { card: "nordica" },
    card_vintage: { card: "vintage" },
    card_olografica: { card: "olografica" },
  };
  if (parti[dono]) return { ...look, ...parti[dono] };
  if (!ACCESSORI.some((a) => a.id === dono)) return look;
  return { ...look, accessori: soloUnoEsclusivo([dono, ...look.accessori.filter((a) => a !== dono)]) };
}

export const LOOK_BASE: Look = { pelle: 1, capelli: 0, coloreCapelli: 1, barba: 0, occhiali: 0, maglione: 0, accessori: [] };

// Un look iniziale diverso per ognuno (deciso dal seme, così resta sempre lo stesso)
export function lookIniziale(seme: string): Look {
  let h = 0;
  for (const ch of seme) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return {
    pelle: h % PELLI.length,
    capelli: (h >>> 3) % CAPELLI_SUPER,
    coloreCapelli: (h >>> 7) % COLORE_OLOGRAFICO,
    barba: 0,
    occhiali: 0,
    maglione: (h >>> 11) % MAGLIONE_GODO, // mai un maglione premio
    accessori: [],
  };
}

export function normalizzaLook(l: unknown, seme = ""): Look {
  const x = (l ?? {}) as Partial<Look>;
  const base = seme ? lookIniziale(seme) : LOOK_BASE;
  const n = (v: unknown, max: number, d: number) => (typeof v === "number" && v >= 0 && v < max ? v : d);
  return {
    pelle: n(x.pelle, PELLI.length, base.pelle),
    capelli: n(x.capelli, NOMI_CAPELLI.length, base.capelli),
    coloreCapelli: n(x.coloreCapelli, COLORI_CAPELLI.length, base.coloreCapelli),
    coloreVelo: n(x.coloreVelo, COLORI_VELO.length, 0),
    barba: n(x.barba, NOMI_BARBA.length, 0),
    occhiali: n(x.occhiali, NOMI_OCCHIALI.length, 0),
    maglione: n(x.maglione, MAGLIONI.length, base.maglione),
    accessori: soloUnoEsclusivo(Array.isArray(x.accessori) ? x.accessori.filter((a) => typeof a === "string") : []),
    orecchini: n(x.orecchini, NOMI_ORECCHINI.length, 0),
    girocollo: x.girocollo === true,
    stellina: x.stellina === true,
    cucitura: n(x.cucitura, NOMI_CUCITURE.length, 0),
    card: x.card === "nordica" || x.card === "vintage" || x.card === "olografica" ? x.card : "classica",
  };
}

// Tiene al massimo uno tra lupetto, collana e calendario
function soloUnoEsclusivo(lista: string[]) {
  let tieni = lista;
  for (const gruppo of GRUPPI_ESCLUSIVI) {
    const primo = tieni.find((a) => gruppo.includes(a));
    tieni = tieni.filter((a) => !gruppo.includes(a) || a === primo);
  }
  return tieni;
}

// Occhiali veloci (stile sportivo avvolgente): montatura argentata, lenti nere oppure a specchio azzurre
function OcchialiVeloci({ olografici }: { olografici: boolean }) {
  const id = olografici ? "lenti-olo" : "lenti-nere";
  return (
    <g>
      <defs>
        <linearGradient id="montatura-argento" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4f6f8" />
          <stop offset=".55" stopColor="#c3c8ce" />
          <stop offset="1" stopColor="#8e949b" />
        </linearGradient>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          {olografici ? (
            <>
              <stop offset="0" stopColor="#1fa3ff" />
              <stop offset=".45" stopColor="#7fe3ff" />
              <stop offset=".7" stopColor="#2f6bff" />
              <stop offset="1" stopColor="#9b7bff" />
            </>
          ) : (
            <>
              <stop offset="0" stopColor="#3a3f44" />
              <stop offset="1" stopColor="#111417" />
            </>
          )}
        </linearGradient>
      </defs>
      {/* aste che avvolgono la testa */}
      <path d="M29.5 45c1-3 3-4 5-4M70.5 45c-1-3-3-4-5-4" stroke="#aeb3b9" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      {/* montatura a mascherina */}
      <path d="M33 42c5-3 12-3.5 17-2 5-1.5 12-1 17 2 1 3 0 7-3 9-4 2-9 1.5-12-1-1-1-3-1-4 0-3 2.5-8 3-12 1-3-2-4-6-3-9z" fill="url(#montatura-argento)" />
      {/* lenti a goccia */}
      <path d="M36 43.5c3-1.5 8-1.6 11.5-.4.5 2.5-.5 5-3 6-3 1-6.5.5-8-1.6-.8-1.2-.9-2.8-.5-4z" fill={`url(#${id})`} />
      <path d="M64 43.5c-3-1.5-8-1.6-11.5-.4-.5 2.5.5 5 3 6 3 1 6.5.5 8-1.6.8-1.2.9-2.8.5-4z" fill={`url(#${id})`} />
      {/* riflesso */}
      <path d="M38 44.5l4-.6M55 44l4 .3" stroke="#fff" strokeOpacity={olografici ? 0.9 : 0.5} strokeWidth="1" strokeLinecap="round" />
    </g>
  );
}

function scurisci(hex: string, f = 0.78) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f), g = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
}

function Barba({ tipo, c }: { tipo: number; c: string }) {
  switch (tipo) {
    case 1: // corta
      return <path d="M31 47c0 13 8 20 19 20s19-7 19-20c-2 5-5 9-9 10-3-1-6-1-10-1s-7 0-10 1c-4-1-7-5-9-10z" fill={c} />;
    case 2: // folta
      return <path d="M30 44c-1 18 7 30 20 30s21-12 20-30c-2 7-6 12-10 13-3-1-6-1-10-1s-7 0-10 1c-4-1-8-6-10-13z" fill={c} />;
    case BARBA_MANUBRIO: // baffoni a manubrio (si disegnano dopo il viso, vedi Avatar)
      return <path d="M50 51c-3 0-6 1-8 3-2 2-6 2-7-1-1 4 3 7 7 6 3-1 5-3 8-3s5 2 8 3c4 1 8-2 7-6-1 3-5 3-7 1-2-2-5-3-8-3z" fill={c} />;
    case 4: // pizzetto
      return (
        <g fill={c}>
          <path d="M44 52c2-1 4-2 6-2s4 1 6 2c-2 1-4 1-6 1s-4 0-6-1z" />
          <path d="M46 59c1 4 2 7 4 7s3-3 4-7c-1 1-3 1-4 1s-3 0-4-1z" />
        </g>
      );
    default: // (i baffi di panna si disegnano dopo il viso, vedi Avatar)
      return null;
  }
}

// Baffo performativo: corto in larghezza, con le punte che cadono verso il viso. Sta SOPRA i rossori delle guance.
function BaffoPerformativo({ c }: { c: string }) {
  return (
    <path
      d="M50 50.6C48 49.4 45 49.4 43.2 50.6C41.8 51.6 41.6 53.2 41.9 54.8C43.7 53.6 46 53.4 48.2 53.8C49 54 49.6 54.3 50 54.8C50.4 54.3 51 54 51.8 53.8C54 53.4 56.3 53.6 58.1 54.8C58.4 53.2 58.2 51.6 56.8 50.6C55 49.4 52 49.4 50 50.6Z"
      fill={c}
    />
  );
}

// ---- Accessori per il viso (per tutti, non sono doni) ----

// Anelli alle orecchie: argentati, appesi al lobo. stato: 1 = a sinistra di chi guarda, 2 = a destra, 3 = tutti e due
function Orecchini({ stato }: { stato: number }) {
  const lati = [stato & 1 ? 29.6 : 0, stato & 2 ? 70.4 : 0].filter(Boolean);
  return (
    <g>
      {lati.map((x) => (
        <g key={x}>
          <circle cx={x} cy="53" r="2.5" fill="none" stroke="#8e949b" strokeWidth="1.5" />
          <circle cx={x} cy="53" r="2.5" fill="none" stroke="#eef1f4" strokeWidth=".7" />
        </g>
      ))}
    </g>
  );
}

// Girocollo: nastro nero stretto attorno al collo con un anellino d'argento
// Col lupetto non si mette (il collo è coperto): vedi Avatar e l'editor.
function Girocollo() {
  const m = 6.4;
  return (
    <g>
      <path d={`M${50 - m} 67.4Q50 70.4 ${50 + m} 67.4v3.2Q50 73.6 ${50 - m} 70.6z`} fill="#17171a" />
      <path d={`M${50 - m + 1} 68.2Q50 71 ${50 + m - 1} 68.2`} fill="none" stroke="#fff" strokeOpacity=".18" strokeWidth=".6" />
      <circle cx="50" cy="72.6" r="1.6" fill="none" stroke="#c9ced4" strokeWidth=".9" />
    </g>
  );
}

// Stellina "da brufolo": cerotto giallo a cinque punte sulla guancia
const STELLINA = "M" + Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 1.5 : 3.4;
  const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
  return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
}).join("L") + "Z";
function Stellina() {
  return (
    <g transform="translate(64.8 51.6) rotate(12)">
      <path d={STELLINA} fill="#ffd84a" stroke="#d9a516" strokeWidth=".5" strokeLinejoin="round" />
      <circle cx="-.7" cy="-.8" r=".7" fill="#fff" opacity=".75" />
    </g>
  );
}

function Occhiali({ tipo }: { tipo: number }) {
  if (tipo === 1)
    return (
      <g fill="#fff" fillOpacity=".2" stroke="#1c241d" strokeWidth="1.6">
        <circle cx="43" cy="47" r="5" />
        <circle cx="57" cy="47" r="5" />
        <path d="M48 47h4M38 46l-7-2M62 46l7-2" fill="none" />
      </g>
    );
  if (tipo === 2)
    return (
      <g fill="#fff" fillOpacity=".25" stroke="#e5481e" strokeWidth="2">
        <rect x="35" y="41" width="13" height="11" rx="5" />
        <rect x="52" y="41" width="13" height="11" rx="5" />
        <path d="M48 46h4M35 45l-5-2M65 45l5-2" fill="none" />
      </g>
    );
  return null;
}

// "GODO" a punto croce: lettere 3×5, una crocetta per quadretto
const LETTERE: Record<string, string[]> = {
  G: [".##", "#..", "#.#", "#.#", ".##"],
  O: [".#.", "#.#", "#.#", "#.#", ".#."],
  D: ["##.", "#.#", "#.#", "#.#", "##."],
};
function PuntoCroceGodo() {
  const q = 1.5; // lato del quadretto
  const segni: string[] = [];
  "GODO".split("").forEach((l, i) => {
    LETTERE[l].forEach((riga, r) =>
      riga.split("").forEach((c, k) => {
        if (c !== "#") return;
        const x = 50 - (4 * 4 * q - q) / 2 + i * 4 * q + k * q;
        const y = 82 + r * q;
        segni.push(`M${x} ${y}l${q} ${q}M${x + q} ${y}l${-q} ${q}`);
      }),
    );
  });
  return <path d={segni.join("")} stroke="#fff" strokeWidth=".75" strokeLinecap="round" />;
}

// Cappello da cowboy (premio del gioco 5): cuoio, tesa curva, fascia a punto croce con stellina d'oro
function CappelloCowboy() {
  return (
    <g transform="rotate(-8 50 30)">
      {/* cupola con l'ammaccatura in cima */}
      <path d="M33 31c-1-9 1-17 5-21 3-2 6 0 8 2 2-2 6-2 8 0 2-2 5-4 8-2 4 4 6 12 5 21z" fill="#8a5a33" />
      <path d="M38 12c2 6 2 13 1 19M62 12c-2 6-2 13-1 19" stroke="#6e4426" strokeWidth="1" fill="none" />
      {/* fascia a punto croce */}
      <path d="M33.5 25.5h33v5h-33z" fill="#2c4a32" />
      <path d="M36 27l2 2m0-2l-2 2M40 27l2 2m0-2l-2 2M58 27l2 2m0-2l-2 2M62 27l2 2m0-2l-2 2" stroke="#f3e8cf" strokeWidth=".7" />
      <path d="M50 24.6l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z" fill="#e9a81c" stroke="#b97c0c" strokeWidth=".4" />
      {/* tesa curva, alzata ai lati */}
      <path d="M14 26c4 3 9 5 14 5h44c5 0 10-2 14-5-1 6-8 10-17 10H31c-9 0-16-4-17-10z" fill="#9b6a3f" />
      <path d="M18 29c5 3 9 4 13 4h38c4 0 8-1 13-4" fill="none" stroke="#f3e8cf" strokeWidth=".8" strokeDasharray="1.6 1.4" opacity=".75" />
    </g>
  );
}

// Cerchietto con le corna di renna (premio del gioco La renna saltatrice): archetto rosso, corna di feltro
// marrone con le punte chiare e due foglie di agrifoglio con le bacche.
// L'archetto parte SEMPRE da metà delle orecchie (l'unico punto fisso uguale per tutti i tagli, anche futuri)
// e segue la testa del personaggio pelato: così combacia con ogni acconciatura.
function CerchiettoCorna() {
  return (
    <g>
      <path d={ARCO_TESTA} fill="none" stroke="#c0392b" strokeWidth="2.6" strokeLinecap="round" />
      {[1, -1].map((l) => (
        <g key={l} transform={`translate(${50 - l * 10} 27.5) scale(${l} 1)`}>
          <path d="M0 0c-1-6-1-11 2-16M1-7c-4-2-6-5-7-9M1.5-12c3-1 5-3 6-6" fill="none" stroke="#7a4a1d" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M0 0c-1-6-1-11 2-16" fill="none" stroke="#a8743f" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      ))}
      <path d="M63 30c3-3 7-3 9-1-3 0-5 2-6 4zM63 30c1-4 4-6 7-6-2 2-3 4-3 7z" fill="#2c4a32" />
      <circle cx="63" cy="30.5" r="1.8" fill="#e5481e" />
      <circle cx="65.5" cy="32" r="1.5" fill="#e5481e" />
    </g>
  );
}

// Paraorecchie di pelo (premio del gioco Affetta il panettone): archetto sopra la testa e due batuffoli di pelo
// Arco che va da metà di un orecchio (30.5, 47) all'altro (69.5, 47) appoggiato sulla testa pelata (cima a 25):
// lo usano cerchietto e paraorecchie, così stanno bene con tutti i tagli, anche cortissimi
const ARCO_TESTA = "M30.5 47A19.5 22.5 0 0 1 69.5 47";
function Paraorecchie() {
  const ciuffo = (x: number) => (
    <g key={x}>
      <circle cx={x} cy="47" r="7" fill="#e5481e" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = (i / 8) * Math.PI * 2;
        return <circle key={i} cx={(x + Math.cos(a) * 5.2).toFixed(2)} cy={(47 + Math.sin(a) * 5.2).toFixed(2)} r="2.6" fill="#e5481e" />;
      })}
      <circle cx={x - 2} cy="45" r="2" fill="#fff" opacity=".45" />
    </g>
  );
  return (
    <g>
      <path d={ARCO_TESTA} fill="none" stroke="#24304a" strokeWidth="2" strokeLinecap="round" />
      {ciuffo(29)}
      {ciuffo(71)}
    </g>
  );
}

// Fila di lucine colorate (maglione premio del gioco Calzini spaiati): filo verde scuro e lampadine che si accendono a turno
function FiloLucine() {
  // il filo ondeggia di traverso lungo la maglia (niente arco), in alto: le lucine si vedono anche nelle toppe piccole
  const y = (x: number) => Math.round((78.5 + Math.sin((x - 18) / 7) * 2.4) * 100) / 100;
  const punti = [26, 34, 42, 50, 58, 66, 74].map((x) => [x, y(x)]);
  const colori = ["#f6c94a", "#7fd3ff", "#ff7ad9", "#9dff8a"];
  return (
    <g>
      <path d={`M20 ${y(20)}` + Array.from({ length: 31 }, (_, i) => 20 + i * 2).map((x) => `L${x} ${y(x)}`).join("")} fill="none" stroke="#6b6b6b" strokeWidth="1" />
      {punti.map(([x, yy], i) => (
        <g key={x}>
          <rect x={x - 1} y={yy - 0.2} width="2" height="1.6" fill="#6b6b6b" />
          <ellipse className="lucina" style={{ animationDelay: `${(i % 4) * 0.35}s` }} cx={x} cy={yy + 3.6} rx="2.1" ry="2.9" fill={colori[i % 4]} />
        </g>
      ))}
    </g>
  );
}
// Brina sui capelli (premio del gioco Trova l'intruso): cristalli bianchi che brillano
function CristalliBrina() {
  return (
    <g className="brina" stroke="#fff" strokeWidth=".8" strokeLinecap="round">
      {[[38, 25], [55, 21], [64, 30], [33, 35]].map(([x, y], i) => (
        <path key={i} style={{ animationDelay: `${i * 0.5}s` }} d={`M${x - 2.2} ${y}h4.4M${x} ${y - 2.2}v4.4M${x - 1.5} ${y - 1.5}l3 3M${x + 1.5} ${y - 1.5}l-3 3`} />
      ))}
    </g>
  );
}

// Cappello di Natale (premio dell'easter egg "Secret secret Santa"): feltro rosso che ricade di lato,
// bordo di pelliccia bianca a pallini e pompon
// ---- Doni del blocco F (PIANO-GIOCHI.md sezione 12) ----

// Baffi di panna (premio del gioco Le tre tazze): bianchi e soffici, col ricciolo alle punte
// Si disegna DOPO il viso: copre la bocca e i rossori delle guance.
function BaffiPanna() {
  const lobi: [number, number, number][] = [[4.5, 55, 5], [9.5, 53, 4.8], [14, 53.5, 4.2], [17.8, 50.5, 3.2]];
  const forme = (
    <>
      {[-1, 1].flatMap((l) => lobi.map(([dx, y, r]) => <circle key={`${l}${dx}`} cx={50 + l * dx} cy={y} r={r} />))}
      <ellipse cx="50" cy="54.5" rx="6.5" ry="4.2" />
    </>
  );
  return (
    <g>
      {/* prima il contorno di tutto, poi il bianco sopra: niente righe fra un ricciolo e l'altro */}
      <g fill="#d9ccae" stroke="#d9ccae" strokeWidth="1.6">{forme}</g>
      <g fill="#fffdf6">{forme}</g>
      <path d="M43 56c2 1.4 4.6 1.4 7 0 2.4 1.4 5 1.4 7 0M34 55c1.6 1 3.4 1 5 0M61 55c1.6 1 3.4 1 5 0" stroke="#e7dcc3" strokeWidth=".8" fill="none" strokeLinecap="round" />
    </g>
  );
}

const SAGOMA_MAGLIA = "M14 100c0-18 14-30 36-30s36 12 36 30z";

// Maglione di Natale classico (gioco Il barattolo delle palline): panna, fasce a zigzag nordiche con due renne
// nere che saltano attorno a un fiocco di neve azzurro, rombini grigi sparsi. Disegnato su base panna (MAGLIONI[8]).
function DecoroNatale() {
  const zig = (y: number, h: number) => `M12 ${y}` + Array.from({ length: 19 }, (_, i) => `L${16 + i * 4} ${i % 2 ? y : y + h}`).join("");
  const rombo = (x: number, y: number) => `M${x} ${y - 1.3}l1.1 1.3-1.1 1.3-1.1-1.3z`;
  const renna = (x: number, verso: number) => (
    <g transform={`translate(${x} 91.5) scale(${verso} 1)`} fill="#1c1c1c">
      <ellipse cx="0" cy="0" rx="3.6" ry="2" />
      <path d="M2.4-.6l2.4-3.2 1.6.8-.6 1.8z" />
      <circle cx="5.6" cy="-4" r="1.5" />
      <path d="M-3 .4l-2.4 3.2 1 .6 2.6-2.6zM-1.6 1.6l-1.8 3.8 1.2.2 1.8-3.4zM1.6 1.6l2.2 3 1-.6-1.8-3.2zM3 .6l3 1.8.6-.9-2.6-2z" />
      <path d="M5.2-5.2l-.8-2.4M5.2-5.2l1.4-1.6M6.2-5.4l1-1.8" stroke="#1c1c1c" strokeWidth=".6" fill="none" strokeLinecap="round" />
    </g>
  );
  return (
    <g>
      <defs>
        <clipPath id="clip-natale">
          <path d={SAGOMA_MAGLIA} />
        </clipPath>
      </defs>
      <g clipPath="url(#clip-natale)">
        {/* colletto a coste */}
        <path d="M37 71.4c4 2.4 22 2.4 26 0" fill="none" stroke="#d3c9ae" strokeWidth="2.2" strokeLinecap="round" />
        {/* fascia a zigzag in alto: nero con azzurro sotto */}
        <path d={zig(78, 3)} fill="none" stroke="#1c1c1c" strokeWidth="1" strokeLinejoin="round" />
        <path d={zig(81, 3)} fill="none" stroke="#9cc4ec" strokeWidth="1.8" strokeLinejoin="round" />
        {[18, 26, 34, 42, 50, 58, 66, 74, 82].map((x) => (
          <path key={x} d={rombo(x, 85.4)} fill="#a8abb0" />
        ))}
        {/* le due renne e il fiocco di neve */}
        {renna(31, 1)}
        {renna(69, -1)}
        <g stroke="#9cc4ec" strokeWidth="2" strokeLinecap="round">
          <path d="M50 86.2v10.6M44.7 91.5h10.6M46.2 87.7l7.6 7.6M53.8 87.7l-7.6 7.6" />
        </g>
        <circle cx="50" cy="91.5" r=".9" fill="#1c1c1c" />
        {/* fascia a zigzag in basso */}
        <path d={zig(97, 3)} fill="none" stroke="#9cc4ec" strokeWidth="1.4" strokeLinejoin="round" />
        <path d={zig(99.4, 3)} fill="none" stroke="#1c1c1c" strokeWidth="1" strokeLinejoin="round" />
      </g>
    </g>
  );
}

// Maglione "omino di zenzero" (gioco Biscotti allo zenzero): marrone, con l'omino di glassa e i bottoni
function DecoroZenzero() {
  return (
    <g>
      <defs>
        <clipPath id="clip-zenzero">
          <path d={SAGOMA_MAGLIA} />
        </clipPath>
      </defs>
      <g clipPath="url(#clip-zenzero)">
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

// Maglione a trecce (gioco Il gomitolo): lana color avena con cinque trecce
function DecoroTrecce() {
  const colonne = [22, 36, 50, 64, 78];
  const filo = (x: number, fase: number) => {
    const pts: string[] = [];
    for (let y = 76; y <= 100; y += 0.5) pts.push(`${(x + 2.6 * Math.sin(((y - 76) / 3.4) * Math.PI + fase)).toFixed(2)} ${y}`);
    return "M" + pts.join("L");
  };
  return (
    <g>
      <defs>
        <clipPath id="clip-trecce">
          <path d={SAGOMA_MAGLIA} />
        </clipPath>
      </defs>
      <g clipPath="url(#clip-trecce)">
        {[29, 43, 57, 71].map((x) => (
          <path key={x} d={`M${x} 76v24`} stroke="#cdbf9d" strokeWidth=".8" strokeDasharray="1.2 1.2" />
        ))}
        {colonne.map((x) => (
          <g key={x} fill="none" strokeLinecap="round">
            <path d={filo(x, 0)} stroke="#b9a678" strokeWidth="2.1" />
            <path d={filo(x, Math.PI)} stroke="#d4c6a2" strokeWidth="2.1" />
          </g>
        ))}
      </g>
    </g>
  );
}

// Occhiali a mezzaluna (gioco Il conto dell'elfo): da contabile, montatura dorata e lenti basse sul naso
function OcchialiMezzaluna() {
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

// Berretto da capotreno (gioco Il trenino): blu, fascia vermiglia con filo d'oro, visiera nera e stella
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

// Cappello regalo (gioco Impila i regali): una scatola col coperchio e il fiocco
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

// Cappello da detective (gioco Trova l'intruso): tweed a quadri, due visiere e le paraorecchie legate sopra
function CappelloDetective() {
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

export function CappelloNatale() {
  return (
    <g transform="rotate(-6 50 30)">
      <path d="M31 30c0-12 7-21 19-22 9-1 17 3 22 9 4 5 7 11 12 13-2 3-6 3-9 0-3-4-5-8-8-10 1 4 1 7 0 10z" fill="#d9381e" />
      <path d="M44 12c6-2 13 0 18 5" fill="none" stroke="#a82a14" strokeWidth="1.2" strokeLinecap="round" opacity=".7" />
      <path d="M29 27c7-3 14-4 21-4s14 1 21 4c1 3 1 6 0 8-7-3-14-4-21-4s-14 1-21 4c-1-2-1-5 0-8z" fill="#f7f1e3" />
      <g fill="#ddd2bc">
        <circle cx="35" cy="29" r="1" /><circle cx="42" cy="27.5" r="1" /><circle cx="50" cy="27" r="1" /><circle cx="58" cy="27.5" r="1" /><circle cx="65" cy="29" r="1" />
      </g>
      <circle cx="80" cy="31" r="5" fill="#f7f1e3" />
      <circle cx="79" cy="30" r="1.6" fill="#fff" opacity=".8" />
    </g>
  );
}

export function Avatar({ look, className, titolo }: { look: Look; className?: string; titolo?: string }) {
  const pelle = PELLI[look.pelle];
  const capelli = COLORI_CAPELLI[look.coloreCapelli];
  const maglia = MAGLIONI[look.maglione];
  const filo = look.maglione === 2 || look.maglione === 4 ? "#2c4a32" : "#f3e8cf";
  const ha = (a: string) => look.accessori.includes(a);
  const hijab = look.capelli === CAPELLI_HIJAB;
  // il velo ha un colore suo: gli effetti dei capelli (olografico, neon, brina) non lo toccano
  const olografico = look.coloreCapelli === COLORE_OLOGRAFICO;
  const neon = look.coloreCapelli === COLORE_NEON && !hijab;
  const brina = look.coloreCapelli === COLORE_BRINA && !hijab;
  const coloreChioma = hijab ? COLORI_VELO[look.coloreVelo ?? 0] : capelli;
  const classeCapelli = olografico && !hijab ? "capelli-olografici" : undefined;
  const alone = neon ? "url(#alone-neon)" : undefined; // filtro SVG (Safari non applica i filtri CSS dentro gli SVG)
  const godo = look.maglione === MAGLIONE_GODO;
  const lucine = look.maglione === MAGLIONE_LUCINE;
  const cowboy = ha("cowboy");
  const natale = !cowboy && ha("natale");
  // con il cappello i capelli si vedono solo sotto la tesa (e ai lati)
  const taglio = cowboy || natale ? "url(#sotto-cappello)" : undefined;
  return (
    <svg viewBox="0 0 100 100" className={className} role={titolo ? "img" : undefined} aria-label={titolo} aria-hidden={titolo ? undefined : true}>
      {olografico && (
        <defs>
          <linearGradient id="avatar-olografico" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff4fae" />
            <stop offset=".3" stopColor="#2fb8ff" />
            <stop offset=".55" stopColor="#8a5cff" />
            <stop offset=".8" stopColor="#ffc92e" />
            <stop offset="1" stopColor="#1fd69a" />
          </linearGradient>
        </defs>
      )}
      {brina && (
        <defs>
          {/* azzurro ghiaccio deciso alla radice, bianco brina sulle punte: si stacca dalla toppa crema */}
          <linearGradient id="avatar-brina" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4f98c9" />
            <stop offset=".55" stopColor="#8cc8ec" />
            <stop offset="1" stopColor="#dff3ff" />
          </linearGradient>
        </defs>
      )}
      {neon && (
        <defs>
          <filter id="alone-neon" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="1.4" result="sfocato" />
            <feMerge>
              <feMergeNode in="sfocato" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
      )}
      {(cowboy || natale) && (
        <defs>
          <clipPath id="sotto-cappello">
            <path d="M0 100V0h12v34L88 23V0h12v100z" />
          </clipPath>
        </defs>
      )}
      {/* capelli dietro */}
      <g className={classeCapelli} clipPath={taglio} filter={alone}>
        <Capelli stile={look.capelli} c={coloreChioma} dietro />
      </g>
      {/* spalle e maglione (o il lupetto grigio, se indossato) */}
      {ha("sciarpa") ? (
        <g>
          <path d="M14 100c0-18 14-30 36-30s36 12 36 30z" fill="#8e9298" />
          {[24, 32, 40, 48, 56, 64, 72].map((x) => (
            <path key={x} d={`M${x} ${84 - Math.abs(x - 48) * 0.18}v16`} stroke="#7a7e84" strokeWidth="1.4" />
          ))}
        </g>
      ) : (
        <>
          <path d="M14 100c0-18 14-30 36-30s36 12 36 30z" fill={maglia} />
          {look.maglione === MAGLIONE_NATALE ? (
            <DecoroNatale />
          ) : look.maglione === MAGLIONE_ZENZERO ? (
            <DecoroZenzero />
          ) : look.maglione === MAGLIONE_TRECCE ? (
            <DecoroTrecce />
          ) : lucine ? (
            <FiloLucine />
          ) : godo ? (
            <>
              <PuntoCroceGodo />
              {/* fila di rombi nordici */}
              {[22, 30, 38, 46, 54, 62, 70, 78].map((x) => (
                <path key={x} d={`M${x} 92.5l3 3.5-3 3.5-3-3.5z`} fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth=".9" />
              ))}
            </>
          ) : (
            <>
              <path d="M18 92c8-4 20-6 32-6s24 2 32 6" fill="none" stroke={filo} strokeWidth="2" strokeDasharray="3 3" strokeLinecap="round" opacity=".9" />
              {[26, 38, 50, 62, 74].map((x) => (
                <path key={x} d={`M${x - 3} 96l3-4 3 4-3 4z`} fill={filo} opacity=".9" />
              ))}
            </>
          )}
        </>
      )}
      {/* collo */}
      <rect x="44" y="62" width="12" height="12" rx="5" fill={scurisci(pelle, 0.9)} />
      {ha("sciarpa") && (
        // collo alto arrotolato del lupetto
        <g>
          <rect x="37" y="61" width="26" height="14" rx="6" fill="#8e9298" />
          <path d="M39 65.5h22M39 69.5h22" stroke="#7a7e84" strokeWidth="1.3" />
        </g>
      )}
      {look.girocollo && !ha("sciarpa") && <Girocollo />}
      {/* testa */}
      <g fill={pelle}>
        <circle cx="30.5" cy="47" r="3.5" />
        <circle cx="69.5" cy="47" r="3.5" />
        <circle cx="50" cy="45" r="20" />
      </g>
      {look.barba !== BARBA_MANUBRIO && (
        <g className={classeCapelli} filter={alone}>
          <Barba tipo={look.barba} c={capelli} />
        </g>
      )}
      {/* viso */}
      <circle cx="43" cy="47" r="2.2" fill="#1c241d" />
      <circle cx="57" cy="47" r="2.2" fill="#1c241d" />
      <circle cx="39" cy="53" r="3.6" fill="#e5481e" opacity=".28" />
      <circle cx="61" cy="53" r="3.6" fill="#e5481e" opacity=".28" />
      {/* il sorriso: con la barba piena non si vede (è coperto) */}
      {look.barba !== 1 && look.barba !== 2 && (
        <path d="M46 55c2 2.4 6 2.4 8 0" fill="none" stroke="#1c241d" strokeWidth="1.8" strokeLinecap="round" />
      )}
      {/* i baffi veri stanno sopra i rossori e sopra la bocca, che si intravede sotto */}
      {look.barba === BARBA_MANUBRIO && (
        <g className={classeCapelli} filter={alone}>
          <Barba tipo={BARBA_MANUBRIO} c={capelli} />
        </g>
      )}
      {look.barba === BARBA_PERFORMATIVO && (
        <g className={classeCapelli} filter={alone}>
          <BaffoPerformativo c={capelli} />
        </g>
      )}
      {look.barba === BARBA_PANNA && <BaffiPanna />}
      {look.stellina && <Stellina />}
      {ha("occhiali") || ha("occhiali_olo") ? <OcchialiVeloci olografici={ha("occhiali_olo")} /> : ha("mezzaluna") ? <OcchialiMezzaluna /> : <Occhiali tipo={look.occhiali} />}
      {/* capelli davanti */}
      <g className={classeCapelli} clipPath={taglio} filter={alone}>
        <Capelli stile={look.capelli} c={coloreChioma} dietro={false} />
      </g>
      {/* col velo le orecchie sono coperte: niente orecchini */}
      <Orecchini stato={hijab ? 0 : (look.orecchini ?? 0)} />
      {brina && look.capelli !== 5 && <CristalliBrina />}
      {ha("paraorecchie") && <Paraorecchie />}
      {cowboy && <CappelloCowboy />}
      {natale && <CappelloNatale />}
      {ha("capotreno") && <BerrettoCapotreno />}
      {ha("regalo") && <CappelloRegalo />}
      {ha("detective") && <CappelloDetective />}
      {ha("corna") && <CerchiettoCorna />}

      {/* accessori */}
      {ha("sciarpa") && (
        // cartellino del reso che dondola
        <g className="cartellino">
          <path d="M60 68c3 3 4 7 4 11" fill="none" stroke="#1c241d" strokeWidth=".8" />
          <path d="M61 79l6-1 1.5 9-6 1z" fill="#cdb48a" />
          <circle cx="64.3" cy="80.6" r=".9" fill="#8e9298" />
          <path d="M62.6 84.4l3.8-.6" stroke="#e5481e" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

// Avatar dentro una toppa rotonda cucita (al posto della vecchia emoji).
// Sfondo oro olografico di chi ha donato al sito (stili in globals.css). Sta dietro il personaggio.
export function SfondoOro({ rif }: { rif?: Ref<HTMLSpanElement> }) {
  return (
    <span ref={rif} className="oro-strato" aria-hidden>
      <span className="oro-scintilla" style={{ left: "16%", top: "20%" }} />
      <span className="oro-scintilla" style={{ left: "70%", top: "34%", animationDelay: "0.9s" }} />
      <span className="oro-scintilla" style={{ left: "36%", top: "72%", animationDelay: "1.8s" }} />
    </span>
  );
}

export function ToppaAvatar({
  look,
  dimensione = 56,
  cliccabile = false,
  novita = false,
  nome,
  totem,
  oro = false,
  oroRif,
}: {
  look: Look | null;
  dimensione?: number;
  cliccabile?: boolean;
  novita?: boolean;
  nome?: string;
  totem?: { profilo: Profilo; nome: string; immagine?: string | null } | null; // il badge del totem accanto al personaggio
  oro?: boolean; // sfondo oro olografico (dono per chi ha donato)
  oroRif?: Ref<HTMLSpanElement>; // solo per il pop-up del dono: lo strato oro, da svelare con la transizione
}) {
  const conOro = oro || !!oroRif || !!look?.accessori?.includes(SFONDO_ORO);
  const toppa = (
    <span className={`toppa overflow-hidden ${look?.cucitura ? "toppa-senza-cucitura" : ""} ${cliccabile ? "cliccabile stoffa-chiara" : ""} ${conOro ? "toppa-oro" : ""}`} style={{ width: dimensione, height: dimensione }}>
      {conOro && <SfondoOro rif={oroRif} />}
      {look?.cucitura ? <Cucitura tipo={look.cucitura} dimensione={dimensione} /> : null}
      {look ? (
        <Avatar look={look} titolo={nome} className="relative top-[8%] h-full w-full" />
      ) : (
        <span className="text-inchiostro/40" aria-hidden style={{ fontSize: dimensione * 0.4 }}>
          ·
        </span>
      )}
      {novita && <span className="absolute top-0.5 right-0 size-3.5 rounded-full bg-senape shadow-[0_0_0_2px_var(--color-abete)]" />}
    </span>
  );
  if (!totem) return toppa;
  return (
    <span className="relative inline-flex flex-none">
      {toppa}
      {/* in alto a destra, un po' fuori dalla toppa: così il francobollo non copre il look */}
      <BadgeTotem profilo={totem.profilo} nome={totem.nome} immagine={totem.immagine} dimensione={Math.round(dimensione * 0.42)} className="pointer-events-none absolute -top-[6%] -right-[14%]" />
    </span>
  );
}

// Dalla lista dei profili (user_id, look) al look di una persona; null se non è ancora entrata.
export function lookDi(profili: { user_id: string; look: unknown }[] | null, userId: string | null): Look | null {
  if (!userId) return null;
  return normalizzaLook(profili?.find((p) => p.user_id === userId)?.look, userId);
}

// Le cuciture "di lusso" intorno alla toppa: catenella, tulipano, felce, punto croce.
// Stesse regole della filza (.toppa::before in globals.css): verde abete al 55%, filo di 1,5 px veri
// a ogni dimensione, linea centrale sullo stesso cerchio (bordo − 4 px − metà filo). Stanno SOTTO il busto.
export const FILO_CUCITURA = "rgb(44 74 50 / 0.55)";
export function Cucitura({ tipo, dimensione }: { tipo: number; dimensione: number }) {
  // stessa distanza dal bordo della cucitura normale (.toppa::before in globals.css): max(4px, 7%)
  const R = ((dimensione / 2 - Math.max(4, dimensione * 0.07) - 0.75) * 100) / dimensione; // in unità del viewBox (100)
  const k = R / 43; // i motivi erano disegnati per il raggio 43: restano proporzionati
  const filo = FILO_CUCITURA;
  const tratto = { stroke: filo, strokeWidth: 1.5, vectorEffect: "non-scaling-stroke" as const, fill: "none", strokeLinecap: "round" as const };
  // arrotondate: server e browser possono differire nell'ultima cifra di cos/sin e React segnalerebbe un errore di idratazione
  const arrotonda = (n: number) => Math.round(n * 1000) / 1000;
  const p = (a: number, r = R) => [arrotonda(50 + r * Math.cos(a)), arrotonda(50 + r * Math.sin(a))] as const;
  const gradi = (a: number) => (a * 180) / Math.PI;
  let segni: ReactNode = null;
  if (tipo === 1) {
    // catenella: anelli a goccia uno dentro l'altro
    const N = 18;
    segni = Array.from({ length: N }, (_, j) => {
      const a = (j / N) * Math.PI * 2;
      const [x, y] = p(a);
      return <ellipse key={j} cx={x} cy={y} rx={5.2 * k} ry={2.6 * k} transform={`rotate(${gradi(a) + 90} ${x} ${y})`} {...tratto} />;
    });
  } else if (tipo === 2) {
    // tulipano: una coppa (punto lanciato) con un punto dritto che la attraversa
    const N = 12;
    segni = Array.from({ length: N }, (_, j) => {
      const a = (j / N) * Math.PI * 2;
      const [x, y] = p(a);
      return (
        <g key={j} transform={`rotate(${gradi(a) + 90} ${x} ${y}) translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})`}>
          <path d={`M${x - 3.2} ${y - 3.4}c0 4 1.4 6 3.2 6s3.2-2 3.2-6`} {...tratto} />
          <path d={`M${x} ${y - 4.4}v8.4`} {...tratto} />
          <path d={`M${x - 2.4} ${y + 4.6}h4.8`} {...tratto} />
        </g>
      );
    });
  } else if (tipo === 3) {
    // felce: una linea centrale e, a intervalli, due punti che partono dallo stesso foro
    const N = 16;
    segni = (
      <>
        <circle cx="50" cy="50" r={R} {...tratto} strokeDasharray="5 3" />
        {Array.from({ length: N }, (_, j) => {
          const a = (j / N) * Math.PI * 2;
          const [x, y] = p(a);
          return <path key={j} d={`M${x} ${y}l${-3.6 * k} ${3.6 * k}M${x} ${y}l${3.6 * k} ${3.6 * k}`} transform={`rotate(${gradi(a) + 90} ${x} ${y})`} {...tratto} />;
        })}
      </>
    );
  } else if (tipo === 4) {
    // punto croce: tante piccole x
    const N = 22;
    const m = 2.2 * k;
    segni = Array.from({ length: N }, (_, j) => {
      const a = (j / N) * Math.PI * 2;
      const [x, y] = p(a);
      return <path key={j} d={`M${x - m} ${y - m}l${2 * m} ${2 * m}M${x + m} ${y - m}l${-2 * m} ${2 * m}`} {...tratto} />;
    });
  } else if (tipo === CUCITURA_CARAMELLE) {
    // caramelle: il filo a strisce rosse e crema (bastoncino di zucchero) con quattro caramelle incartate in alto
    segni = (
      <>
        <circle cx="50" cy="50" r={R} fill="none" stroke="#fbf6ea" strokeWidth="3" />
        <circle cx="50" cy="50" r={R} fill="none" stroke="#e5481e" strokeWidth="3" strokeDasharray="5.4 5.4" />
        {[-155, -115, -75, -35].map((g) => {
          const [x, y] = p((g * Math.PI) / 180);
          return (
            <g key={g} transform={`translate(${x} ${y}) rotate(${g + 90}) scale(${k})`}>
              <path d="M-5.6 -2.4l3.4 2.4-3.4 2.4zM5.6 -2.4l-3.4 2.4 3.4 2.4z" fill="#fbf6ea" stroke={filo} strokeWidth=".5" />
              <circle r="3.1" fill="#e5481e" stroke="#fbf6ea" strokeWidth=".7" />
              <path d="M-2.2 -1.4c1.6.8 3 2.2 4.4 4.4" stroke="#fbf6ea" strokeWidth=".9" fill="none" />
            </g>
          );
        })}
      </>
    );
  } else if (tipo === CUCITURA_LUCINE) {
    // lucine: il filo della filza con tante lampadine colorate che si accendono a turno
    const N = 14;
    const colori = ["#f6c94a", "#e5481e", "#7fd3ff", "#ff7ad9"];
    segni = (
      <>
        <circle cx="50" cy="50" r={R} {...tratto} />
        {Array.from({ length: N }, (_, j) => {
          const a = (j / N) * Math.PI * 2;
          const [x, y] = p(a, R + 0.5);
          return <ellipse key={j} className="lucina" style={{ animationDelay: `${(j % 4) * 0.35}s` }} cx={x} cy={y} rx={2.4 * k} ry={3.4 * k} fill={colori[j % 4]} transform={`rotate(${gradi(a) + 90} ${x} ${y})`} />;
        })}
      </>
    );
  }
  return (
    <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
      {segni}
    </svg>
  );
}
