// Giocatori finti (bot) per provare la logica dei giochi senza browser. Usati da tests/unit/giochi-logica.test.ts
// e dallo script lungo test-e2e/giochi-logica.ts. bravura 1 = fortissimo (più di una persona vera), 0.4 = medio.
import { PASSO, casuale, type Mondo, type Tocco } from "../../lib/giochi/base.ts";
import { geometria, type StatoCampanelli } from "../../lib/giochi/campanelli.ts";
import { GIOCHI } from "../../lib/giochi/elenco.ts";
import { levettaSguardo, tastoTira, visibile, type StatoPandoom } from "../../lib/giochi/pandoom.ts";
import type { StatoPalline } from "../../lib/giochi/palline.ts";
import { velocita as velocitaRegali, type StatoRegali } from "../../lib/giochi/regali.ts";
import { corridoio, type StatoSlitta } from "../../lib/giochi/slitta.ts";

export const MONDI: Mondo[] = [
  { w: 390, h: 844, sopra: 88 + 47, sotto: 16 + 34 }, // iPhone
  { w: 360, h: 640, sopra: 88, sotto: 16 }, // Android piccolo
  { w: 448, h: 900, sopra: 88, sotto: 16 }, // computer
];

// Bot: bravura 1 = fortissimo (più di una persona vera), 0.4 = medio
type Bot = (s: never, m: Mondo, caso: () => number, bravura: number) => Tocco[];
const tocco = (x: number, y: number): Tocco => ({ tipo: "giu", id: 1, x, y });


const botPalline: Bot = (s: StatoPalline, m, caso, bravura) => {
  const out: Tocco[] = [];
  for (const p of s.palline) {
    if (!p.viva || p.y < m.sopra) continue;
    const giusta = (p.tipo === "oro" && p.spegne < 0) || p.tipo === "cometa"; // il bot "sa" quali sono travestite
    // il bot medio a volte tocca il carbone per sbaglio o si perde una dorata
    if (giusta && caso() < bravura * 0.12) out.push(tocco(p.x + (caso() - 0.5) * 16, p.y + (caso() - 0.5) * 16));
    if (!giusta && caso() < (1 - bravura) * 0.004) out.push(tocco(p.x, p.y));
  }
  return out;
};

const ritardi = new WeakMap<object, number>();
const botCampanelli: Bot = (s: StatoCampanelli, m, caso, bravura) => {
  if (s.fase !== "turno") return [];
  const attesa = ritardi.get(s) ?? 0.2 + caso() * 0.5;
  if (s.t - s.ultimoTocco < attesa) {
    ritardi.set(s, attesa);
    return [];
  }
  ritardi.delete(s);
  // memoria: la probabilità di sbagliare cresce con la lunghezza (il bot bravo arriva lontano)
  const sbaglia = caso() < (bravura === 1 ? 0.004 : 0.02) * (s.seq.length / 4);
  const giusto = s.seq[s.pos];
  const i = sbaglia ? (giusto + 1) % 4 : giusto;
  const c = geometria(m).centri[s.slot[i]];
  return [tocco(c.x + (caso() - 0.5) * 40, c.y + (caso() - 0.5) * 40)];
};

// Gioco 3: il bot sceglie a ogni piano di quanto sbagliare e tocca quando il pacco è lì
// (il fortissimo sbaglia di 0-4 px e aspetta di vederlo arrivare: tanti perfetti; il medio di 0-24 px e a volte tocca a caso)
const mire = new WeakMap<object, { piano: number; mira: number; caso: boolean }>();
const botRegali: Bot = (s: StatoRegali, _m, caso, bravura) => {
  if (!s.pacco) return [];
  const piano = s.piani.length;
  const sotto = s.piani[piano - 1];
  let m = mire.get(s);
  if (!m || m.piano !== piano) {
    // errore = mira + tempismo del dito (una persona bravissima sbaglia di ~12 ms, una media di ~35 ms)
    const errore = (bravura === 1 ? caso() * 3 : caso() * 12) + velocitaRegali(piano) * caso() * (bravura === 1 ? 0.012 : 0.035);
    m = { piano, mira: sotto.x + (caso() < 0.5 ? -1 : 1) * errore, caso: bravura < 1 && caso() < 0.05 };
    mire.set(s, m);
  }
  if (m.caso) return s.t - s.pacco.nato > 0.3 ? [tocco(0, 0)] : [];
  if (s.t - s.pacco.nato < 0.25) return []; // tempo di reazione
  const passo = (velocitaRegali(piano) * 1.5) / 60; // quanto si sposta in un fotogramma (al massimo)
  return Math.abs(s.pacco.x - m.mira) <= passo / 2 ? [tocco(0, 0)] : [];
};

// Gioco 4: il bot guarda avanti e segue il centro del corridoio (il fortissimo esattamente;
// il medio con ritardo e un po' di tremolio). Se il fortissimo si schianta, il percorso era impossibile.
const botSlitta: Bot = (s: StatoSlitta, _m, caso, bravura) => {
  const avanti = bravura === 1 ? s.v * 0.07 : s.v * (0.02 + caso() * 0.05);
  const q = corridoio(s, s.dist + avanti);
  const meta = q.c + (bravura === 1 ? 0 : (caso() - 0.5) * q.hw * 2.2);
  if (!s.dito) return [{ tipo: "giu", id: 1, x: s.meta, y: 500 }];
  if (bravura < 1 && caso() < 0.6) return [];
  return [{ tipo: "muovi", id: 1, x: s.dito.x0 + (meta - s.dito.meta0) / 1.2, y: 500 }];
};

// Gioco 25 (Pandoom): il bot gira la visuale verso il nemico più vicino che vede (levetta destra) e tira quando
// lo ha nel mirino. Il medio reagisce dopo e gira più piano.
const vistoDa = new WeakMap<object, number>();
const botPandoom: Bot = (s: StatoPandoom, m, _caso, bravura) => {
  const dist = (n: { x: number; y: number }) => Math.hypot(n.x - s.x, n.y - s.y);
  const vivi = s.nemici.filter((n) => n.morto < 0);
  const n = vivi.filter((n) => visibile(s.x, s.y, n.x, n.y)).sort((a, b) => dist(a) - dist(b))[0] ?? vivi.find((n) => dist(n) < 3);
  const l = levettaSguardo(m);
  const out: Tocco[] = s.sguardo ? [] : [{ tipo: "giu", id: 2, x: l.x, y: l.y }];
  let giro = 0;
  if (!n) vistoDa.delete(s);
  else {
    const da = vistoDa.get(s) ?? s.t;
    vistoDa.set(s, da);
    if (s.t - da > (bravura === 1 ? 0.1 : 0.45)) {
      const a = Math.atan2(n.y - s.y, n.x - s.x) - s.a;
      const e = Math.atan2(Math.sin(a), Math.cos(a));
      giro = Math.max(-1, Math.min(1, e * 4)) * (bravura === 1 ? 1 : 0.6);
      const b = tastoTira(m);
      // un tocco sul tasto e subito via
      if (Math.abs(e) < 0.12 && s.t - s.ultimoTiro >= 0.35 && visibile(s.x, s.y, n.x, n.y)) out.push({ tipo: "giu", id: 3, x: b.x, y: b.y }, { tipo: "su", id: 3, x: b.x, y: b.y });
    }
  }
  out.push({ tipo: "muovi", id: 2, x: (s.sguardo?.x0 ?? l.x) + giro * 52, y: l.y });
  return out;
};

const BOT: Record<string, Bot> = { pandoom: botPandoom, palline: botPalline, campanelli: botCampanelli, regali: botRegali, slitta: botSlitta };
const nomeBot = (n: number) => ["palline", "campanelli", "regali", "slitta", "pandoom"][n - 21]; // i 5 giochi già sul sito sono il 21-25;

export function partita(n: number, seme: number, mondo: Mondo, bravura: number) {
  const { gioco } = GIOCHI.find((g) => g.n === n)!;
  const bot = BOT[nomeBot(n)];
  const s = gioco.crea(seme, mondo);
  const caso = casuale(seme ^ 0x5bd1e995);
  let passi = 0;
  const firma: string[] = [];
  while (!gioco.finito(s)) {
    const tocchi = bot(s as never, mondo, caso, bravura);
    for (const t of tocchi) firma.push(`${passi}:${t.x.toFixed(1)}`);
    gioco.aggiorna(s, PASSO, tocchi, mondo);
    gioco.eventi(s).length = 0;
    passi++;
    if (passi > 60 * 60 * 15) return { finita: false, punteggio: gioco.hud(s).punteggio, secondi: passi * PASSO, firma: firma.join(",") };
  }
  return { finita: true, punteggio: gioco.hud(s).punteggio, secondi: passi * PASSO, firma: firma.join(",") };
}
