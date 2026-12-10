// Gioco 2 · LA TOMBOLA (PIANO-GIOCHI.md sezione 11)
// Escono i numeri uno alla volta, sempre più in fretta: tocca sulla cartella quelli che hai, prima che sia troppo tardi.
// Un numero uscito resta "buono" per qualche secondo; se lo lasci scappare perdi un cuore. Cartella finita senza
// errori = TOMBOLA! 60 secondi, 3 cuori. Dopo la prima cartella ce ne sono due.
import { casuale, limita, stile, type Evento, type Gioco, type Mondo } from "./base.ts";

// ----- costanti (taratura) -----
const DURATA = 60; // s
const VITE = 3;
const PRIMA_ESTRAZIONE = 1.2; // s
const INTERVALLO = [2.4, 1.15]; // s tra un numero e l'altro: dal primo all'ultimo (scende piano)
const PASSO_INTERVALLO = 0.04; // s in meno a ogni estrazione
const FINESTRA_MIN = 3.4; // s in cui un numero uscito si può ancora coprire
const FINESTRA_VOLTE = 2.6; // ... oppure tante volte l'intervallo, se è di più
const SULLA_CARTELLA = 0.72; // probabilità che il numero estratto sia su una cartella
const COLONNE = 5;
const RIGHE = 3;
const PUNTI = 10;
const PUNTI_VELOCITA = 10; // al massimo, per chi copre subito
const PUNTI_TOMBOLA = 100;
const ERRORE = 5; // punti tolti per un tocco su un numero non uscito

export type Cella = { n: number; coperta: boolean; persa: boolean; t: number }; // t = istante in cui si è risolta
export type Cartella = { celle: Cella[]; nata: number; pulita: boolean };
export type Estratto = { n: number; t: number; finestra: number };
export type StatoTombola = {
  caso: () => number;
  t: number;
  cartelle: Cartella[];
  estratti: Estratto[];
  prossima: number; // istante della prossima estrazione
  vite: number;
  combo: number;
  punti: number;
  conti: { coperti: number; tombole: number; errori: number; persi: number };
  fine: boolean;
  eventi: Evento[];
};

export const intervallo = (s: StatoTombola) => Math.max(INTERVALLO[1], INTERVALLO[0] - PASSO_INTERVALLO * s.estratti.length);
const finestra = (s: StatoTombola) => Math.max(FINESTRA_MIN, intervallo(s) * FINESTRA_VOLTE);
export const buono = (s: StatoTombola, e: Estratto) => s.t - e.t <= e.finestra;

// Le misure sullo schermo (anche per il bot)
export function geometria(s: StatoTombola, m: Mondo) {
  const larghezza = m.w - 32;
  const cw = larghezza / COLONNE;
  const zona = 108; // in alto: il numero estratto e gli ultimi
  const alto = m.h - m.sopra - m.sotto - zona - 20;
  const n = s.cartelle.length;
  const ch = Math.min(n === 1 ? 84 : 64, (alto - (n - 1) * 14) / (n * RIGHE));
  const x0 = 16;
  const yCartelle = m.sopra + zona + 8;
  const blocco = ch * RIGHE;
  return {
    cw,
    ch,
    zona,
    // centro di una cella (cartella k, cella i)
    centro: (k: number, i: number) => ({
      x: x0 + (i % COLONNE) * cw + cw / 2,
      y: yCartelle + k * (blocco + 14) + Math.floor(i / COLONNE) * ch + ch / 2,
    }),
    cartella: (k: number) => ({ x: x0, y: yCartelle + k * (blocco + 14), w: larghezza, h: blocco }),
  };
}

function nuovaCartella(s: StatoTombola): Cartella {
  const usciti = new Set(s.estratti.map((e) => e.n));
  const presenti = new Set(s.cartelle.flatMap((c) => c.celle.map((x) => x.n)));
  const libere: number[] = [];
  for (let n = 1; n <= 90; n++) if (!usciti.has(n) && !presenti.has(n)) libere.push(n);
  for (let i = libere.length - 1; i > 0; i--) {
    const j = Math.floor(s.caso() * (i + 1));
    [libere[i], libere[j]] = [libere[j], libere[i]];
  }
  const numeri = libere.slice(0, COLONNE * RIGHE).sort((a, b) => a - b);
  return { celle: numeri.map((n) => ({ n, coperta: false, persa: false, t: -10 })), nata: s.t, pulita: true };
}

function estrai(s: StatoTombola) {
  const usciti = new Set(s.estratti.map((e) => e.n));
  const suCartella = s.cartelle.flatMap((c) => c.celle.filter((x) => !x.coperta && !x.persa && !usciti.has(x.n)).map((x) => x.n));
  const altri: number[] = [];
  for (let n = 1; n <= 90; n++) if (!usciti.has(n) && !suCartella.includes(n) && !s.cartelle.some((c) => c.celle.some((x) => x.n === n))) altri.push(n);
  const daCartella = suCartella.length > 0 && (altri.length === 0 || s.caso() < SULLA_CARTELLA);
  const scelti = daCartella ? suCartella : altri;
  if (!scelti.length) return;
  const n = scelti[Math.floor(s.caso() * scelti.length)];
  s.estratti.push({ n, t: s.t, finestra: finestra(s) });
  s.eventi.push({ tipo: "estrae" });
  s.prossima = s.t + intervallo(s);
}

// Una cartella con tutte le celle risolte (coperte o perse): se era pulita è tombola, e ne arriva una nuova
function controllaCartelle(s: StatoTombola, m: Mondo) {
  for (let k = 0; k < s.cartelle.length; k++) {
    const c = s.cartelle[k];
    if (!c.celle.every((x) => x.coperta || x.persa)) continue;
    if (c.pulita) {
      s.punti += PUNTI_TOMBOLA;
      s.conti.tombole++;
      s.eventi.push({ tipo: "tombola", x: m.w / 2, y: m.h / 2, testo: `TOMBOLA! +${PUNTI_TOMBOLA}`, livello: k });
    }
    s.cartelle[k] = nuovaCartella(s);
    // dopo la prima cartella, ce ne sono due
    if (s.cartelle.length < 2) s.cartelle.push(nuovaCartella(s));
  }
}

export const tombola: Gioco<StatoTombola> = {
  crea(seme) {
    const s: StatoTombola = {
      caso: casuale(seme),
      t: 0,
      cartelle: [],
      estratti: [],
      prossima: PRIMA_ESTRAZIONE,
      vite: VITE,
      combo: 0,
      punti: 0,
      conti: { coperti: 0, tombole: 0, errori: 0, persi: 0 },
      fine: false,
      eventi: [],
    };
    s.cartelle.push(nuovaCartella(s));
    return s;
  },

  aggiorna(s, dt, tocchi, m) {
    if (s.fine) return;
    s.t += dt;
    const g = geometria(s, m);

    for (const tc of tocchi) {
      if (tc.tipo !== "giu") continue;
      for (let k = 0; k < s.cartelle.length; k++) {
        const i = s.cartelle[k].celle.findIndex((_, j) => {
          const c = g.centro(k, j);
          return Math.abs(tc.x - c.x) <= g.cw / 2 && Math.abs(tc.y - c.y) <= g.ch / 2 + 2;
        });
        if (i < 0) continue;
        const cella = s.cartelle[k].celle[i];
        if (cella.coperta || cella.persa) break;
        const e = s.estratti.find((x) => x.n === cella.n);
        const c = g.centro(k, i);
        if (e && buono(s, e)) {
          cella.coperta = true;
          cella.t = s.t;
          s.combo++;
          const molt = Math.min(3, 1 + Math.floor(s.combo / 5));
          const veloce = Math.round(PUNTI_VELOCITA * limita(1 - (s.t - e.t) / (e.finestra * 0.6), 0, 1));
          const p = (PUNTI + veloce) * molt;
          s.punti += p;
          s.conti.coperti++;
          s.eventi.push({ tipo: "copre", x: c.x, y: c.y, testo: molt > 1 ? `+${p} ×${molt}` : `+${p}`, livello: s.combo });
        } else {
          // numero non uscito
          s.combo = 0;
          s.punti = Math.max(0, s.punti - ERRORE);
          s.conti.errori++;
          s.eventi.push({ tipo: "sbaglio", x: c.x, y: c.y, testo: `−${ERRORE}` });
        }
        break;
      }
    }

    // i numeri usciti e lasciati scappare
    for (const e of s.estratti) {
      if (s.t - e.t <= e.finestra) continue;
      for (let k = 0; k < s.cartelle.length; k++) {
        const c = s.cartelle[k];
        const cella = c.celle.find((x) => x.n === e.n && !x.coperta && !x.persa);
        if (!cella) continue;
        cella.persa = true;
        cella.t = s.t;
        c.pulita = false;
        s.combo = 0;
        s.vite--;
        s.conti.persi++;
        const i = c.celle.indexOf(cella);
        const p = g.centro(k, i);
        s.eventi.push({ tipo: "persa", x: p.x, y: p.y });
      }
    }
    controllaCartelle(s, m);

    if (s.t >= s.prossima) estrai(s);
    // gli estratti vecchi non servono più
    if (s.estratti.length > 12) s.estratti = s.estratti.slice(-12);

    if (s.vite <= 0 || s.t >= DURATA) {
      s.fine = true;
      s.eventi.push({ tipo: "fine" });
    }
  },

  finito: (s) => s.fine,
  hud: (s) => ({ punteggio: s.punti, tempo: Math.max(0, DURATA - s.t), vite: s.vite, viteMax: VITE, molt: s.combo >= 5 ? Math.min(3, 1 + Math.floor(s.combo / 5)) : undefined }),
  eventi: (s) => s.eventi,
  stats: (s) => ({ ...s.conti }),

  disegna(ctx, s, m, riduci) {
    ctx.clearRect(-20, -20, m.w + 40, m.h + 40);
    const g = geometria(s, m);
    const attivi = s.estratti.filter((e) => buono(s, e));
    const ultimo = s.estratti.at(-1);

    // il numero appena uscito: una pallina di legno che entra ingrandendosi piano; attorno, l'attesa del prossimo
    const cx = 70;
    const cy = m.sopra + 52;
    if (ultimo) {
      const k = limita((s.t - ultimo.t) / 0.3, 0, 1);
      const sc = 0.65 + 0.35 * (1 - Math.pow(1 - k, 3));
      pallinaNumero(ctx, ultimo.n, cx, cy, 44 * sc, buono(s, ultimo) ? 1 : 0.55);
    } else pallinaNumero(ctx, 0, cx, cy, 44, 0.35);
    const attesa = limita(1 - (s.prossima - s.t) / intervallo(s), 0, 1);
    ctx.beginPath();
    ctx.arc(cx, cy, 52, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * attesa);
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(246,201,74,.8)";
    ctx.stroke();
    // gli altri numeri ancora buoni, dal più recente: la barretta sotto dice quanto tempo resta
    const altri = attivi.filter((e) => e !== ultimo).reverse().slice(0, 5);
    altri.forEach((e, i) => {
      const x = 149 + i * 46;
      pallinaNumero(ctx, e.n, x, cy, 19, 1);
      const resto = limita(1 - (s.t - e.t) / e.finestra, 0, 1);
      ctx.fillStyle = "rgba(251,246,234,.25)";
      ctx.fillRect(x - 17, cy + 26, 34, 4);
      ctx.fillStyle = resto < 0.3 ? "#e5481e" : "#f6c94a";
      ctx.fillRect(x - 17, cy + 26, 34 * resto, 4);
    });

    // le cartelle
    s.cartelle.forEach((c, k) => {
      const r = g.cartella(k);
      const nasce = limita((s.t - c.nata) / 0.3, 0, 1);
      ctx.save();
      ctx.globalAlpha = riduci ? 1 : 0.4 + 0.6 * nasce;
      ctx.fillStyle = "#f3e8cf";
      ctx.beginPath();
      ctx.roundRect(r.x - 6, r.y - 5, r.w + 12, r.h + 10, 14);
      ctx.fill();
      ctx.strokeStyle = "rgba(30,56,38,.35)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.roundRect(r.x - 1, r.y, r.w + 2, r.h, 10);
      ctx.stroke();
      ctx.setLineDash([]);
      c.celle.forEach((cella, i) => {
        const p = g.centro(k, i);
        const w = g.cw - 6;
        const h = g.ch - 6;
        ctx.fillStyle = "#fbf6ea";
        ctx.beginPath();
        ctx.roundRect(p.x - w / 2, p.y - h / 2, w, h, 8);
        ctx.fill();
        ctx.fillStyle = "#1e3826";
        ctx.font = `700 ${Math.round(Math.min(g.ch * 0.5, 34))}px ${stile.fontTitoli}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(cella.n), p.x, p.y + 1);
        // coperta: un bottone vermiglio che arriva piano; persa: croce scura
        const k2 = limita((s.t - cella.t) / 0.18, 0, 1);
        if (cella.coperta) {
          ctx.globalAlpha = (riduci ? 1 : k2) * (0.4 + 0.6 * nasce);
          bottone(ctx, p.x, p.y, Math.min(w, h) * 0.42 * (0.8 + 0.2 * k2));
          ctx.globalAlpha = 0.4 + 0.6 * nasce;
        } else if (cella.persa) {
          ctx.strokeStyle = "rgba(168,45,16,.85)";
          ctx.lineWidth = 3;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(p.x - w * 0.3, p.y - h * 0.3);
          ctx.lineTo(p.x + w * 0.3, p.y + h * 0.3);
          ctx.moveTo(p.x + w * 0.3, p.y - h * 0.3);
          ctx.lineTo(p.x - w * 0.3, p.y + h * 0.3);
          ctx.stroke();
        }
      });
      ctx.restore();
    });
  },

  effetto(e, fx) {
    if (e.tipo === "estrae") fx.suono("pallina");
    else if (e.tipo === "copre") {
      fx.scoppio(e.x!, e.y!, ["#f6c94a", "#fbf6ea"], 8, { velocita: 140, gravita: 360, dimensione: 2.5 });
      fx.testo(e.x!, e.y! - 24, e.testo!, "#f6c94a", 20);
      fx.suono("colpo", Math.min(e.livello ?? 0, 10));
    } else if (e.tipo === "sbaglio") {
      fx.testo(e.x!, e.y! - 20, e.testo!, "#e5481e", 20);
      fx.suono("sbaglio");
    } else if (e.tipo === "persa") {
      fx.trema(5);
      fx.suono("sbaglio");
    } else if (e.tipo === "tombola") {
      fx.scoppio(e.x!, e.y!, ["#f6c94a", "#fbf6ea", "#e5481e", "#3f8f5a"], 44, { velocita: 330 });
      fx.testo(e.x!, e.y! - 40, e.testo!, "#f6c94a", 34);
      fx.suono("record");
    } else if (e.tipo === "fine") fx.suono("fineGioco");
  },
};

// pallina della tombola: legno chiaro con il numero
function pallinaNumero(ctx: CanvasRenderingContext2D, n: number, x: number, y: number, r: number, alfa: number) {
  ctx.save();
  ctx.globalAlpha = alfa;
  const gr = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  gr.addColorStop(0, "#fbf6ea");
  gr.addColorStop(1, "#d9c08a");
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(30,56,38,.55)";
  ctx.stroke();
  if (n) {
    ctx.fillStyle = "#a82d10";
    ctx.font = `700 ${Math.round(r * (n > 9 ? 0.95 : 1.1))}px ${stile.fontTitoli}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(n), x, y + r * 0.05);
  }
  ctx.restore();
}

// bottone vermiglio con quattro buchi, per coprire il numero
function bottone(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "#e5481e";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#a82d10";
  ctx.stroke();
  ctx.fillStyle = "#a82d10";
  for (const [dx, dy] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) {
    ctx.beginPath();
    ctx.arc(x + dx * r, y + dy * r, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }
}
