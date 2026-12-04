// Gioco 15 · IL CONTO DELL'ELFO (PIANO-GIOCHI.md sezione 11)
// Al mercatino di Natale l'elfo ha bisogno di conti lampo: tocca la risposta giusta tra quattro prima che finisca il
// tempo. Le domande diventano sempre più difficili e il tempo sempre meno. Hai tre cuori: una risposta sbagliata (o il
// tempo scaduto) ne toglie uno e ti costa dei punti. Più sei veloce, più punti. 90 secondi.
import { casuale, limita, stile, type Evento, type Gioco, type Mondo, type Tocco } from "./base.ts";

// ----- costanti (taratura) -----
const VITE = 3;
const TETTO = 90; // s
const TEMPO_DOMANDA = (n: number) => Math.max(3.2, 8 - 0.22 * n); // s per rispondere
const PAUSA = 0.7; // s in cui si vede la risposta giusta
const PUNTI = 10;
const PUNTI_VELOCITA = 6; // per ogni secondo risparmiato
const PENA = 10; // punti tolti per una risposta sbagliata
const OGNI_SERIE = 5; // ogni quante risposte giuste di fila il moltiplicatore cresce

const OGGETTI: [string, string, string][] = [
  ["panettone", "panettoni", "m"], ["mandarino", "mandarini", "m"], ["candela", "candele", "f"], ["calza", "calze", "f"],
  ["biscotto", "biscotti", "m"], ["pallina", "palline", "f"], ["nastro", "nastri", "m"], ["pandoro", "pandori", "m"],
];

export type Domanda = { testo: string; risposte: number[]; giusta: number; limite: number; nata: number };
export type StatoConto = {
  caso: () => number;
  t: number;
  domanda: Domanda;
  fatte: number;
  vite: number;
  serie: number;
  punti: number;
  esito: { t: number; scelta: number; ok: boolean } | null;
  conti: { giuste: number; sbagliate: number; scadute: number };
  fine: boolean;
  eventi: Evento[];
};

export function geometria(m: Mondo) {
  const larghezza = (m.w - 48) / 2;
  const altezza = 88;
  const y0 = m.sopra + (m.h - m.sopra - m.sotto) * 0.42;
  return { larghezza, altezza, bottone: (i: number) => ({ x: 16 + (i % 2) * (larghezza + 16), y: y0 + Math.floor(i / 2) * (altezza + 16), w: larghezza, h: altezza }), y0 };
}

const int = (s: StatoConto, a: number, b: number) => a + Math.floor(s.caso() * (b - a + 1));

function creaDomanda(s: StatoConto): Domanda {
  const d = Math.floor(s.fatte / 3); // difficoltà: sale ogni 3 domande
  const tipo = Math.floor(s.caso() * Math.min(5, 2 + d));
  let testo = "";
  let r = 0;
  const og = OGGETTI[int(s, 0, OGGETTI.length - 1)];
  if (tipo === 0) {
    const a = int(s, 3, 12 + 4 * d);
    const b = int(s, 3, 12 + 4 * d);
    testo = `${a} + ${b}`;
    r = a + b;
  } else if (tipo === 1) {
    const a = int(s, 12, 30 + 8 * d);
    const b = int(s, 3, a - 2);
    testo = `${a} − ${b}`;
    r = a - b;
  } else if (tipo === 2) {
    const n = int(s, 2, 5 + Math.min(d, 4));
    const p = int(s, 2, 6 + Math.min(d, 5));
    testo = `${n} ${og[1]} a ${p} € ciascuno: quanto spendi?`;
    r = n * p;
  } else if (tipo === 3) {
    const n = int(s, 2, 4 + Math.min(d, 4));
    const p = int(s, 2, 7);
    const tot = n * p;
    const paga = Math.ceil((tot + 1) / 5) * 5 + (s.caso() < 0.4 ? 10 : 0);
    testo = `${n} ${og[1]} a ${p} €. Paghi ${paga} €: quanto è il resto?`;
    r = paga - tot;
  } else {
    const a = int(s, 4, 15 + 3 * d);
    const b = int(s, 4, 15 + 3 * d);
    const c = int(s, 3, 9 + 2 * d);
    testo = `${a} + ${b} + ${c}`;
    r = a + b + c;
  }
  // tre risposte sbagliate vicine a quella giusta (stessa cifra delle unità o a un passo)
  const candidate = [r + 1, r - 1, r + 2, r - 2, r + 10, r - 10, r + 5, r - 5, r + 3, r - 3].filter((x) => x > 0 && x !== r);
  const scelte = new Set<number>();
  while (scelte.size < 3) scelte.add(candidate[int(s, 0, candidate.length - 1)]);
  const risposte = [r, ...scelte];
  for (let i = risposte.length - 1; i > 0; i--) {
    const j = int(s, 0, i);
    [risposte[i], risposte[j]] = [risposte[j], risposte[i]];
  }
  return { testo, risposte, giusta: risposte.indexOf(r), limite: TEMPO_DOMANDA(s.fatte), nata: s.t };
}

const dentro = (x: number, y: number, r: { x: number; y: number; w: number; h: number }) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

export const conto: Gioco<StatoConto> = {
  crea(seme) {
    const s = {
      caso: casuale(seme),
      t: 0,
      domanda: null as unknown as Domanda,
      fatte: 0,
      vite: VITE,
      serie: 0,
      punti: 0,
      esito: null,
      conti: { giuste: 0, sbagliate: 0, scadute: 0 },
      fine: false,
      eventi: [],
    } as StatoConto;
    s.domanda = creaDomanda(s);
    return s;
  },

  aggiorna(s, dt, tocchi: readonly Tocco[], m) {
    if (s.fine) return;
    s.t += dt;
    const g = geometria(m);
    const d = s.domanda;
    if (s.esito) {
      if (s.t - s.esito.t >= PAUSA) {
        s.esito = null;
        if (s.vite <= 0) {
          s.fine = true;
          s.eventi.push({ tipo: "fine" });
        } else {
          s.fatte++;
          s.domanda = creaDomanda(s);
        }
      }
    } else {
      const resto = d.limite - (s.t - d.nata);
      let scelta = -1;
      for (const tc of tocchi) {
        if (tc.tipo !== "giu") continue;
        for (let i = 0; i < 4; i++) if (dentro(tc.x, tc.y, g.bottone(i))) scelta = i;
        if (scelta >= 0) break;
      }
      if (scelta >= 0 || resto <= 0) {
        const ok = scelta === d.giusta;
        const b = g.bottone(scelta >= 0 ? scelta : d.giusta);
        s.esito = { t: s.t, scelta, ok };
        if (ok) {
          s.serie++;
          s.conti.giuste++;
          const mult = Math.min(2, 1 + Math.floor(s.serie / OGNI_SERIE) * 0.25);
          const p = Math.round((PUNTI + limita(resto, 0, 9) * PUNTI_VELOCITA) * mult);
          s.punti += p;
          s.eventi.push({ tipo: "giusta", x: b.x + b.w / 2, y: b.y, testo: `+${p}`, livello: Math.min(s.serie, 12) });
        } else {
          s.vite--;
          s.serie = 0;
          if (scelta < 0) s.conti.scadute++;
          else s.conti.sbagliate++;
          s.punti = Math.max(0, s.punti - PENA);
          s.eventi.push({ tipo: "sbagliata", x: b.x + b.w / 2, y: b.y, testo: scelta < 0 ? `tempo scaduto! −${PENA}` : `−${PENA}` });
        }
      }
    }
    if (s.t >= TETTO && !s.fine) {
      s.fine = true;
      s.eventi.push({ tipo: "fine" });
    }
  },

  finito: (s) => s.fine,
  hud: (s) => ({ punteggio: s.punti, tempo: Math.max(0, TETTO - s.t), vite: s.vite, viteMax: VITE, molt: s.serie >= OGNI_SERIE ? Math.min(2, 1 + Math.floor(s.serie / OGNI_SERIE) * 0.25) : undefined }),
  eventi: (s) => s.eventi,
  stats: (s) => ({ ...s.conti }),

  disegna(ctx, s, m) {
    ctx.clearRect(-20, -20, m.w + 40, m.h + 40);
    const g = geometria(m);
    const d = s.domanda;
    // la domanda su un cartellino di stoffa
    ctx.fillStyle = "#f3e8cf";
    ctx.beginPath();
    ctx.roundRect(16, m.sopra + 6, m.w - 32, g.y0 - m.sopra - 40, 20);
    ctx.fill();
    ctx.strokeStyle = "rgba(30,56,38,.35)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.roundRect(22, m.sopra + 12, m.w - 44, g.y0 - m.sopra - 52, 15);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#1e3826";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lungo = d.testo.length > 16;
    ctx.font = `700 ${lungo ? 21 : 44}px ${stile.fontTitoli}`;
    const righe = lungo ? spezza(ctx, d.testo, m.w - 76) : [`${d.testo} = ?`];
    const hCart = g.y0 - m.sopra - 40;
    righe.forEach((r, i) => ctx.fillText(r, m.w / 2, m.sopra + 6 + hCart / 2 + (i - (righe.length - 1) / 2) * (lungo ? 28 : 50)));
    // il tempo che resta
    const resto = s.esito ? 0 : limita(1 - (s.t - d.nata) / d.limite, 0, 1);
    ctx.fillStyle = "rgba(251,246,234,.2)";
    ctx.beginPath();
    ctx.roundRect(16, g.y0 - 22, m.w - 32, 8, 4);
    ctx.fill();
    if (!s.esito) {
      ctx.fillStyle = resto < 0.3 ? "#e5481e" : "#f6c94a";
      ctx.beginPath();
      ctx.roundRect(16, g.y0 - 22, Math.max(8, (m.w - 32) * resto), 8, 4);
      ctx.fill();
    }
    // le quattro risposte (in rilievo: si toccano)
    d.risposte.forEach((r, i) => {
      const b = g.bottone(i);
      let colore = "#fbf6ea";
      let ombra = "#cdbb94";
      let testoC = "#1e3826";
      if (s.esito) {
        if (i === d.giusta) [colore, ombra, testoC] = ["#3f8f5a", "#1e5b3a", "#fbf6ea"];
        else if (i === s.esito.scelta) [colore, ombra, testoC] = ["#e5481e", "#a82d10", "#fbf6ea"];
      }
      ctx.fillStyle = ombra;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y + 5, b.w, b.h, 24);
      ctx.fill();
      ctx.fillStyle = colore;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 24);
      ctx.fill();
      ctx.fillStyle = testoC;
      ctx.font = `700 34px ${stile.fontTitoli}`;
      ctx.fillText(String(r), b.x + b.w / 2, b.y + b.h / 2);
    });
  },

  effetto(e, fx) {
    if (e.tipo === "giusta") {
      fx.scoppio(e.x!, e.y!, ["#f6c94a", "#fbf6ea"], 12, { velocita: 190, gravita: 380, dimensione: 3 });
      fx.testo(e.x!, e.y! - 12, e.testo!, "#f6c94a", 24);
      fx.suono("colpo", e.livello ?? 0);
    } else if (e.tipo === "sbagliata") {
      fx.trema(7);
      fx.testo(e.x!, e.y! - 12, e.testo!, "#e5481e", 22);
      fx.suono("sbaglio");
    } else if (e.tipo === "fine") fx.suono("fineGioco");
  },
};

function spezza(ctx: CanvasRenderingContext2D, testo: string, largo: number): string[] {
  const parole = testo.split(" ");
  const righe: string[] = [];
  let cur = "";
  for (const p of parole) {
    const prova = cur ? `${cur} ${p}` : p;
    if (ctx.measureText(prova).width > largo && cur) {
      righe.push(cur);
      cur = p;
    } else cur = prova;
  }
  if (cur) righe.push(cur);
  return righe;
}
