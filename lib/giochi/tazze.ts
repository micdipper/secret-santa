// Gioco 6 · LE TRE TAZZE (PIANO-GIOCHI.md sezione 11)
// Un marshmallow sotto una tazza, le tazze si scambiano di posto sempre più in fretta: segui quella giusta e toccala.
// Dal quinto giro le tazze sono 4, dal nono 5. 3 cuori: una tazza sbagliata (o troppo tempo) ne toglie uno.
// Più rispondi in fretta, più punti (e meno pareggi).
import { casuale, limita, type Evento, type Gioco, type Mondo, type Tocco } from "./base.ts";

// ----- costanti (taratura) -----
const GIRI = 12;
const VITE = 3;
const TAZZE = [3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5]; // quante tazze nel giro
const MOSTRA = 1.1; // s in cui si vede il marshmallow
const ALZA = 0.35; // s per alzare o abbassare la tazza
const SCAMBI = (giro: number) => Math.min(16, 4 + Math.round(giro * 1.2)); // quanti scambi nel giro
const DURATA_SCAMBIO = (giro: number) => Math.max(0.2, 0.52 - 0.03 * giro); // s per scambio, sempre più veloce
const PAUSA_SCAMBIO = 0.06;
const TEMPO_SCELTA = 6; // s per toccare
const ESITO = 1.2; // s in cui si vede com'era
const PUNTI = 40; // + 10 per giro
const PUNTI_VELOCITA = 12; // per ogni secondo risparmiato (fino a 5)
const TETTO = 130; // s: fine comunque

export type StatoTazze = {
  caso: () => number;
  t: number;
  giro: number;
  fase: "mostra" | "copre" | "mischia" | "scegli" | "esito";
  fase_t: number;
  n: number;
  posto: number[]; // posto[i] = casella in cui si trova la tazza i
  pallina: number; // tazza che nasconde il marshmallow
  scambi: [number, number][]; // coppie di caselle da scambiare
  k: number; // scambio in corso
  scambio_t: number; // inizio dello scambio in corso
  scelta: number; // tazza toccata (−1 = ancora niente)
  giusto: boolean;
  vite: number;
  punti: number;
  conti: { giusti: number; sbagliati: number };
  fine: boolean;
  eventi: Evento[];
};

export function geometria(n: number, m: Mondo) {
  const largo = m.w - 32;
  const passo = largo / n;
  const w = Math.min(passo * 0.6, 84); // spazio per il manico
  const h = w * 1.05;
  const y = m.sopra + (m.h - m.sopra - m.sotto) * 0.5;
  return { w, h, y, passo, casella: (c: number) => ({ x: 16 + passo * (c + 0.5), y }) };
}

function nuovoGiro(s: StatoTazze) {
  s.n = TAZZE[Math.min(s.giro, TAZZE.length - 1)];
  s.posto = Array.from({ length: s.n }, (_, i) => i);
  s.pallina = Math.floor(s.caso() * s.n);
  s.scambi = [];
  let prec = -1;
  for (let i = 0; i < SCAMBI(s.giro); i++) {
    let a: number;
    let b: number;
    let chiave: number;
    do {
      a = Math.floor(s.caso() * s.n);
      b = Math.floor(s.caso() * s.n);
      chiave = Math.min(a, b) * 10 + Math.max(a, b);
    } while (a === b || chiave === prec);
    prec = chiave;
    s.scambi.push([a, b]);
  }
  s.k = 0;
  s.scelta = -1;
  s.fase = "mostra";
  s.fase_t = s.t;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Quanto è alzata una tazza (0..1) in questo momento
function alzata(s: StatoTazze, i: number) {
  const dt = s.t - s.fase_t;
  if (s.fase === "mostra") return i === s.pallina ? ease(limita(dt / ALZA, 0, 1)) : 0;
  if (s.fase === "copre") return i === s.pallina ? 1 - ease(limita(dt / ALZA, 0, 1)) : 0;
  if (s.fase === "esito") {
    const su = i === s.pallina || i === s.scelta;
    return su ? ease(limita(dt / ALZA, 0, 1)) : 0;
  }
  return 0;
}

export const tazze: Gioco<StatoTazze> = {
  crea(seme) {
    const s: StatoTazze = {
      caso: casuale(seme),
      t: 0,
      giro: 0,
      fase: "mostra",
      fase_t: 0,
      n: 3,
      posto: [],
      pallina: 0,
      scambi: [],
      k: 0,
      scambio_t: 0,
      scelta: -1,
      giusto: false,
      vite: VITE,
      punti: 0,
      conti: { giusti: 0, sbagliati: 0 },
      fine: false,
      eventi: [],
    };
    nuovoGiro(s);
    return s;
  },

  aggiorna(s, dt, tocchi: readonly Tocco[], m) {
    if (s.fine) return;
    s.t += dt;
    const dur = s.t - s.fase_t;
    const g = geometria(s.n, m);

    if (s.fase === "mostra" && dur >= MOSTRA) {
      s.fase = "copre";
      s.fase_t = s.t;
    } else if (s.fase === "copre" && dur >= ALZA) {
      s.fase = "mischia";
      s.fase_t = s.t;
      s.scambio_t = s.t + 0.15;
    } else if (s.fase === "mischia") {
      if (s.t >= s.scambio_t + DURATA_SCAMBIO(s.giro)) {
        // finito lo scambio: le due tazze si scambiano davvero di casella
        const [a, b] = s.scambi[s.k];
        const ta = s.posto.indexOf(a);
        const tb = s.posto.indexOf(b);
        s.posto[ta] = b;
        s.posto[tb] = a;
        s.k++;
        s.scambio_t = s.t + PAUSA_SCAMBIO;
        if (s.k >= s.scambi.length) {
          s.fase = "scegli";
          s.fase_t = s.t;
          s.eventi.push({ tipo: "scegli" });
        }
      }
    } else if (s.fase === "scegli") {
      for (const tc of tocchi) {
        if (tc.tipo !== "giu") continue;
        const i = s.posto.findIndex((c) => {
          const p = g.casella(c);
          return Math.abs(tc.x - p.x) <= g.passo / 2 && Math.abs(tc.y - p.y) <= g.h * 0.8;
        });
        if (i >= 0) {
          scegli(s, i, dur, g);
          break;
        }
      }
      if (s.fase === "scegli" && dur >= TEMPO_SCELTA) scegli(s, -2, dur, g); // troppo tempo
    } else if (s.fase === "esito" && dur >= ESITO) {
      s.giro++;
      if (s.vite <= 0 || s.giro >= GIRI) {
        s.fine = true;
        s.eventi.push({ tipo: "fine" });
      } else nuovoGiro(s);
    }
    if (s.t >= TETTO) s.fine = true;
  },

  finito: (s) => s.fine,
  hud: (s) => ({ punteggio: s.punti, vite: s.vite, viteMax: VITE, etichetta: `${Math.min(GIRI, s.giro + 1)}/${GIRI}` }),
  eventi: (s) => s.eventi,
  stats: (s) => ({ ...s.conti }),

  disegna(ctx, s, m) {
    ctx.clearRect(-20, -20, m.w + 40, m.h + 40);
    const g = geometria(s.n, m);
    // il tavolo: una striscia di feltro scuro
    ctx.fillStyle = "rgba(243,232,207,.08)";
    ctx.beginPath();
    ctx.roundRect(12, g.y - g.h * 0.9, m.w - 24, g.h * 1.9, 22);
    ctx.fill();

    const pos = (i: number) => {
      let p = g.casella(s.posto[i]);
      let fronte = 0;
      if (s.fase === "mischia" && s.k < s.scambi.length) {
        const [a, b] = s.scambi[s.k];
        const q = limita((s.t - s.scambio_t) / DURATA_SCAMBIO(s.giro), 0, 1);
        if (q > 0 && (s.posto[i] === a || s.posto[i] === b)) {
          const verso = s.posto[i] === a ? b : a;
          const dest = g.casella(verso);
          const e = ease(q);
          // una tazza passa davanti (più in basso), l'altra dietro (più in alto)
          const arco = Math.sin(q * Math.PI) * g.h * 0.45 * (s.posto[i] === a ? 1 : -1);
          fronte = s.posto[i] === a ? 1 : 0;
          p = { x: p.x + (dest.x - p.x) * e, y: p.y + (dest.y - p.y) * e + arco };
        }
      }
      return { ...p, fronte };
    };
    // prima quelle dietro, poi quelle davanti
    const ordine = s.posto.map((_, i) => ({ i, ...pos(i) })).sort((a, b) => a.fronte - b.fronte || a.y - b.y);
    for (const { i, x, y } of ordine) {
      const su = alzata(s, i);
      // il marshmallow resta sul tavolo, sotto la tazza
      if (i === s.pallina && (su > 0 || s.fase === "mostra" || s.fase === "copre" || s.fase === "esito")) marshmallow(ctx, x, y + g.h * 0.25, g.w * 0.28);
      const giusta = s.fase === "esito" && i === s.scelta ? (s.giusto ? "#3f8f5a" : "#e5481e") : null;
      tazza(ctx, x, y - su * g.h * 0.75, g.w, g.h, giusta);
    }
    if (s.fase === "scegli") {
      const resto = limita(1 - (s.t - s.fase_t) / TEMPO_SCELTA, 0, 1);
      ctx.fillStyle = "rgba(251,246,234,.2)";
      ctx.beginPath();
      ctx.roundRect(16, g.y + g.h * 1.35, m.w - 32, 8, 4);
      ctx.fill();
      ctx.fillStyle = resto < 0.3 ? "#e5481e" : "#f6c94a";
      ctx.beginPath();
      ctx.roundRect(16, g.y + g.h * 1.35, Math.max(8, (m.w - 32) * resto), 8, 4);
      ctx.fill();
    }
  },

  effetto(e, fx) {
    if (e.tipo === "giusto") {
      fx.scoppio(e.x!, e.y!, ["#f6c94a", "#fbf6ea", "#3f8f5a"], 24, { velocita: 240 });
      fx.testo(e.x!, e.y! - 70, e.testo!, "#f6c94a", 30);
      fx.suono("record");
    } else if (e.tipo === "sbagliato") {
      fx.testo(e.x!, e.y! - 70, e.testo ?? "no!", "#e5481e", 26);
      fx.trema(6);
      fx.suono("sbaglio");
    } else if (e.tipo === "scegli") fx.suono("via");
    else if (e.tipo === "fine") fx.suono("fineGioco");
  },
};

function scegli(s: StatoTazze, i: number, dur: number, g: ReturnType<typeof geometria>) {
  s.scelta = i;
  s.giusto = i === s.pallina;
  s.fase = "esito";
  s.fase_t = s.t;
  const p = g.casella(s.posto[s.pallina]);
  if (s.giusto) {
    const punti = PUNTI + 10 * s.giro + Math.round(limita(5 - dur, 0, 5) * PUNTI_VELOCITA);
    s.punti += punti;
    s.conti.giusti++;
    s.eventi.push({ tipo: "giusto", x: p.x, y: p.y, testo: `+${punti}` });
  } else {
    s.vite--;
    s.conti.sbagliati++;
    s.eventi.push({ tipo: "sbagliato", x: p.x, y: p.y, testo: i === -2 ? "troppo tardi!" : "no!" });
  }
}

function marshmallow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.fillStyle = "#fbf6ea";
  ctx.strokeStyle = "rgba(30,56,38,.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - r, y - r * 0.8, r * 2, r * 1.6, r * 0.6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(246,170,190,.7)";
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y - r * 0.1, r * 0.18, 0, Math.PI * 2);
  ctx.arc(x + r * 0.35, y - r * 0.1, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
}

// tazza capovolta: bocca in basso, con la fascia a righe e il manico
function tazza(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, bordo: string | null) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 3;
  ctx.strokeStyle = bordo ?? "rgba(30,56,38,.7)";
  // manico (a destra)
  ctx.beginPath();
  ctx.arc(w * 0.5, -h * 0.05, h * 0.2, -Math.PI / 2, Math.PI / 2);
  ctx.lineWidth = Math.max(4, w * 0.07);
  ctx.strokeStyle = "#a82d10";
  ctx.stroke();
  ctx.lineWidth = bordo ? 5 : 3;
  ctx.strokeStyle = bordo ?? "rgba(30,56,38,.7)";
  ctx.fillStyle = "#e5481e";
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, h * 0.5);
  ctx.lineTo(-w * 0.42, -h * 0.35);
  ctx.quadraticCurveTo(-w * 0.4, -h * 0.55, -w * 0.15, -h * 0.55);
  ctx.lineTo(w * 0.15, -h * 0.55);
  ctx.quadraticCurveTo(w * 0.4, -h * 0.55, w * 0.42, -h * 0.35);
  ctx.lineTo(w * 0.5, h * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // fascia chiara con puntini
  ctx.fillStyle = "rgba(251,246,234,.9)";
  ctx.beginPath();
  ctx.moveTo(-w * 0.45, h * 0.12);
  ctx.lineTo(w * 0.46, h * 0.12);
  ctx.lineTo(w * 0.48, h * 0.34);
  ctx.lineTo(-w * 0.47, h * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#a82d10";
  for (let k = -3; k <= 3; k++) {
    ctx.beginPath();
    ctx.arc(k * w * 0.13, h * 0.23, w * 0.03, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
