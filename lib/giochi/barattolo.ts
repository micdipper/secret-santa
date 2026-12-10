// Gioco 1 · IL BARATTOLO DELLE PALLINE (PIANO-GIOCHI.md sezione 11)
// Palline di Natale di 8 misure in un barattolo: trascina per scegliere dove, lascia per farla cadere.
// Due palline uguali che si toccano si fondono in una più grande (più fusioni di fila = moltiplicatore).
// Finisce a tempo, o se le palline restano sopra la linea per 2 secondi. Fisica scritta da noi, a passo fisso.
// La logica lavora in "unità del barattolo" (larghezza 1000): non dipende dalle misure dello schermo.
import { casuale, limita, stile, type Evento, type Gioco, type Mondo, type Tocco } from "./base.ts";

// ----- costanti (taratura) -----
const DURATA = 90; // s
export const L = 620; // larghezza interna del barattolo (unità): stretto, così la mira conta
const ALTO = 1000; // altezza (unità), dall'aria sopra al fondo
const LINEA = 170; // la linea da non superare
const Y_LANCIO = 85; // dove sta la pallina in mano
export const RAGGI = [30, 36, 43, 52, 62, 75, 90, 108, 129, 155, 186]; // 11 misure, ognuna 1,2 volte la precedente
const PUNTI_FUSIONE = [0, 8, 16, 30, 55, 95, 160, 270, 450, 750, 1300]; // per la pallina che nasce (indice = misura); la più grande non si fonde più: resta nel barattolo
const GRAVITA = 3600;
const VEL_MAX = 2200;
const SOTTOPASSI = 3;
const ITERAZIONI = 4;
const RIMBALZO = 0.08; // quasi niente: le palline si posano, non saltellano
const ATTRITO_PIANO = 0.985;
const ATTESA_LANCIO = 0.6; // s tra un lancio e la pallina successiva in mano
const IMMUNE = 0.45; // s dopo una fusione in cui la nuova pallina non può fondersi ancora (niente reazioni a catena automatiche)
const CRESCE = 0.2; // s: la pallina nata da una fusione si allarga piano
const FINESTRA_CATENA = 1.3; // s entro cui una fusione conta come "di fila" (e solo se nata dallo stesso lancio: un nuovo lancio azzera la catena)
const ALTO_COMANDO = 104; // px sotto il barattolo: la guida a scorrimento per le dita
const MOLT_MAX = 3;
const GRAZIA_LANCIO = 2; // s che ha una pallina appena lanciata per incontrare la sua gemella prima che la linea conti
const GRAZIA_NASCITA = 0.8; // s che ha una pallina appena nata da una fusione (se cresce oltre la linea)
const FASCIA_PERICOLO = 110; // unità sotto la linea in cui la linea si fa rossa e lampeggia
const PESI_LANCIO = [3, 3, 2, 2, 2, 1, 1]; // si lanciano le prime 7 misure, le piccole un po' più spesso

export type Palla = { id: number; liv: number; x: number; y: number; vx: number; vy: number; nata: number; lanciata: number; fusa: boolean };
export type StatoBarattolo = {
  caso: () => number;
  t: number;
  palle: Palla[];
  prossimoId: number;
  mano: number; // misura della pallina in mano (−1 = non ancora pronta)
  prossima: number; // misura della prossima
  pronta_da: number; // istante in cui la pallina in mano è pronta
  x: number; // dove è la pallina in mano
  tiene: number | null; // id del dito che la tiene
  catena: number;
  ultima_fusione: number;
  allarme: number; // 0-1: quanto una pallina è vicina alla linea (serve al disegno)
  punti: number;
  conti: { lanci: number; fusioni: number; massima: number; catenaMax: number };
  fine: boolean;
  eventi: Evento[];
};

// Dove sta il barattolo sullo schermo (anche per il bot)
export function geometria(m: Mondo) {
  const scala = Math.min((m.w - 32) / L, (m.h - m.sopra - m.sotto - 12 - ALTO_COMANDO) / ALTO);
  const x0 = (m.w - L * scala) / 2;
  const y0 = m.sopra + 6;
  // la guida a scorrimento: una barra sotto il barattolo, larga quanto lui
  return { scala, x0, y0, guida: { y: y0 + ALTO * scala + ALTO_COMANDO / 2, x0, x1: x0 + L * scala } };
}

const pesca = (s: StatoBarattolo) => {
  let r = s.caso() * PESI_LANCIO.reduce((a, b) => a + b, 0);
  for (let i = 0; i < PESI_LANCIO.length; i++) {
    r -= PESI_LANCIO[i];
    if (r < 0) return i;
  }
  return 0;
};

// Il punto in cui una pallina lasciata cadere da x si posa (approssimato: serve per la guida e per il bot)
export function doveCade(s: StatoBarattolo, liv: number, x: number) {
  const r = RAGGI[liv];
  let y = ALTO - r;
  for (const b of s.palle) {
    const dx = Math.abs(b.x - x);
    const somma = RAGGI[b.liv] + r;
    if (dx < somma) y = Math.min(y, b.y - Math.sqrt(somma * somma - dx * dx));
  }
  return y;
}

export const xValida = (liv: number, x: number) => limita(x, RAGGI[liv] + 2, L - RAGGI[liv] - 2);

function passoFisica(s: StatoBarattolo, dt: number) {
  const P = s.palle;
  const fusione: [Palla, Palla][] = []; // coppie uguali che si toccano
  for (const b of P) {
    b.vy = Math.min(VEL_MAX, b.vy + GRAVITA * dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  for (let it = 0; it < ITERAZIONI; it++) {
    for (let i = 0; i < P.length; i++) {
      const a = P[i];
      const ra = RAGGI[a.liv];
      for (let j = i + 1; j < P.length; j++) {
        const b = P[j];
        const rb = RAGGI[b.liv];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const somma = ra + rb;
        if (Math.abs(dx) > somma || Math.abs(dy) > somma) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 >= somma * somma) continue;
        const d = Math.sqrt(d2) || 0.001;
        const nx = d2 > 0 ? dx / d : 0;
        const ny = d2 > 0 ? dy / d : -1;
        // massa ∝ area: la grande sposta poco, la piccola molto
        const ma = ra * ra;
        const mb = rb * rb;
        const spinta = (somma - d) * 0.8;
        a.x -= nx * spinta * (mb / (ma + mb));
        a.y -= ny * spinta * (mb / (ma + mb));
        b.x += nx * spinta * (ma / (ma + mb));
        b.y += ny * spinta * (ma / (ma + mb));
        const vr = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vr < 0) {
          const imp = (-(1 + RIMBALZO) * vr) / (1 / ma + 1 / mb);
          a.vx -= (imp * nx) / ma;
          a.vy -= (imp * ny) / ma;
          b.vx += (imp * nx) / mb;
          b.vy += (imp * ny) / mb;
        }
        // due uguali che si toccano: si fondono (a fine passo)
        if (a.liv === b.liv && a.liv < RAGGI.length - 1 && !a.fusa && !b.fusa && d < somma + 0.5 && s.t - a.nata > IMMUNE && s.t - b.nata > IMMUNE) {
          a.fusa = b.fusa = true;
          fusione.push([a, b]);
        }
      }
    }
    for (const b of P) {
      const r = RAGGI[b.liv];
      if (b.x < r) {
        b.x = r;
        b.vx = Math.abs(b.vx) * RIMBALZO;
      } else if (b.x > L - r) {
        b.x = L - r;
        b.vx = -Math.abs(b.vx) * RIMBALZO;
      }
      if (b.y > ALTO - r) {
        b.y = ALTO - r;
        b.vy = b.vy > 90 ? -b.vy * RIMBALZO : 0;
        b.vx *= ATTRITO_PIANO;
      }
    }
  }
  for (const b of P) {
    // un po' di freno dell'aria: le palline si calmano
    b.vx *= 1 - 0.5 * dt;
    b.vy *= 1 - 0.25 * dt;
  }
  return fusione;
}

// Le fusioni: gli eventi portano la posizione sullo schermo (il disegno non deve conoscere le unità del barattolo)
function fondi(s: StatoBarattolo, fusione: [Palla, Palla][], g: ReturnType<typeof geometria>) {
  for (const [a, b] of fusione) {
    if (!a.fusa || !b.fusa) continue;
    s.palle = s.palle.filter((p) => p !== a && p !== b);
    const ma = RAGGI[a.liv] ** 2;
    const mb = RAGGI[b.liv] ** 2;
    const x = (a.x * ma + b.x * mb) / (ma + mb);
    const y = (a.y * ma + b.y * mb) / (ma + mb);
    // catena: fusioni a distanza ravvicinata
    s.catena = s.t - s.ultima_fusione < FINESTRA_CATENA ? s.catena + 1 : 1;
    s.ultima_fusione = s.t;
    const molt = Math.min(MOLT_MAX, s.catena);
    s.conti.fusioni++;
    s.conti.catenaMax = Math.max(s.conti.catenaMax, s.catena);
    const liv = a.liv + 1;
    s.conti.massima = Math.max(s.conti.massima, liv);
    const p = PUNTI_FUSIONE[liv] * molt;
    s.punti += p;
    s.palle.push({ id: s.prossimoId++, liv, x, y, vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2, nata: s.t, lanciata: -10, fusa: false });
    s.eventi.push({ tipo: "fusione", x: g.x0 + x * g.scala, y: g.y0 + y * g.scala, testo: molt > 1 ? `+${p} ×${molt}` : `+${p}`, livello: liv + (molt - 1) * 2 });
  }
}

function nuovaMano(s: StatoBarattolo) {
  s.mano = s.prossima;
  s.prossima = pesca(s);
  s.x = xValida(s.mano, s.x);
  s.pronta_da = s.t;
}

export const barattolo: Gioco<StatoBarattolo> = {
  crea(seme) {
    const s: StatoBarattolo = {
      caso: casuale(seme),
      t: 0,
      palle: [],
      prossimoId: 1,
      mano: 0,
      prossima: 0,
      pronta_da: 0.2,
      x: L / 2,
      tiene: null,
      catena: 0,
      ultima_fusione: -10,
      allarme: 0,
      punti: 0,
      conti: { lanci: 0, fusioni: 0, massima: 0, catenaMax: 0 },
      fine: false,
      eventi: [],
    };
    s.mano = pesca(s);
    s.prossima = pesca(s);
    return s;
  },

  aggiorna(s, dt, tocchi: readonly Tocco[], m) {
    if (s.fine) return;
    s.t += dt;
    const g = geometria(m);
    const pronta = s.mano >= 0 && s.t >= s.pronta_da;
    for (const tc of tocchi) {
      const x = (tc.x - g.x0) / g.scala;
      if (tc.tipo === "giu" && pronta && s.tiene === null) {
        s.tiene = tc.id;
        s.x = xValida(s.mano, x);
      } else if (tc.tipo === "muovi" && s.tiene === tc.id) {
        s.x = xValida(s.mano, x);
      } else if (tc.tipo === "su" && s.tiene === tc.id) {
        s.tiene = null;
        if (s.mano >= 0) {
          s.palle.push({ id: s.prossimoId++, liv: s.mano, x: s.x, y: Y_LANCIO, vx: 0, vy: 0, nata: s.t, lanciata: s.t, fusa: false });
          s.conti.lanci++;
          s.catena = 0;
          s.eventi.push({ tipo: "lancio" });
          s.mano = -1;
          s.pronta_da = s.t + ATTESA_LANCIO;
        }
      }
    }
    if (s.mano < 0 && s.t >= s.pronta_da) nuovaMano(s);

    for (let k = 0; k < SOTTOPASSI; k++) {
      fondi(s, passoFisica(s, dt / SOTTOPASSI), g);
    }

    // la linea: appena una pallina "in regola" la tocca, si perde subito
    let vicino = 0;
    let oltre = false;
    for (const b of s.palle) {
      if (s.t - b.lanciata < GRAZIA_LANCIO || s.t - b.nata < GRAZIA_NASCITA) continue;
      const cima = b.y - RAGGI[b.liv];
      if (cima < LINEA) oltre = true;
      vicino = Math.max(vicino, limita(1 - (cima - LINEA) / FASCIA_PERICOLO, 0, 1));
    }
    s.allarme = vicino;
    if (oltre) {
      s.fine = true;
      s.eventi.push({ tipo: "trabocca" });
    } else if (s.t >= DURATA) {
      s.fine = true;
      s.eventi.push({ tipo: "fine" });
    }
  },

  finito: (s) => s.fine,
  hud: (s) => ({ punteggio: s.punti, tempo: Math.max(0, DURATA - s.t), molt: s.t - s.ultima_fusione < FINESTRA_CATENA && s.catena > 1 ? Math.min(MOLT_MAX, s.catena) : undefined }),
  eventi: (s) => s.eventi,
  stats: (s) => ({ ...s.conti }),

  disegna(ctx, s, m, riduci, anticipo) {
    ctx.clearRect(-20, -20, m.w + 40, m.h + 40);
    const { scala, x0, y0 } = geometria(m);
    ctx.save();
    ctx.translate(x0, y0);
    ctx.scale(scala, scala);

    // il barattolo: vetro con il bordo di cucitura, aperto in alto
    const sinistra = 0;
    const destra = L;
    const tetto = LINEA - 70;
    ctx.beginPath();
    ctx.moveTo(sinistra, tetto);
    ctx.lineTo(sinistra, ALTO - 50);
    ctx.quadraticCurveTo(sinistra, ALTO, sinistra + 50, ALTO);
    ctx.lineTo(destra - 50, ALTO);
    ctx.quadraticCurveTo(destra, ALTO, destra, ALTO - 50);
    ctx.lineTo(destra, tetto);
    ctx.fillStyle = "rgba(251,246,234,.10)";
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(251,246,234,.55)";
    ctx.stroke();
    // riflesso sul vetro
    ctx.beginPath();
    ctx.moveTo(sinistra + 28, tetto + 40);
    ctx.lineTo(sinistra + 28, ALTO - 140);
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(251,246,234,.16)";
    ctx.stroke();

    // la linea da non superare: diventa rossa e lampeggia piano quando si è in pericolo
    const pericolo = s.allarme;
    ctx.setLineDash([22, 16]);
    ctx.lineWidth = 6;
    ctx.globalAlpha = 0.55 + (riduci ? 0 : 0.35 * pericolo * (0.5 + 0.5 * Math.sin(s.t * 9)));
    ctx.strokeStyle = pericolo > 0 ? "#e5481e" : "#f6c94a";
    ctx.beginPath();
    ctx.moveTo(sinistra + 6, LINEA);
    ctx.lineTo(destra - 6, LINEA);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // guida per la pallina in mano: ombra dove si posa
    const pronta = s.mano >= 0 && s.t >= s.pronta_da;
    if (s.mano >= 0) {
      const r = RAGGI[s.mano];
      const k = limita((s.t - s.pronta_da + 0.2) / 0.2, 0, 1); // entra ingrandendosi piano
      const scalaMano = 0.6 + 0.4 * (1 - Math.pow(1 - k, 3));
      if (pronta) {
        const yc = doveCade(s, s.mano, s.x);
        ctx.setLineDash([10, 14]);
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(251,246,234,.35)";
        ctx.beginPath();
        ctx.moveTo(s.x, Y_LANCIO + r);
        ctx.lineTo(s.x, yc - r);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(s.x, yc, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      pallina(ctx, s.mano, s.x, Y_LANCIO, r * scalaMano, pronta ? 1 : 0.5);
    }
    // anteprima della prossima, in alto a destra (non cliccabile: piatta)
    pallina(ctx, s.prossima, L - 70, 70, Math.min(RAGGI[s.prossima], 44), 0.9);

    for (const b of s.palle) {
      const r = RAGGI[b.liv];
      // nata da una fusione: si allarga piano dal 82% al 100%, senza rimbalzi
      const k = b.lanciata < 0 ? limita((s.t - b.nata) / CRESCE, 0, 1) : 1;
      const sc = 0.82 + 0.18 * (1 - Math.pow(1 - k, 3));
      pallina(ctx, b.liv, b.x + b.vx * anticipo * (1 / 60), b.y + b.vy * anticipo * (1 / 60), r * sc, 1);
    }
    ctx.restore();

    // la guida a scorrimento: tieni il dito qui sotto, la pallina ti segue; lascia per farla cadere
    const gd = geometria(m).guida;
    ctx.lineCap = "round";
    ctx.lineWidth = 44;
    ctx.strokeStyle = "rgba(251,246,234,.16)";
    ctx.beginPath();
    ctx.moveTo(gd.x0 + 22, gd.y);
    ctx.lineTo(gd.x1 - 22, gd.y);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.setLineDash([4, 10]);
    ctx.strokeStyle = "rgba(251,246,234,.5)";
    ctx.beginPath();
    ctx.moveTo(gd.x0 + 30, gd.y);
    ctx.lineTo(gd.x1 - 30, gd.y);
    ctx.stroke();
    ctx.setLineDash([]);
    // frecce ai lati (spariscono mentre si tiene la pallina)
    ctx.fillStyle = "rgba(251,246,234,.6)";
    ctx.font = `700 22px ${stile.fontTitoli}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (s.tiene === null) {
      ctx.fillText("‹", gd.x0 + 22, gd.y - 2);
      ctx.fillText("›", gd.x1 - 22, gd.y - 2);
    }
    // il pomello in rilievo (è l'unica cosa da toccare): spessore sotto, e dentro la pallina in mano
    const kx = limita(geometria(m).x0 + s.x * geometria(m).scala, gd.x0 + 22, gd.x1 - 22);
    const premuto = s.tiene !== null ? 3 : 0;
    ctx.fillStyle = "#cdbb94";
    ctx.beginPath();
    ctx.arc(kx, gd.y + 4, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fbf6ea";
    ctx.beginPath();
    ctx.arc(kx, gd.y + premuto, 24, 0, Math.PI * 2);
    ctx.fill();
    if (s.mano >= 0) pallina(ctx, s.mano, kx, gd.y + premuto, 14, 1);
    if (s.tiene === null && s.mano >= 0) {
      ctx.fillStyle = "rgba(251,246,234,.75)";
      ctx.font = `700 14px ${stile.fontTitoli}`;
      ctx.fillText("trascina e lascia", m.w / 2, gd.y + 44);
    }
  },

  effetto(e, fx) {
    if (e.tipo === "lancio") fx.suono("tic");
    else if (e.tipo === "fusione") {
      fx.scoppio(e.x!, e.y!, ["#f6c94a", "#fbf6ea", "#e5481e"], 6 + (e.livello ?? 0) * 3, { velocita: 160, gravita: 380, dimensione: 3 });
      fx.testo(e.x!, e.y! - 26, e.testo!, "#f6c94a", 22);
      fx.suono("colpo", e.livello ?? 0);
    } else if (e.tipo === "trabocca") {
      fx.trema(10);
      fx.suono("sbaglio");
    } else if (e.tipo === "fine") fx.suono("fineGioco");
  },
};

// ---------- disegno di una pallina di Natale ----------
const COLORI = [
  ["#e5481e", "#a82d10"], // vermiglio
  ["#f6c94a", "#c28a10"], // oro
  ["#3f8f5a", "#1e5b3a"], // abete
  ["#4f86c0", "#2f5d8a"], // blu
  ["#9a5a9a", "#6b3a69"], // prugna
  ["#f08a3c", "#c25a14"], // arancio
  ["#e9edf2", "#aab4c0"], // argento
  ["#4fc0b8", "#1f7f7a"], // turchese
  ["#ee8fb0", "#b84a77"], // rosa
  ["#a8d05a", "#6c9a2a"], // lime
  ["#f6c94a", "#d9902a"], // oro grande
];

function pallina(ctx: CanvasRenderingContext2D, liv: number, x: number, y: number, r: number, alfa: number) {
  const [chiaro, scuro] = COLORI[liv];
  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.translate(x, y);
  const gr = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  gr.addColorStop(0, chiaro);
  gr.addColorStop(1, scuro);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.05);
  ctx.strokeStyle = "rgba(30,56,38,.55)";
  ctx.stroke();
  // il motivo: più grande la pallina, più decorata
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = "rgba(251,246,234,.8)";
  ctx.fillStyle = "rgba(251,246,234,.8)";
  ctx.lineWidth = Math.max(2, r * 0.07);
  if (liv % 4 === 1) {
    ctx.beginPath();
    ctx.moveTo(-r, r * 0.15);
    ctx.quadraticCurveTo(0, r * 0.45, r, r * 0.15);
    ctx.stroke();
  } else if (liv % 4 === 2) {
    const n = liv >= 8 ? 8 : 5;
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
      const rr = (i % 2 ? 0.2 : 0.46) * r;
      ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * rr, r * 0.12 + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  } else if (liv % 4 === 3) {
    for (const [dx, dy] of [[-0.35, 0.1], [0, 0.35], [0.35, 0.1], [-0.15, 0.55], [0.2, 0.6]]) {
      ctx.beginPath();
      ctx.arc(dx * r, dy * r, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  // riflesso e cappuccio dorato
  ctx.beginPath();
  ctx.ellipse(-r * 0.38, -r * 0.42, r * 0.2, r * 0.11, -0.7, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,.45)";
  ctx.fill();
  ctx.fillStyle = "#f6c94a";
  ctx.strokeStyle = "rgba(30,56,38,.55)";
  ctx.lineWidth = Math.max(1.5, r * 0.04);
  ctx.beginPath();
  ctx.roundRect(-r * 0.2, -r * 1.12, r * 0.4, r * 0.2, r * 0.05);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
