// Gioco 8 · IL VASSOIO DELL'ELFO (PIANO-GIOCHI.md sezione 11)
// Tieni in equilibrio la pila di biscotti sul vassoio: il vassoio segue il tuo dito (trascina piano!) e la pila
// pende da una parte o dall'altra, come una scopa in equilibrio sulla mano. Ogni pochi secondi arriva un biscotto in più
// (e un colpetto di vento). Se la pila pende troppo, cade e il gioco finisce. Più biscotti hai in pila, più punti al secondo.
// La logica lavora in "larghezze dello schermo" (la larghezza è 1): non dipende dalle misure del telefono.
import { casuale, limita, stile, type Evento, type Gioco, type Mondo, type Tocco } from "./base.ts";

// ----- costanti (taratura) -----
const BISCOTTI_INIZIALI = 3;
const OGNI_BISCOTTO = 6; // s tra un biscotto e l'altro
const BISCOTTI_MAX = 16;
const SPESSORE = 0.05; // altezza di un biscotto (in larghezze)
const LARGHEZZA_BISCOTTO = 0.2;
export const GRAVITA = 0.3; // intensità dell'instabilità (g in larghezze al secondo quadrato)
const ANGOLO_MAX = 1.0; // rad: oltre questo la pila cade
const ATTRITO = 0.8; // smorzamento dell'oscillazione
const MOLLA = 20; // quanto il vassoio segue il dito (rad/s): morbido, senza rimbalzi
const LIMITE_X = 0.5; // il vassoio può andare da bordo a bordo
const VENTO = [0.12, 0.025]; // rad/s²: [base, in più per biscotto]
const COLPO_BISCOTTO = 0.12; // rad/s: scossa quando ne cade uno nuovo (diviso per sqrt(n))
const PUNTI_BISCOTTO = 50;
// Rete di salvataggio: quando la pila pende molto (oltre SOGLIA_AIUTO) cade molto più piano e si smorza di più,
// così c'è il tempo di rimettere il vassoio sotto di lei
const SOGLIA_AIUTO = 0.28; // rad
const AIUTO_MAX = 0.8; // quanto si riduce la caduta al massimo (0-1)
const ATTRITO_AIUTO = 2.2; // smorzamento extra a fondo scala
const TETTO = 100; // s: fine comunque

export type StatoVassoio = {
  caso: () => number;
  t: number;
  x: number; // posizione del vassoio (−0,5..0,5 larghezze, 0 = centro)
  v: number;
  bersaglio: number; // dove vuole stare il dito
  th: number; // inclinazione della pila (rad, + = a destra)
  om: number; // velocità angolare
  n: number; // biscotti in pila
  prossimo: number; // istante del prossimo biscotto
  jitter: number[]; // piccolo scarto di ogni biscotto (in larghezze)
  fase_vento: number[]; // tre onde sinusoidali per il vento
  dito: number | null;
  punti: number;
  acc: number; // resto per i punti al secondo
  conti: { biscotti: number; picco: number };
  fine: boolean;
  eventi: Evento[];
};

export const altezzaMedia = (n: number) => (SPESSORE * n) / 2 + 0.22; // altezza del baricentro (L del pendolo)

// Dove sta il vassoio sullo schermo (anche per il bot)
export function geometria(m: Mondo) {
  const larghezza = m.w - 24;
  const guida = m.h - m.sotto - 78; // la barra su cui si trascina
  const vassoio = guida - 70; // y del vassoio
  return { larghezza, cx: m.w / 2, guida, vassoio, xSchermo: (u: number) => m.w / 2 + u * larghezza, uDa: (x: number) => (x - m.w / 2) / larghezza };
}

export const vassoio: Gioco<StatoVassoio> = {
  crea(seme) {
    const s: StatoVassoio = {
      caso: casuale(seme),
      t: 0,
      x: 0,
      v: 0,
      bersaglio: 0,
      th: 0.02,
      om: 0,
      n: BISCOTTI_INIZIALI,
      prossimo: OGNI_BISCOTTO,
      jitter: [],
      fase_vento: [],
      dito: null,
      punti: 0,
      acc: 0,
      conti: { biscotti: BISCOTTI_INIZIALI, picco: BISCOTTI_INIZIALI },
      fine: false,
      eventi: [],
    };
    for (let i = 0; i < BISCOTTI_MAX; i++) s.jitter.push((s.caso() - 0.5) * 0.02);
    s.fase_vento = [s.caso() * 6, s.caso() * 6, s.caso() * 6];
    return s;
  },

  aggiorna(s, dt, tocchi: readonly Tocco[], m) {
    if (s.fine) return;
    s.t += dt;
    const g = geometria(m);
    for (const tc of tocchi) {
      if (tc.tipo === "giu") s.dito = tc.id;
      if ((tc.tipo === "giu" || tc.tipo === "muovi") && s.dito === tc.id) s.bersaglio = limita(g.uDa(tc.x), -LIMITE_X, LIMITE_X);
      if (tc.tipo === "su" && s.dito === tc.id) s.dito = null;
    }

    // il vassoio segue il dito con una molla smorzata criticamente (niente rimbalzi)
    const accVassoio = MOLLA * MOLLA * (s.bersaglio - s.x) - 2 * MOLLA * s.v;
    s.v += accVassoio * dt;
    s.x += s.v * dt;
    if (Math.abs(s.x) > LIMITE_X) {
      s.x = Math.sign(s.x) * LIMITE_X;
      s.v = 0;
    }

    // la pila: pendolo rovesciato sul vassoio che accelera, più il vento
    const L = altezzaMedia(s.n);
    const vento = (VENTO[0] + VENTO[1] * s.n) * (Math.sin(s.t * 2.1 + s.fase_vento[0]) * 0.5 + Math.sin(s.t * 3.7 + s.fase_vento[1]) * 0.35 + Math.sin(s.t * 1.5 + s.fase_vento[2]) * 0.4);
    const aiuto = limita((Math.abs(s.th) - SOGLIA_AIUTO) / (ANGOLO_MAX - SOGLIA_AIUTO), 0, 1);
    const acc = (GRAVITA / L) * Math.sin(s.th) * (1 - AIUTO_MAX * aiuto) - (accVassoio / L) * Math.cos(s.th) - (ATTRITO + ATTRITO_AIUTO * aiuto) * s.om + vento;
    s.om += acc * dt;
    s.th += s.om * dt;

    // un nuovo biscotto: più punti, un colpetto
    if (s.t >= s.prossimo && s.n < BISCOTTI_MAX) {
      s.n++;
      s.conti.biscotti++;
      s.conti.picco = s.n;
      s.prossimo = s.t + OGNI_BISCOTTO;
      s.om += (s.caso() < 0.5 ? -1 : 1) * COLPO_BISCOTTO / Math.sqrt(s.n);
      s.punti += PUNTI_BISCOTTO;
      s.eventi.push({ tipo: "biscotto", x: g.xSchermo(s.x), y: g.vassoio - s.n * SPESSORE * g.larghezza, testo: `+${PUNTI_BISCOTTO}`, livello: s.n });
    }

    // punti al secondo, più alti con più biscotti (si contano a decimi: meno pareggi)
    s.acc += dt * s.n * 2;
    const interi = Math.floor(s.acc);
    s.punti += interi;
    s.acc -= interi;

    if (Math.abs(s.th) > ANGOLO_MAX) {
      s.fine = true;
      s.eventi.push({ tipo: "cade", x: g.xSchermo(s.x), y: g.vassoio - 40 });
      s.eventi.push({ tipo: "fine" });
    } else if (s.t >= TETTO) {
      s.fine = true;
      s.eventi.push({ tipo: "fine" });
    }
  },

  finito: (s) => s.fine,
  hud: (s) => ({ punteggio: s.punti, etichetta: `${s.n} biscotti` }),
  eventi: (s) => s.eventi,
  stats: (s) => ({ ...s.conti }),

  disegna(ctx, s, m, riduci) {
    ctx.clearRect(-20, -20, m.w + 40, m.h + 40);
    const g = geometria(m);
    const W = g.larghezza;
    const px = g.xSchermo(s.x);

    // il limite oltre cui la pila cade: due righe tenui ai lati dell'inclinazione (si legge quanto manca)
    const rischio = limita(Math.abs(s.th) / ANGOLO_MAX, 0, 1);
    // la pila
    ctx.save();
    ctx.translate(px, g.vassoio - 10);
    for (let i = 0; i < s.n; i++) {
      const h = (i + 0.5) * SPESSORE * W;
      const sx = Math.tan(s.th) * h + s.jitter[i] * W;
      const cw = LARGHEZZA_BISCOTTO * W;
      const ch = SPESSORE * W * 0.95;
      const y = -h;
      ctx.save();
      ctx.translate(sx, y);
      ctx.rotate(s.th * 0.6);
      ctx.fillStyle = i % 2 ? "#c98a46" : "#b97a38";
      ctx.beginPath();
      ctx.roundRect(-cw / 2, -ch / 2, cw, ch, ch * 0.5);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(60,30,10,.55)";
      ctx.stroke();
      // glassa a pallini
      ctx.fillStyle = "rgba(251,246,234,.9)";
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.arc(k * cw * 0.17, 0, ch * 0.13, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    // il vassoio, tenuto da una mano d'elfo
    ctx.fillStyle = "#8a5a33";
    ctx.beginPath();
    ctx.roundRect(px - W * 0.18, g.vassoio - 10, W * 0.36, 14, 7);
    ctx.fill();
    ctx.strokeStyle = "rgba(30,56,38,.6)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#e5481e";
    ctx.beginPath();
    ctx.arc(px, g.vassoio + 26, 14, 0, Math.PI * 2);
    ctx.fill();

    // allarme: la pila è quasi al limite
    if (Math.abs(s.th) > 0.22 && !riduci) {
      ctx.fillStyle = `rgba(229,72,30,${limita((Math.abs(s.th) - 0.22) * 3, 0, 1)})`;
      ctx.font = `700 22px ${stile.fontTitoli}`;
      ctx.textAlign = "center";
      ctx.fillText(s.th > 0 ? "→ vai a destra!" : "← vai a sinistra!", m.w / 2, g.vassoio - 40 - s.n * SPESSORE * W);
    }

    // la guida a scorrimento: tieni il dito qui sotto e muovilo piano
    ctx.lineCap = "round";
    ctx.lineWidth = 44;
    ctx.strokeStyle = "rgba(251,246,234,.16)";
    ctx.beginPath();
    ctx.moveTo(g.cx - W * LIMITE_X, g.guida);
    ctx.lineTo(g.cx + W * LIMITE_X, g.guida);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.setLineDash([4, 10]);
    ctx.strokeStyle = "rgba(251,246,234,.5)";
    ctx.beginPath();
    ctx.moveTo(g.cx - W * LIMITE_X + 8, g.guida);
    ctx.lineTo(g.cx + W * LIMITE_X - 8, g.guida);
    ctx.stroke();
    ctx.setLineDash([]);
    const kx = g.xSchermo(s.bersaglio);
    const premuto = s.dito !== null ? 3 : 0;
    ctx.fillStyle = "#cdbb94";
    ctx.beginPath();
    ctx.arc(kx, g.guida + 4, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fbf6ea";
    ctx.beginPath();
    ctx.arc(kx, g.guida + premuto, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(30,56,38,.7)";
    ctx.font = `700 20px ${stile.fontTitoli}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("‹ ›", kx, g.guida + premuto);
    if (s.dito === null && s.t < 6) {
      ctx.fillStyle = "rgba(251,246,234,.8)";
      ctx.font = `700 15px ${stile.fontTitoli}`;
      ctx.fillText("trascina piano: il vassoio segue il dito", m.w / 2, g.guida + 44);
    }
  },

  effetto(e, fx) {
    if (e.tipo === "biscotto") {
      fx.testo(e.x!, e.y! - 10, e.testo!, "#f6c94a", 20);
      fx.suono("tic");
    } else if (e.tipo === "cade") {
      fx.trema(10);
      fx.scoppio(e.x!, e.y!, ["#c98a46", "#fbf6ea"], 24, { velocita: 240 });
      fx.suono("urto");
    } else if (e.tipo === "fine") fx.suono("fineGioco");
  },
};
