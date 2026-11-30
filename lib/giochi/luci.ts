// Gioco 10 · LUCI SULL'ALBERO (PIANO-GIOCHI.md sezione 11)
// Sull'albero ci sono coppie di lucine dello stesso colore: trascina il dito dall'una all'altra per collegarle con un
// filo, senza far incrociare i fili (un filo che ne attraversa un altro lo taglia). Tutte le caselle devono essere occupate. Quando tutte le coppie sono collegate
// si passa a un albero più grande, con più colori. 120 secondi in tutto; i punti dipendono da quanto sei veloce.
import { casuale, limita, stile, type Evento, type Gioco, type Mondo, type Tocco } from "./base.ts";

// ----- costanti (taratura) -----
const TOTALE = 120; // s
const LIVELLI: [number, number][] = [[4, 3], [5, 3], [5, 4], [6, 4], [6, 5], [7, 5], [7, 6]]; // [lato, coppie]
const PUNTI = 150; // + 40 per livello
const PUNTI_LIVELLO = 40;
const PUNTI_VELOCITA = 6; // per ogni secondo sotto i 20 passati sul livello

export type Cella = number; // r * n + c
export type StatoLuci = {
  caso: () => number;
  t: number;
  fine_t: number;
  livello: number;
  n: number; // lato
  estremi: [Cella, Cella][]; // le due lucine di ogni colore
  fili: Cella[][]; // il filo di ogni colore: dalla prima lucina fin dove arriva
  soluzione: Cella[][]; // un modo di collegarle tutte (serve solo al bot)
  attivo: number; // colore del filo in mano (−1 = nessuno)
  dito: number | null;
  nato: number;
  punti: number;
  conti: { alberi: number; fili: number };
  fine: boolean;
  eventi: Evento[];
};

export const COLORI = ["#e5481e", "#f6c94a", "#4f86c0", "#3f8f5a", "#ee8fb0", "#f08a3c", "#9a5a9a"];

export function geometria(n: number, m: Mondo) {
  const lato = Math.min(m.w - 32, m.h - m.sopra - m.sotto - 40, 460);
  const cella = lato / n;
  const x0 = (m.w - lato) / 2;
  const y0 = m.sopra + 16 + (m.h - m.sopra - m.sotto - 32 - lato) / 2;
  return { lato, cella, x0, y0, centro: (c: Cella) => ({ x: x0 + ((c % n) + 0.5) * cella, y: y0 + (Math.floor(c / n) + 0.5) * cella }), cellaDa: (x: number, y: number): Cella => {
    const col = Math.floor((x - x0) / cella);
    const rig = Math.floor((y - y0) / cella);
    return col < 0 || col >= n || rig < 0 || rig >= n ? -1 : rig * n + col;
  } };
}

// Un percorso che passa da TUTTE le caselle, scelto a caso: si parte da un serpentone e lo si rimescola con la mossa
// "backbite" (una delle due estremità si aggancia a una casella vicina e il pezzo in mezzo si rovescia)
function percorsoPieno(n: number, caso: () => number): Cella[] {
  let p: Cella[] = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) p.push(r * n + (r % 2 ? n - 1 - c : c));
  const vicini = (x: number) => [x - n, x + n, x % n > 0 ? x - 1 : -1, x % n < n - 1 ? x + 1 : -1].filter((v) => v >= 0 && v < n * n);
  for (let i = 0; i < n * n * 40; i++) {
    if (caso() < 0.5) {
      const nb = vicini(p[0])[Math.floor(caso() * vicini(p[0]).length)];
      const j = p.indexOf(nb);
      if (j >= 2) p = [...p.slice(0, j).reverse(), ...p.slice(j)];
    } else {
      const fine = p[p.length - 1];
      const nb = vicini(fine)[Math.floor(caso() * vicini(fine).length)];
      const j = p.indexOf(nb);
      if (j <= p.length - 3) p = [...p.slice(0, j + 1), ...p.slice(j + 1).reverse()];
    }
  }
  return p;
}

// Un puzzle sempre risolvibile, che riempie tutta la griglia: il percorso pieno si taglia in tanti fili, uno per colore
function generaPuzzle(s: StatoLuci) {
  const [n, k] = LIVELLI[Math.min(s.livello, LIVELLI.length - 1)];
  s.n = n;
  const tutto = percorsoPieno(n, s.caso);
  const lunghezze = new Array(k).fill(3);
  for (let resto = n * n - 3 * k; resto > 0; resto--) lunghezze[Math.floor(s.caso() * k)]++;
  const percorsi: Cella[][] = [];
  let da = 0;
  for (const l of lunghezze) {
    percorsi.push(tutto.slice(da, da + l));
    da += l;
  }
  s.soluzione = percorsi;
  s.estremi = percorsi.map((q) => [q[0], q[q.length - 1]]);
  s.fili = s.estremi.map(() => []);
  s.attivo = -1;
  s.nato = s.t;
}

const riempite = (s: StatoLuci) => s.fili.reduce((a, f) => a + f.length, 0);

const colorePosto = (s: StatoLuci, c: Cella) => s.fili.findIndex((f) => f.includes(c));
const estremoDi = (s: StatoLuci, c: Cella) => s.estremi.findIndex((e) => e[0] === c || e[1] === c);
const completo = (s: StatoLuci, i: number) => s.fili[i].length > 1 && estremoDi(s, s.fili[i][s.fili[i].length - 1]) === i && s.fili[i][s.fili[i].length - 1] !== s.fili[i][0];

function vicina(n: number, a: Cella, b: Cella) {
  const [ca, ra, cb, rb] = [a % n, Math.floor(a / n), b % n, Math.floor(b / n)];
  return Math.abs(ca - cb) + Math.abs(ra - rb) === 1;
}

// Un passo del dito verso la cella c
function vai(s: StatoLuci, c: Cella) {
  const k = s.attivo;
  if (k < 0) return;
  const f = s.fili[k];
  const testa = f[f.length - 1];
  if (c === testa || !vicina(s.n, testa, c)) return;
  if (completo(s, k)) {
    // il filo è finito: si può solo tornare indietro
    if (f.length > 1 && c === f[f.length - 2]) f.pop();
    return;
  }
  if (f.length > 1 && c === f[f.length - 2]) {
    f.pop();
    return;
  }
  const e = estremoDi(s, c);
  if (e >= 0 && e !== k) return; // una lucina di un altro colore: non si passa
  if (f.includes(c)) {
    f.length = f.indexOf(c) + 1; // si è tornati su un punto del proprio filo
    return;
  }
  // un altro filo viene tagliato da qui in poi
  const altro = colorePosto(s, c);
  if (altro >= 0) s.fili[altro].length = s.fili[altro].indexOf(c);
  f.push(c);
  s.eventi.push({ tipo: "filo" });
  if (completo(s, k)) {
    s.conti.fili++;
    s.eventi.push({ tipo: "collegata", livello: s.fili.filter((_, i) => completo(s, i)).length });
  }
}

export const luci: Gioco<StatoLuci> = {
  crea(seme) {
    const s: StatoLuci = {
      caso: casuale(seme),
      t: 0,
      fine_t: TOTALE,
      livello: 0,
      n: 4,
      estremi: [],
      fili: [],
      soluzione: [],
      attivo: -1,
      dito: null,
      nato: 0,
      punti: 0,
      conti: { alberi: 0, fili: 0 },
      fine: false,
      eventi: [],
    };
    generaPuzzle(s);
    return s;
  },

  aggiorna(s, dt, tocchi: readonly Tocco[], m) {
    if (s.fine) return;
    s.t += dt;
    const g = geometria(s.n, m);
    for (const tc of tocchi) {
      const c = g.cellaDa(tc.x, tc.y);
      if (tc.tipo === "giu" && c >= 0 && s.dito === null) {
        const e = estremoDi(s, c);
        const k = e >= 0 ? e : colorePosto(s, c);
        if (k >= 0) {
          s.dito = tc.id;
          s.attivo = k;
          if (e >= 0) s.fili[k] = [c]; // si riparte da quella lucina
          else s.fili[k].length = s.fili[k].indexOf(c) + 1; // o da un punto del filo
        }
      } else if (tc.tipo === "muovi" && s.dito === tc.id && s.attivo >= 0) {
        // si controllano anche le caselle in mezzo (un dito veloce ne salta)
        const f = s.fili[s.attivo];
        const testa = f[f.length - 1];
        if (testa !== undefined) {
          const da = g.centro(testa);
          const passi = Math.max(1, Math.ceil(Math.hypot(tc.x - da.x, tc.y - da.y) / (g.cella * 0.4)));
          for (let q = 1; q <= passi; q++) {
            const x = da.x + ((tc.x - da.x) * q) / passi;
            const y = da.y + ((tc.y - da.y) * q) / passi;
            const cc = g.cellaDa(x, y);
            if (cc >= 0) vai(s, cc);
          }
        }
      } else if (tc.tipo === "su" && s.dito === tc.id) {
        s.dito = null;
        s.attivo = -1;
      }
    }
    // finito solo se tutti i fili sono collegati E non resta nessuna casella vuota
    if (s.estremi.every((_, i) => completo(s, i)) && riempite(s) === s.n * s.n) {
      const tempo = s.t - s.nato;
      const p = PUNTI + PUNTI_LIVELLO * s.livello + Math.round(limita(20 - tempo, 0, 20) * PUNTI_VELOCITA);
      s.punti += p;
      s.conti.alberi++;
      s.eventi.push({ tipo: "albero", x: m.w / 2, y: m.h / 2, testo: `+${p}` });
      s.livello++;
      s.dito = null;
      generaPuzzle(s);
    }
    if (s.t >= s.fine_t) {
      s.fine = true;
      s.eventi.push({ tipo: "fine" });
    }
  },

  finito: (s) => s.fine,
  hud: (s) => ({ punteggio: s.punti, tempo: Math.max(0, s.fine_t - s.t), etichetta: `${riempite(s)}/${s.n * s.n} caselle` }),
  eventi: (s) => s.eventi,
  stats: (s) => ({ ...s.conti }),

  disegna(ctx, s, m, riduci) {
    ctx.clearRect(-20, -20, m.w + 40, m.h + 40);
    const g = geometria(s.n, m);
    const entra = riduci ? 1 : limita((s.t - s.nato) / 0.35, 0, 1);
    ctx.globalAlpha = entra;
    // la tavola dell'albero
    ctx.fillStyle = "rgba(243,232,207,.1)";
    ctx.beginPath();
    ctx.roundRect(g.x0 - 8, g.y0 - 8, g.lato + 16, g.lato + 16, 20);
    ctx.fill();
    for (let c = 0; c < s.n * s.n; c++) {
      const p = g.centro(c);
      ctx.fillStyle = "rgba(251,246,234,.1)";
      ctx.beginPath();
      ctx.roundRect(p.x - g.cella / 2 + 3, p.y - g.cella / 2 + 3, g.cella - 6, g.cella - 6, 10);
      ctx.fill();
    }
    // i fili
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    s.fili.forEach((f, i) => {
      if (f.length < 1) return;
      ctx.strokeStyle = COLORI[i % COLORI.length];
      ctx.lineWidth = g.cella * 0.34;
      ctx.globalAlpha = entra * (completo(s, i) ? 1 : 0.85);
      ctx.beginPath();
      f.forEach((c, j) => {
        const p = g.centro(c);
        ctx[j ? "lineTo" : "moveTo"](p.x, p.y);
      });
      ctx.stroke();
    });
    ctx.globalAlpha = entra;
    // le lucine
    s.estremi.forEach((e, i) => {
      for (const c of e) {
        const p = g.centro(c);
        ctx.fillStyle = COLORI[i % COLORI.length];
        ctx.strokeStyle = "rgba(30,56,38,.75)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, g.cella * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.6)";
        ctx.beginPath();
        ctx.arc(p.x - g.cella * 0.09, p.y - g.cella * 0.1, g.cella * 0.07, 0, Math.PI * 2);
        ctx.fill();
        if (completo(s, i) && !riduci) {
          ctx.strokeStyle = "rgba(251,246,234,.7)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, g.cella * 0.38 + 2 * Math.sin(s.t * 5), 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    });
    ctx.globalAlpha = 1;
    // suggerimento all'inizio
    if (s.livello === 0 && s.conti.fili === 0 && s.t < 8) {
      ctx.fillStyle = "rgba(251,246,234,.85)";
      ctx.font = `700 17px ${stile.fontTitoli}`;
      ctx.textAlign = "center";
      ctx.fillText("riempi tutte le caselle", m.w / 2, g.y0 + g.lato + 32);
      ctx.fillText("unendo lucine dello stesso colore", m.w / 2, g.y0 + g.lato + 54);
    }
  },

  effetto(e, fx) {
    if (e.tipo === "filo") fx.suono("tic");
    else if (e.tipo === "collegata") fx.suono("colpo", e.livello ?? 0);
    else if (e.tipo === "albero") {
      fx.scoppio(e.x!, e.y!, ["#f6c94a", "#fbf6ea", "#e5481e", "#4f86c0"], 40, { velocita: 320 });
      fx.testo(e.x!, e.y! - 20, e.testo!, "#f6c94a", 32);
      fx.suono("record");
    } else if (e.tipo === "fine") fx.suono("fineGioco");
  },
};
