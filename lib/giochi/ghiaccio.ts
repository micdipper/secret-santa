// Gioco 9 · ROMPI IL GHIACCIO (PIANO-GIOCHI.md sezione 11)
// Il guanto di lana (che muovi trascinando il dito) fa rimbalzare la palla di neve contro i cubetti di ghiaccio.
// Dove la palla colpisce il guanto decide dove va: al centro dritta, ai bordi di traverso. I cubetti doppi (più scuri)
// si rompono al secondo colpo. Se la palla cade sotto il guanto perdi un cuore (3). Finiti i cubetti, parte un livello
// più veloce con il guanto più stretto. La logica lavora in unità del campo (larghezza 600, altezza 900).
import { casuale, limita, stile, type Evento, type Gioco, type Mondo, type Tocco } from "./base.ts";

// ----- costanti (taratura) -----
export const W = 600;
export const H = 900;
const COLONNE = 6;
const MATTONE_W = 88;
const MATTONE_H = 36;
const SPAZIO = 8;
const Y_MATTONI = 90;
const RAGGIO = 13;
const Y_GUANTO = 840;
const GUANTO_H = 22;
const VITE = 3;
const VELOCITA = (livello: number) => 640 + 50 * livello; // u/s
const VELOCITA_MAX = 1150;
const PIU_VELOCE = 1.015; // a ogni colpo sul guanto
const GUANTO_W = (livello: number) => Math.max(84, 132 - 8 * livello);
const FOLLOW = 22; // quanto in fretta il guanto segue il dito (morbido)
const ANGOLO_MAX = 62 * (Math.PI / 180);
const ATTESA = 0.6; // s con la palla ferma sul guanto prima di partire
const PUNTI_MATTONE = 10;
const PUNTI_DOPPIO = 25;
const PUNTI_LIVELLO = 100;
const TETTO = 180; // s: si vede sempre sul cartellino del tempo
const DISCESA = (livello: number) => Math.max(5.5, 10 - livello); // s: ogni tanto il muro scende di una fila
const Y_PERICOLO = Y_GUANTO - 90; // se un cubetto arriva qui, il muro ha vinto
const PUNTI_STELLA = 40;
const PROB_STELLA = 0.14; // un cubetto rotto può lasciar cadere una stella da prendere col guanto
const VEL_STELLA = 230;
const SOTTOPASSI = 4;
const BARRA = 74; // px sotto il campo per la guida a scorrimento

export type Mattone = { x: number; y: number; vita: number; max: number; dy: number }; // dy = scarto visivo mentre il muro scende
export type Stella = { x: number; y: number };
export type StatoGhiaccio = {
  caso: () => number;
  t: number;
  guanto: number; // centro
  bersaglio: number;
  dito: number | null;
  palla: { x: number; y: number; vx: number; vy: number; ferma: number }; // ferma = istante in cui parte
  mattoni: Mattone[];
  stelle: Stella[];
  discesa: number; // istante della prossima discesa del muro
  livello: number;
  vite: number;
  velocita: number;
  punti: number;
  conti: { rotti: number; colpi: number; livelli: number; stelle: number };
  fine: boolean;
  eventi: Evento[];
};

export function geometria(m: Mondo) {
  const scala = Math.min((m.w - 24) / W, (m.h - m.sopra - m.sotto - 12 - BARRA) / H);
  const x0 = (m.w - W * scala) / 2;
  const y0 = m.sopra + 6;
  return { scala, x0, y0, guida: y0 + H * scala + BARRA / 2, px: (x: number) => x0 + x * scala, py: (y: number) => y0 + y * scala };
}

function nuovoLivello(s: StatoGhiaccio) {
  const righe = Math.min(7, 5 + Math.floor(s.livello / 2));
  const doppi = Math.min(0.7, 0.1 + 0.15 * s.livello);
  const x0 = (W - (COLONNE * MATTONE_W + (COLONNE - 1) * SPAZIO)) / 2;
  s.mattoni = [];
  for (let r = 0; r < righe; r++) {
    for (let c = 0; c < COLONNE; c++) {
      if (s.caso() > 0.88) continue; // qualche buco
      const max = s.caso() < doppi ? 2 : 1;
      s.mattoni.push({ x: x0 + c * (MATTONE_W + SPAZIO), y: Y_MATTONI + r * (MATTONE_H + SPAZIO), vita: max, max, dy: 0 });
    }
  }
  if (!s.mattoni.length) s.mattoni.push({ x: x0, y: Y_MATTONI, vita: 1, max: 1, dy: 0 });
  s.velocita = VELOCITA(s.livello);
  s.stelle = [];
  s.discesa = s.t + DISCESA(s.livello) + 4;
  rimettiPalla(s);
}

function rimettiPalla(s: StatoGhiaccio) {
  s.palla = { x: s.guanto, y: Y_GUANTO - RAGGIO - 1, vx: 0, vy: 0, ferma: s.t + ATTESA };
}

export const ghiaccio: Gioco<StatoGhiaccio> = {
  crea(seme) {
    const s: StatoGhiaccio = {
      caso: casuale(seme),
      t: 0,
      guanto: W / 2,
      bersaglio: W / 2,
      dito: null,
      palla: { x: W / 2, y: 0, vx: 0, vy: 0, ferma: 0 },
      mattoni: [],
      stelle: [],
      discesa: 0,
      livello: 0,
      vite: VITE,
      velocita: VELOCITA(0),
      punti: 0,
      conti: { rotti: 0, colpi: 0, livelli: 0, stelle: 0 },
      fine: false,
      eventi: [],
    };
    nuovoLivello(s);
    return s;
  },

  aggiorna(s, dt, tocchi: readonly Tocco[], m) {
    if (s.fine) return;
    s.t += dt;
    const g = geometria(m);
    for (const tc of tocchi) {
      if (tc.tipo === "giu") s.dito = tc.id;
      if ((tc.tipo === "giu" || tc.tipo === "muovi") && s.dito === tc.id) s.bersaglio = (tc.x - g.x0) / g.scala;
      if (tc.tipo === "su" && s.dito === tc.id) s.dito = null;
    }
    const gw = GUANTO_W(s.livello);
    s.bersaglio = limita(s.bersaglio, gw / 2, W - gw / 2);
    // il guanto segue il dito senza scatti
    s.guanto += (s.bersaglio - s.guanto) * (1 - Math.exp(-FOLLOW * dt));
    s.guanto = limita(s.guanto, gw / 2, W - gw / 2);

    // il muro scende a scatti (con un movimento morbido): se arriva al guanto, la partita finisce
    for (const b of s.mattoni) b.dy *= Math.exp(-9 * dt);
    if (s.t >= s.discesa) {
      const passo = MATTONE_H + SPAZIO;
      const x0 = (W - (COLONNE * MATTONE_W + (COLONNE - 1) * SPAZIO)) / 2;
      const doppi = Math.min(0.7, 0.1 + 0.15 * s.livello);
      for (const b of s.mattoni) {
        b.y += passo;
        b.dy -= passo;
      }
      for (let c = 0; c < COLONNE; c++) {
        if (s.caso() > 0.88) continue;
        const max = s.caso() < doppi ? 2 : 1;
        s.mattoni.push({ x: x0 + c * (MATTONE_W + SPAZIO), y: Y_MATTONI, vita: max, max, dy: -passo });
      }
      s.discesa = s.t + DISCESA(s.livello);
      s.eventi.push({ tipo: "scende" });
      if (s.mattoni.some((b) => b.vita > 0 && b.y + MATTONE_H >= Y_PERICOLO)) {
        s.fine = true;
        s.eventi.push({ tipo: "muro", x: m.w / 2, y: m.h / 2 });
        s.eventi.push({ tipo: "fine" });
        return;
      }
    }
    // le stelle che cadono: si prendono col guanto
    for (let i = s.stelle.length - 1; i >= 0; i--) {
      const st = s.stelle[i];
      st.y += VEL_STELLA * dt;
      if (st.y >= Y_GUANTO - 10 && st.y <= Y_GUANTO + GUANTO_H + 10 && Math.abs(st.x - s.guanto) <= gw / 2 + 12) {
        s.punti += PUNTI_STELLA;
        s.conti.stelle++;
        s.eventi.push({ tipo: "stella", x: g.px(st.x), y: g.py(Y_GUANTO), testo: `+${PUNTI_STELLA}` });
        s.stelle.splice(i, 1);
      } else if (st.y > H + 20) s.stelle.splice(i, 1);
    }

    const p = s.palla;
    if (s.t < p.ferma) {
      p.x = s.guanto;
      return;
    }
    if (p.vx === 0 && p.vy === 0) {
      // parte in su, appena di lato
      const a = (s.caso() - 0.5) * 0.7;
      p.vx = Math.sin(a) * s.velocita;
      p.vy = -Math.cos(a) * s.velocita;
    }
    const h = dt / SOTTOPASSI;
    for (let k = 0; k < SOTTOPASSI && !s.fine; k++) {
      p.x += p.vx * h;
      p.y += p.vy * h;
      if (p.x < RAGGIO) {
        p.x = RAGGIO;
        p.vx = Math.abs(p.vx);
      } else if (p.x > W - RAGGIO) {
        p.x = W - RAGGIO;
        p.vx = -Math.abs(p.vx);
      }
      if (p.y < RAGGIO) {
        p.y = RAGGIO;
        p.vy = Math.abs(p.vy);
      }
      // il guanto: l'angolo dipende da dove si colpisce
      if (p.vy > 0 && p.y + RAGGIO >= Y_GUANTO && p.y - RAGGIO <= Y_GUANTO + GUANTO_H && Math.abs(p.x - s.guanto) <= gw / 2 + RAGGIO) {
        const q = limita((p.x - s.guanto) / (gw / 2), -1, 1);
        const a = q * ANGOLO_MAX;
        s.velocita = Math.min(VELOCITA_MAX, s.velocita * PIU_VELOCE);
        p.vx = Math.sin(a) * s.velocita;
        p.vy = -Math.cos(a) * s.velocita;
        p.y = Y_GUANTO - RAGGIO;
        s.conti.colpi++;
        s.punti += 1; // un punto per colpo sul guanto: meno pareggi
        s.eventi.push({ tipo: "guanto", x: g.px(p.x), y: g.py(Y_GUANTO) });
      }
      // i cubetti di ghiaccio
      for (const b of s.mattoni) {
        if (b.vita <= 0) continue;
        const cx = limita(p.x, b.x, b.x + MATTONE_W);
        const cy = limita(p.y, b.y, b.y + MATTONE_H);
        const dx = p.x - cx;
        const dy = p.y - cy;
        if (dx * dx + dy * dy > RAGGIO * RAGGIO) continue;
        // da che lato si è entrati: la parte che sporge di meno
        const sx = Math.min(p.x + RAGGIO - b.x, b.x + MATTONE_W - (p.x - RAGGIO));
        const sy = Math.min(p.y + RAGGIO - b.y, b.y + MATTONE_H - (p.y - RAGGIO));
        if (sx < sy) {
          p.vx = (p.x < b.x + MATTONE_W / 2 ? -1 : 1) * Math.abs(p.vx);
          p.x += p.vx > 0 ? sx : -sx;
        } else {
          p.vy = (p.y < b.y + MATTONE_H / 2 ? -1 : 1) * Math.abs(p.vy);
          p.y += p.vy > 0 ? sy : -sy;
        }
        b.vita--;
        const rotto = b.vita <= 0;
        const pt = rotto ? (b.max === 2 ? PUNTI_DOPPIO : PUNTI_MATTONE) : 0;
        s.punti += pt;
        if (rotto) {
          s.conti.rotti++;
          if (s.caso() < PROB_STELLA) s.stelle.push({ x: b.x + MATTONE_W / 2, y: b.y + MATTONE_H });
        }
        s.eventi.push({ tipo: rotto ? "rotto" : "crepa", x: g.px(b.x + MATTONE_W / 2), y: g.py(b.y + MATTONE_H / 2), testo: pt ? `+${pt}` : undefined, livello: Math.min(s.conti.rotti, 10) });
        break;
      }
      if (p.y > H + RAGGIO) {
        s.vite--;
        s.eventi.push({ tipo: "cade", x: g.px(p.x), y: g.py(H - 10) });
        if (s.vite <= 0) {
          s.fine = true;
          s.eventi.push({ tipo: "fine" });
        } else rimettiPalla(s);
        break;
      }
    }
    if (!s.fine && s.mattoni.every((b) => b.vita <= 0)) {
      s.livello++;
      s.conti.livelli++;
      s.punti += PUNTI_LIVELLO;
      s.eventi.push({ tipo: "livello", x: m.w / 2, y: m.h / 2, testo: `+${PUNTI_LIVELLO}` });
      nuovoLivello(s);
    }
    if (s.t >= TETTO && !s.fine) {
      s.fine = true;
      s.eventi.push({ tipo: "fine" });
    }
  },

  finito: (s) => s.fine,
  hud: (s) => ({ punteggio: s.punti, tempo: Math.max(0, TETTO - s.t), vite: s.vite, viteMax: VITE }),
  eventi: (s) => s.eventi,
  stats: (s) => ({ ...s.conti }),

  disegna(ctx, s, m, riduci) {
    ctx.clearRect(-20, -20, m.w + 40, m.h + 40);
    const g = geometria(m);
    ctx.save();
    ctx.translate(g.x0, g.y0);
    ctx.scale(g.scala, g.scala);
    // il campo
    ctx.fillStyle = "rgba(243,232,207,.08)";
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, 24);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(251,246,234,.35)";
    ctx.stroke();
    // i cubetti
    for (const b of s.mattoni) {
      if (b.vita <= 0) continue;
      const doppio = b.max === 2;
      ctx.save();
      ctx.translate(0, b.dy);
      const gr = ctx.createLinearGradient(b.x, b.y, b.x, b.y + MATTONE_H);
      gr.addColorStop(0, doppio ? "#8fb8d8" : "#cfeaf7");
      gr.addColorStop(1, doppio ? "#4f86b0" : "#8fc4e0");
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, MATTONE_W, MATTONE_H, 8);
      ctx.fill();
      ctx.lineWidth = doppio ? 4 : 2.5;
      ctx.strokeStyle = doppio ? "rgba(30,56,80,.8)" : "rgba(30,56,80,.5)";
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.55)";
      ctx.fillRect(b.x + 8, b.y + 6, MATTONE_W * 0.35, 5);
      if (doppio && b.vita === 1) {
        ctx.strokeStyle = "rgba(30,56,80,.85)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(b.x + 20, b.y + 4);
        ctx.lineTo(b.x + 34, b.y + 16);
        ctx.lineTo(b.x + 26, b.y + 24);
        ctx.lineTo(b.x + 44, b.y + MATTONE_H - 3);
        ctx.stroke();
      }
      ctx.restore();
    }
    // la linea del pericolo: se il muro la tocca, è finita (diventa rossa quando è vicino)
    const vicino = s.mattoni.some((b) => b.vita > 0 && b.y + MATTONE_H >= Y_PERICOLO - 2 * (MATTONE_H + SPAZIO));
    ctx.setLineDash([16, 12]);
    ctx.lineWidth = 4;
    ctx.strokeStyle = vicino ? "rgba(229,72,30,.85)" : "rgba(246,201,74,.4)";
    ctx.beginPath();
    ctx.moveTo(10, Y_PERICOLO);
    ctx.lineTo(W - 10, Y_PERICOLO);
    ctx.stroke();
    ctx.setLineDash([]);
    // le stelle che cadono
    for (const st of s.stelle) {
      ctx.fillStyle = "#f6c94a";
      ctx.strokeStyle = "rgba(30,56,38,.7)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2 + s.t * 2;
        const r = i % 2 ? 9 : 20;
        ctx[i ? "lineTo" : "moveTo"](st.x + Math.cos(a) * r, st.y + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // il guanto di lana: a righe, con il pollice
    const gw = GUANTO_W(s.livello);
    ctx.fillStyle = "#e5481e";
    ctx.beginPath();
    ctx.roundRect(s.guanto - gw / 2, Y_GUANTO, gw, GUANTO_H, 11);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#fbf6ea";
    for (let x = s.guanto - gw / 2 + 8; x < s.guanto + gw / 2; x += 22) ctx.fillRect(x, Y_GUANTO, 8, GUANTO_H);
    ctx.restore();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(30,56,38,.7)";
    ctx.beginPath();
    ctx.roundRect(s.guanto - gw / 2, Y_GUANTO, gw, GUANTO_H, 11);
    ctx.stroke();
    // la palla di neve
    const p = s.palla;
    const gr = ctx.createRadialGradient(p.x - 4, p.y - 4, 2, p.x, p.y, RAGGIO);
    gr.addColorStop(0, "#ffffff");
    gr.addColorStop(1, "#c9dbe8");
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(p.x, p.y, RAGGIO, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(30,56,80,.5)";
    ctx.stroke();
    // la palla ferma: una freccia che dice che sta per partire
    if (s.t < p.ferma && !riduci) {
      ctx.fillStyle = "rgba(251,246,234,.8)";
      ctx.font = `700 26px ${stile.fontTitoli}`;
      ctx.textAlign = "center";
      ctx.fillText("pronti…", W / 2, H * 0.62);
    }
    ctx.restore();

    // la guida a scorrimento sotto il campo
    const barra = g.guida;
    ctx.lineCap = "round";
    ctx.lineWidth = 44;
    ctx.strokeStyle = "rgba(251,246,234,.16)";
    ctx.beginPath();
    ctx.moveTo(g.x0 + 30, barra);
    ctx.lineTo(g.x0 + W * g.scala - 30, barra);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.setLineDash([4, 10]);
    ctx.strokeStyle = "rgba(251,246,234,.5)";
    ctx.beginPath();
    ctx.moveTo(g.x0 + 38, barra);
    ctx.lineTo(g.x0 + W * g.scala - 38, barra);
    ctx.stroke();
    ctx.setLineDash([]);
    const kx = g.px(s.bersaglio);
    const premuto = s.dito !== null ? 3 : 0;
    ctx.fillStyle = "#cdbb94";
    ctx.beginPath();
    ctx.arc(kx, barra + 4, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fbf6ea";
    ctx.beginPath();
    ctx.arc(kx, barra + premuto, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(30,56,38,.7)";
    ctx.font = `700 20px ${stile.fontTitoli}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText("‹ ›", kx, barra + premuto);
  },

  effetto(e, fx) {
    if (e.tipo === "guanto") fx.suono("tic");
    else if (e.tipo === "rotto") {
      fx.scoppio(e.x!, e.y!, ["#cfeaf7", "#fbf6ea", "#8fc4e0"], 12, { velocita: 200, gravita: 500, dimensione: 3 });
      if (e.testo) fx.testo(e.x!, e.y! - 10, e.testo, "#cfeaf7", 18);
      fx.suono("vetroRotto");
    } else if (e.tipo === "crepa") fx.suono("scricchiolio");
    else if (e.tipo === "scende") fx.suono("scricchiolio");
    else if (e.tipo === "stella") {
      fx.scoppio(e.x!, e.y!, ["#f6c94a", "#fbf6ea"], 10, { velocita: 160 });
      fx.testo(e.x!, e.y! - 16, e.testo!, "#f6c94a", 20);
      fx.suono("regalo", 2);
    } else if (e.tipo === "muro") {
      fx.trema(10);
      fx.testo(e.x!, e.y!, "il muro è arrivato!", "#e5481e", 28);
      fx.suono("urto");
    }
    else if (e.tipo === "cade") {
      fx.trema(8);
      fx.suono("sbaglio");
    } else if (e.tipo === "livello") {
      fx.scoppio(e.x!, e.y!, ["#f6c94a", "#fbf6ea", "#cfeaf7"], 36, { velocita: 300 });
      fx.testo(e.x!, e.y! - 20, e.testo!, "#f6c94a", 30);
      fx.suono("record");
    } else if (e.tipo === "fine") fx.suono("fineGioco");
  },
};
