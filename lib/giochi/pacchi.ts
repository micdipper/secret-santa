// Gioco 11 · PACCHI SUL NASTRO (PIANO-GIOCHI.md sezione 11)
// I regali scendono sul nastro: striscia il dito sul regalo verso sinistra o destra per mandarlo nello scatolone del suo
// colore. Dopo un po' compaiono i pezzi di carbone (quelli NON si toccano: lasciali cadere in fondo) e, a intervalli,
// gli scatoloni si scambiano di posto (con un avviso un attimo prima: gli scatoloni tremano e compare «scambio!»).
// Un regalo nello scatolone sbagliato, un regalo che arriva in fondo o un carbone
// toccato toglie un cuore (3). Più il regalo è in alto quando lo smisti, più punti fa.
import { casuale, limita, stile, type Evento, type Gioco, type Mondo, type Tocco } from "./base.ts";

// ----- costanti (taratura) -----
const VITE = 3;
const TETTO = 80; // s
const VELOCITA = (t: number) => Math.min(0.6, 0.2 + 0.0065 * t); // lunghezze di nastro al secondo
const INTERVALLO = (t: number) => Math.max(0.55, 1.5 - 0.016 * t); // s tra un regalo e l'altro
const CARBONE_DAL = 10; // s: da qui compare il carbone
const PROB_CARBONE = 0.18;
const SCAMBI_BIDONI = [24, 42, 58]; // istanti in cui gli scatoloni si scambiano
const PAUSA_SCAMBIO = 1.4; // s senza nuovi regali mentre gli scatoloni si scambiano
const AVVISO = 1.1; // s di preavviso prima dello scambio: gli scatoloni tremano
const DURATA_SCAMBIO = 0.6; // s di movimento degli scatoloni
// Il colore «giusto» di uno scatolone cambia a METÀ del movimento (quando i due si incrociano) e ogni regalo viene giudicato
// con le regole che c'erano quando l'hai lanciato: mai un regalo messo bene che viene dato per sbagliato perché nel
// frattempo gli scatoloni si sono scambiati.
const META_SCAMBIO = DURATA_SCAMBIO / 2;
const VOLO = 0.28; // s di volo di un regalo verso lo scatolone
const SOGLIA = 26; // px per riconoscere una strisciata
const RAGGIO_PRESA = 62; // px: quanto lontano dal regalo si può iniziare a strisciare
const PUNTI = 10;
const PUNTI_ALTEZZA = 16; // + fino a 16 per i regali smistati presto
const PUNTI_CARBONE = 3; // per un carbone lasciato cadere
const PENA_SBAGLIATO = 25; // punti tolti (oltre al cuore) per un regalo nello scatolone sbagliato
const PENA_CARBONE = 40; // ... per un carbone toccato
const PENA_CADUTO = 20; // ... per un regalo arrivato in fondo

export type Regalo = { id: number; tipo: number; p: number; stato: "scende" | "vola" | "fatto"; lato: -1 | 1 | 0; volo_t: number; da_p: number; giusto: -1 | 1 | 0 };
export type StatoPacchi = {
  caso: () => number;
  t: number;
  regali: Regalo[];
  prossimoId: number;
  prossimo: number; // istante del prossimo regalo
  scambiati: boolean; // le regole: le due casse sono scambiate di posto (cambia a metà del movimento)
  scambio_t: number; // inizio del movimento dell'ultimo scambio
  scambi_fatti: number; // scambi iniziati
  scambi_applicati: number; // scambi già entrati nelle regole
  avvisato: boolean; // l'avviso del prossimo scambio è già partito
  dito: { id: number; x: number; y: number; regalo: number } | null;
  vite: number;
  serie: number;
  punti: number;
  conti: { smistati: number; sbagliati: number; persi: number; carboni: number };
  fine: boolean;
  eventi: Evento[];
};

// Tipo 0 = rosso, 1 = verde, 2 = carbone
export const COLORI_PACCO = ["#e5481e", "#3f8f5a"];

export function geometria(m: Mondo) {
  const alto = m.sopra + 8;
  const basso = m.h - m.sotto - 24;
  const lungo = basso - alto;
  const cx = m.w / 2;
  return { alto, basso, lungo, cx, larghezza: 84, y: (p: number) => alto + p * lungo, cassa: (lato: -1 | 1) => ({ x: lato < 0 ? 62 : m.w - 62, y: alto + lungo * 0.62 }) };
}

// A che lato va un tipo di regalo, oggi (dipende dallo scambio delle casse)
export const latoGiusto = (s: StatoPacchi, tipo: number): -1 | 1 => ((tipo === 0) !== s.scambiati ? -1 : 1);

export const pacchi: Gioco<StatoPacchi> = {
  crea(seme) {
    return {
      caso: casuale(seme),
      t: 0,
      regali: [],
      prossimoId: 1,
      prossimo: 0.6,
      scambiati: false,
      scambio_t: -10,
      scambi_fatti: 0,
      scambi_applicati: 0,
      avvisato: false,
      dito: null,
      vite: VITE,
      serie: 0,
      punti: 0,
      conti: { smistati: 0, sbagliati: 0, persi: 0, carboni: 0 },
      fine: false,
      eventi: [],
    };
  },

  aggiorna(s, dt, tocchi: readonly Tocco[], m) {
    if (s.fine) return;
    s.t += dt;
    const g = geometria(m);

    // lo scambio delle casse: prima l'avviso (le casse tremano), poi il movimento; le regole cambiano a metà movimento
    const prossimoScambio = s.scambi_fatti < SCAMBI_BIDONI.length ? SCAMBI_BIDONI[s.scambi_fatti] : Infinity;
    if (!s.avvisato && s.t >= prossimoScambio - AVVISO) {
      s.avvisato = true;
      s.prossimo = Math.max(s.prossimo, prossimoScambio + PAUSA_SCAMBIO); // niente regali nuovi che arrivano proprio a scambio in corso
      s.eventi.push({ tipo: "avviso", x: m.w / 2, y: m.h / 2 });
    }
    if (s.t >= prossimoScambio) {
      s.scambi_fatti++;
      s.scambio_t = s.t;
      s.avvisato = false;
      s.eventi.push({ tipo: "scambio", x: m.w / 2, y: m.h / 2 });
    }
    if (s.scambi_applicati < s.scambi_fatti && s.t >= s.scambio_t + META_SCAMBIO) {
      s.scambi_applicati = s.scambi_fatti;
      s.scambiati = !s.scambiati;
    }
    // un nuovo regalo
    if (s.t >= s.prossimo) {
      const carbone = s.t >= CARBONE_DAL && s.caso() < PROB_CARBONE;
      s.regali.push({ id: s.prossimoId++, tipo: carbone ? 2 : s.caso() < 0.5 ? 0 : 1, p: 0, stato: "scende", lato: 0, volo_t: 0, da_p: 0, giusto: 0 });
      s.prossimo = s.t + INTERVALLO(s.t);
    }
    const v = VELOCITA(s.t);
    for (const r of s.regali) {
      if (r.stato === "scende") r.p += v * dt;
      if (r.stato === "vola" && s.t - r.volo_t >= VOLO) {
        r.stato = "fatto";
        const c = g.cassa(r.lato as -1 | 1);
        if (r.tipo === 2) {
          s.vite--;
          s.serie = 0;
          s.conti.sbagliati++;
          s.punti = Math.max(0, s.punti - PENA_CARBONE);
          s.eventi.push({ tipo: "male", x: c.x, y: c.y, testo: `è carbone! −${PENA_CARBONE}` });
        } else if (r.giusto === r.lato) {
          s.serie++;
          s.conti.smistati++;
          const mult = 1 + Math.min(1, Math.floor(s.serie / 5) * 0.25);
          const pt = Math.round((PUNTI + PUNTI_ALTEZZA * (1 - r.da_p)) * mult);
          s.punti += pt;
          s.eventi.push({ tipo: "bene", x: c.x, y: c.y, testo: `+${pt}`, livello: Math.min(s.serie, 12) });
        } else {
          s.vite--;
          s.serie = 0;
          s.conti.sbagliati++;
          s.punti = Math.max(0, s.punti - PENA_SBAGLIATO);
          s.eventi.push({ tipo: "male", x: c.x, y: c.y, testo: `sbagliato! −${PENA_SBAGLIATO}` });
        }
      }
      if (r.stato === "scende" && r.p >= 1) {
        r.stato = "fatto";
        if (r.tipo === 2) {
          s.punti += PUNTI_CARBONE;
          s.conti.carboni++;
          s.eventi.push({ tipo: "carbone", x: g.cx, y: g.basso - 20, testo: `+${PUNTI_CARBONE}` });
        } else {
          s.vite--;
          s.serie = 0;
          s.conti.persi++;
          s.punti = Math.max(0, s.punti - PENA_CADUTO);
          s.eventi.push({ tipo: "male", x: g.cx, y: g.basso - 20, testo: `è caduto! −${PENA_CADUTO}` });
        }
      }
    }
    s.regali = s.regali.filter((r) => r.stato !== "fatto");

    // le strisciate
    for (const tc of tocchi) {
      if (tc.tipo === "giu") {
        let meglio = -1;
        let d = RAGGIO_PRESA;
        s.regali.forEach((r, i) => {
          if (r.stato !== "scende") return;
          const dist = Math.hypot(tc.x - g.cx, tc.y - g.y(r.p));
          if (dist < d) {
            d = dist;
            meglio = i;
          }
        });
        s.dito = { id: tc.id, x: tc.x, y: tc.y, regalo: meglio >= 0 ? s.regali[meglio].id : -1 };
      } else if (tc.tipo === "muovi" && s.dito?.id === tc.id && s.dito.regalo >= 0) {
        const dx = tc.x - s.dito.x;
        if (Math.abs(dx) >= SOGLIA) {
          const r = s.regali.find((x) => x.id === s.dito!.regalo);
          if (r && r.stato === "scende") {
            r.stato = "vola";
            r.lato = dx > 0 ? 1 : -1;
            r.giusto = latoGiusto(s, r.tipo); // giudicato con le regole di adesso, anche se gli scatoloni si scambiano mentre vola
            r.volo_t = s.t;
            r.da_p = r.p;
            s.eventi.push({ tipo: "lancia" });
          }
          s.dito = null;
        }
      } else if (tc.tipo === "su") s.dito = null;
    }
    if (s.vite <= 0 || s.t >= TETTO) {
      s.fine = true;
      s.eventi.push({ tipo: "fine" });
    }
  },

  finito: (s) => s.fine,
  hud: (s) => ({ punteggio: s.punti, tempo: Math.max(0, TETTO - s.t), vite: s.vite, viteMax: VITE, molt: s.serie >= 5 ? 1 + Math.min(1, Math.floor(s.serie / 5) * 0.25) : undefined }),
  eventi: (s) => s.eventi,
  stats: (s) => ({ ...s.conti }),

  disegna(ctx, s, m, riduci) {
    ctx.clearRect(-20, -20, m.w + 40, m.h + 40);
    const g = geometria(m);
    // il nastro: una striscia scura con i tratti che scorrono
    ctx.fillStyle = "#2b3a2f";
    ctx.beginPath();
    ctx.roundRect(g.cx - g.larghezza / 2 - 8, g.alto - 4, g.larghezza + 16, g.lungo + 8, 16);
    ctx.fill();
    ctx.fillStyle = "rgba(251,246,234,.18)";
    const scorre = (s.t * VELOCITA(s.t) * g.lungo) % 44;
    for (let y = g.alto - 44 + scorre; y < g.basso; y += 44) if (y > g.alto) ctx.fillRect(g.cx - g.larghezza / 2, y, g.larghezza, 8);
    // gli scatoloni: prima tremano (avviso), poi si scambiano con un movimento morbido
    const sc = (k: number) => k % 2 === 1; // gli scatoloni sono scambiati dopo k scambi
    const lato = (tipo: number, scambiati: boolean): -1 | 1 => ((tipo === 0) !== scambiati ? -1 : 1);
    const q = s.scambi_fatti === 0 || riduci ? 1 : limita((s.t - s.scambio_t) / DURATA_SCAMBIO, 0, 1);
    const e = q * q * (3 - 2 * q);
    const prossimoScambio = s.scambi_fatti < SCAMBI_BIDONI.length ? SCAMBI_BIDONI[s.scambi_fatti] : Infinity;
    const inAvviso = s.t >= prossimoScambio - AVVISO && s.t < prossimoScambio;
    for (const tipo of [0, 1]) {
      const a = g.cassa(lato(tipo, sc(Math.max(0, s.scambi_fatti - 1))));
      const b = g.cassa(lato(tipo, sc(s.scambi_fatti)));
      const x = s.scambi_fatti === 0 ? b.x : a.x + (b.x - a.x) * e;
      const tremito = inAvviso && !riduci ? Math.sin(s.t * 55 + tipo * 2) * 4 : 0;
      scatolone(ctx, x + tremito, b.y, COLORI_PACCO[tipo], inAvviso);
    }
    if (inAvviso) {
      // frecce che lampeggiano tra i due scatoloni e scritta di avviso
      const l = g.cassa(-1);
      const lampo = riduci || Math.floor(s.t * 6) % 2 === 0;
      ctx.fillStyle = lampo ? "#f6c94a" : "rgba(246,201,74,.45)";
      ctx.font = `700 34px ${stile.fontTitoli}`;
      ctx.textAlign = "center";
      ctx.fillText("⇄", g.cx, l.y + 12);
      ctx.font = `700 20px ${stile.fontTitoli}`;
      ctx.fillText("si scambiano!", g.cx, l.y - 56);
    }
    // i regali
    for (const r of s.regali) {
      let x = g.cx;
      let y = g.y(r.p);
      if (r.stato === "vola") {
        const k = limita((s.t - r.volo_t) / VOLO, 0, 1);
        const ease = 1 - Math.pow(1 - k, 3);
        const c = g.cassa(r.lato as -1 | 1);
        x = g.cx + (c.x - g.cx) * ease;
        y = g.y(r.da_p) + (c.y - g.y(r.da_p)) * ease - Math.sin(k * Math.PI) * 30;
      }
      if (r.tipo === 2) carbone(ctx, x, y);
      else regalo(ctx, x, y, 28, COLORI_PACCO[r.tipo]);
    }
    // suggerimento all'inizio
    if (s.t < 6 && s.conti.smistati === 0) {
      ctx.fillStyle = "rgba(251,246,234,.9)";
      ctx.font = `700 18px ${stile.fontTitoli}`;
      ctx.textAlign = "center";
      ctx.fillText("striscia il regalo verso lo scatolone", m.w / 2, g.alto + g.lungo * 0.3);
      ctx.fillText("del suo colore", m.w / 2, g.alto + g.lungo * 0.3 + 24);
    }
  },

  effetto(e, fx) {
    if (e.tipo === "bene") {
      fx.scoppio(e.x!, e.y!, ["#f6c94a", "#fbf6ea"], 10, { velocita: 170, gravita: 300, dimensione: 3 });
      fx.testo(e.x!, e.y! - 36, e.testo!, "#f6c94a", 22);
      fx.suono("colpo", e.livello ?? 0);
    } else if (e.tipo === "male") {
      fx.trema(7);
      fx.testo(e.x!, e.y! - 36, e.testo!, "#e5481e", 20);
      fx.suono("sbaglio");
    } else if (e.tipo === "carbone") {
      fx.testo(e.x!, e.y! - 20, e.testo!, "#fbf6ea", 18);
      fx.suono("tic");
    } else if (e.tipo === "lancia") fx.suono("lancio");
    else if (e.tipo === "avviso") {
      fx.suono("tic");
    } else if (e.tipo === "scambio") fx.suono("via"); else if (e.tipo === "fine") fx.suono("fineGioco");
  },
};

function regalo(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colore: string) {
  ctx.fillStyle = colore;
  ctx.strokeStyle = "rgba(30,56,38,.75)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x - r, y - r, r * 2, r * 2, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fbf6ea";
  ctx.fillRect(x - r * 0.16, y - r, r * 0.32, r * 2);
  ctx.fillRect(x - r, y - r * 0.16, r * 2, r * 0.32);
}

function carbone(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = "#2a2a2e";
  ctx.strokeStyle = "rgba(251,246,234,.5)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x - 26, y + 14);
  ctx.lineTo(x - 18, y - 16);
  ctx.lineTo(x + 2, y - 24);
  ctx.lineTo(x + 24, y - 8);
  ctx.lineTo(x + 26, y + 16);
  ctx.lineTo(x - 4, y + 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(251,246,234,.35)";
  ctx.fillRect(x - 8, y - 12, 8, 4);
}

function scatolone(ctx: CanvasRenderingContext2D, x: number, y: number, colore: string, evidenzia = false) {
  ctx.fillStyle = colore;
  ctx.strokeStyle = evidenzia ? "#f6c94a" : "rgba(30,56,38,.8)";
  ctx.lineWidth = evidenzia ? 5 : 3;
  ctx.beginPath();
  ctx.roundRect(x - 48, y - 40, 96, 96, 12);
  ctx.fill();
  ctx.stroke();
  // l'apertura in alto
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath();
  ctx.roundRect(x - 38, y - 30, 76, 22, 8);
  ctx.fill();
  regalo(ctx, x, y + 22, 16, "#fbf6ea");
}
