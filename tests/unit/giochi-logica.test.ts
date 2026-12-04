import { describe, expect, it } from "vitest";
import { PASSO, casuale, curve, limita, mescola } from "../../lib/giochi/base";
import { GIOCHI, REGOLE_SERVER, TENTATIVI, testoPunti } from "../../lib/giochi/elenco";
import { PESO_REGALO } from "../../lib/giochi/slitta";
import { MONDI, partita } from "./giochi-bot";

describe("elenco dei giochi 21-25 (i primi 5, ora gli ultimi del calendario)", () => {
  it("sono 5, numerati da 21, con premio diverso e testi pieni", () => {
    expect(GIOCHI.map((g) => g.n)).toEqual([21, 22, 23, 24, 25]);
    expect(new Set(GIOCHI.map((g) => g.premio)).size).toBe(5);
    expect(GIOCHI.map((g) => g.premio)).toEqual(["neon", "pazzo", "regalo", "cornici", "cowboy"]);
    for (const g of GIOCHI) {
      expect(g.nome.length).toBeGreaterThan(0);
      expect(g.storia.length).toBeGreaterThan(20);
      expect(g.indizio.length).toBeGreaterThan(0);
      expect(g.nomePremio.length).toBeGreaterThan(0);
    }
  });
  it("il premio non è mai scritto nell'indizio (solo un indizio, come da brief)", () => {
    for (const g of GIOCHI) {
      expect(g.indizio.toLowerCase()).not.toContain(g.nomePremio.toLowerCase());
      expect(g.indizio.toLowerCase()).not.toContain(g.premio);
    }
  });
  it("3 tentativi per gioco", () => expect(TENTATIVI).toBe(3));
  it("la durata massima di ogni gioco coincide con quella controllata dal server", () => {
    for (const g of GIOCHI) expect(g.durataMax).toBe(REGOLE_SERVER[g.n].durataMax);
  });
});

describe("testoPunti", () => {
  it("di solito è il numero così com'è", () => expect(testoPunti(1, 1234)).toEqual(["1234", ""]));
  it("nella slitta separa regali e metri (un regalo = 10000)", () => {
    expect(PESO_REGALO).toBe(10000);
    expect(testoPunti(24, 30145)).toEqual(["🎁 3", "145 m"]);
    expect(testoPunti(24, 0)).toEqual(["🎁 0", "0 m"]);
  });
  it("un gioco che non esiste dà il numero e basta", () => expect(testoPunti(99, 50)).toEqual(["50", ""]));
});

describe("numeri casuali col seme", () => {
  it("lo stesso seme dà sempre la stessa sequenza", () => {
    const a = casuale(42);
    const b = casuale(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });
  it("semi diversi danno sequenze diverse", () => {
    expect(casuale(1)()).not.toBe(casuale(2)());
  });
  it("i valori stanno sempre tra 0 (compreso) e 1 (escluso)", () => {
    const r = casuale(123456);
    for (let i = 0; i < 5000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it("sono distribuiti: la media di 10000 numeri è vicina a 0,5", () => {
    const r = casuale(7);
    let somma = 0;
    for (let i = 0; i < 10000; i++) somma += r();
    expect(somma / 10000).toBeGreaterThan(0.48);
    expect(somma / 10000).toBeLessThan(0.52);
  });
  it("il seme negativo o enorme non rompe niente", () => {
    for (const s of [-1, 0, 2 ** 31, 2 ** 32 + 5]) expect(Number.isFinite(casuale(s)())).toBe(true);
  });
});

describe("curve di movimento e utilità", () => {
  it("tutte le curve partono da 0 e arrivano a 1", () => {
    for (const f of Object.values(curve)) {
      expect(f(0)).toBeCloseTo(0, 10);
      expect(f(1)).toBeCloseTo(1, 10);
    }
  });
  it("le curve morbide non fanno mai tornare indietro (tranne il rimbalzo, che supera 1 e rientra)", () => {
    for (const f of [curve.lineare, curve.esceMorbida, curve.entraEsce]) {
      let prima = -1;
      for (let t = 0; t <= 1.0001; t += 0.01) {
        expect(f(t)).toBeGreaterThanOrEqual(prima);
        prima = f(t);
      }
    }
    expect(Math.max(...Array.from({ length: 101 }, (_, i) => curve.rimbalzo(i / 100)))).toBeGreaterThan(1);
  });
  it("limita tiene il valore dentro minimo e massimo", () => {
    expect(limita(5, 0, 10)).toBe(5);
    expect(limita(-3, 0, 10)).toBe(0);
    expect(limita(30, 0, 10)).toBe(10);
  });
  it("mescola interpola tra due valori", () => {
    expect(mescola(10, 20, 0)).toBe(10);
    expect(mescola(10, 20, 1)).toBe(20);
    expect(mescola(10, 20, 0.5)).toBe(15);
  });
  it("il passo di tempo è fisso a 60 al secondo", () => expect(PASSO).toBeCloseTo(1 / 60, 10));
});

// Partite intere con giocatori finti: niente numeri strani, la partita finisce, i punti stanno nei limiti del server.
// (Versione veloce; quella con migliaia di partite è: node --experimental-strip-types test-e2e/giochi-logica.ts)
describe("logica dei giochi con giocatori finti", () => {
  for (const info of GIOCHI) {
    const r = REGOLE_SERVER[info.n];
    const quante = info.n === 22 || info.n === 24 ? 30 : 120; // campanelli e slitta durano molto
    describe(`gioco ${info.n} · ${info.nome}`, () => {
      const risultati = Array.from({ length: quante }, (_, i) => {
        const seme = (i * 2654435761) >>> 0;
        const bravura = i % 3 === 0 ? 1 : 0.4;
        return { seme, bravura, ...partita(info.n, seme, MONDI[i % MONDI.length], bravura) };
      });

      it("ogni partita finisce da sola", () => {
        expect(risultati.filter((x) => !x.finita).map((x) => x.seme)).toEqual([]);
      });
      it("il punteggio è sempre un intero non negativo", () => {
        for (const x of risultati) {
          expect(Number.isInteger(x.punteggio), `seme ${x.seme}`).toBe(true);
          expect(x.punteggio).toBeGreaterThanOrEqual(0);
        }
      });
      it(`non supera il massimo (${r.scoreMax}) né i punti al secondo (${r.puntiAlSecondo}) accettati dal server`, () => {
        for (const x of risultati) {
          expect(x.punteggio, `seme ${x.seme}: massimo`).toBeLessThanOrEqual(r.scoreMax);
          expect(x.punteggio, `seme ${x.seme}: ${x.punteggio} punti in ${x.secondi.toFixed(1)} s`).toBeLessThanOrEqual(r.puntiAlSecondo * x.secondi + 100);
        }
      });
      it("la durata sta nei limiti del server: non più di quella massima, e non sotto il minimo se ha fatto punti", () => {
        for (const x of risultati) {
          expect(x.secondi, `seme ${x.seme}`).toBeLessThanOrEqual(r.durataMax);
          if (x.secondi < r.durataMin) expect(x.punteggio, `seme ${x.seme}: troppo breve per essere valida`).toBe(0);
        }
      });
      it("stesso seme e stessi tocchi = stessa identica partita", () => {
        for (const x of risultati.slice(0, 6)) {
          const di_nuovo = partita(info.n, x.seme, MONDI[risultati.indexOf(x) % MONDI.length], x.bravura);
          expect(di_nuovo.punteggio, `seme ${x.seme}`).toBe(x.punteggio);
          expect(di_nuovo.firma).toBe(x.firma);
        }
      });
      it("il seme cambia davvero la partita: punteggi diversi tra semi diversi", () => {
        expect(new Set(risultati.map((x) => x.punteggio)).size).toBeGreaterThan(3);
      });
      it("chi gioca bene fa più punti di chi gioca male (mediana)", () => {
        const mediana = (v: number[]) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)];
        const forti = mediana(risultati.filter((x) => x.bravura === 1).map((x) => x.punteggio));
        const medi = mediana(risultati.filter((x) => x.bravura < 1).map((x) => x.punteggio));
        expect(forti).toBeGreaterThanOrEqual(medi);
      });
    });
  }
  it("slitta: il giocatore perfetto non si schianta mai presto (altrimenti il percorso sarebbe impossibile)", () => {
    for (let i = 0; i < 12; i++) {
      const x = partita(24, (i * 2654435761) >>> 0, MONDI[i % MONDI.length], 1);
      expect(x.secondi, `seme ${i}`).toBeGreaterThan(150);
    }
  });
  it("un giocatore che non tocca mai niente non fa punti assurdi e la partita finisce comunque", () => {
    for (const info of GIOCHI) {
      const mondo = MONDI[0];
      const s = info.gioco.crea(99, mondo);
      let passi = 0;
      while (!info.gioco.finito(s) && passi < 60 * 60 * 15) {
        info.gioco.aggiorna(s, PASSO, [], mondo);
        info.gioco.eventi(s).length = 0;
        passi++;
      }
      expect(info.gioco.finito(s), `gioco ${info.n} senza tocchi`).toBe(true);
      expect(Number.isFinite(info.gioco.hud(s).punteggio)).toBe(true);
      expect(info.gioco.hud(s).punteggio).toBeLessThanOrEqual(REGOLE_SERVER[info.n].scoreMax);
    }
  });
});
