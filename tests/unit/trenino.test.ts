import { describe, expect, it } from "vitest";
import { COLONNE, DX, DY, RIGHE, campoGiusto, trenino, type Dir, type StatoTrenino } from "../../lib/giochi/trenino";
import { MONDI } from "./giochi-bot";

describe("il trenino", () => {
  it("vagare per la mappa senza prendere regali non dà nessun punto", () => {
    const m = MONDI[0];
    const s = trenino.crea(1, m);
    // niente regali sulla strada: vagone e neve spostati lontano, così il trenino fa tanti passi senza prenderli
    s.vagone = [0, 0];
    s.sassi = [];
    for (let i = 0; i < 10 && !s.fine; i++) trenino.aggiorna(s, 0.25, [], m); // dritto verso l'alto, a vuoto
    expect(s.passi).toBeGreaterThan(8); // abbastanza passi: col vecchio calcolo (1 punto ogni 8) darebbe già punti
    expect(s.conti.vagoni).toBe(0);
    expect(s.punti).toBe(0);
  });
  it("i punti vengono solo dai regali: 10 il vagone, 30 quello dorato", () => {
    const m = MONDI[0];
    const s = trenino.crea(1, m);
    s.sassi = [];
    s.vagone = [5, 10]; // proprio davanti alla locomotiva (5,11), che va verso l'alto
    for (let i = 0; i < 5 && s.conti.vagoni === 0; i++) trenino.aggiorna(s, 0.25, [], m);
    expect(s.conti.vagoni).toBe(1);
    expect(s.punti).toBe(10);
  });
});

describe("il trenino: la partita non si perde per colpa di come è fatto il campo", () => {
  const m = MONDI[0];
  const vicineLibere = (sassi: readonly [number, number][], c: number, r: number) =>
    [0, 1, 2, 3].filter((d) => {
      const nc = c + DX[d];
      const nr = r + DY[d];
      return nc >= 0 && nc < COLONNE && nr >= 0 && nr < RIGHE && !sassi.some((p) => p[0] === nc && p[1] === nr);
    }).length;

  it("campoGiusto: la neve accanto a un angolo (come nello screenshot) non è ammessa", () => {
    expect(campoGiusto([])).toBe(true);
    expect(campoGiusto([[0, 1]])).toBe(false); // l'angolo (0,0) resterebbe con una sola uscita
    expect(campoGiusto([[1, 0]])).toBe(false);
    expect(campoGiusto([[1, 1]])).toBe(true); // in diagonale all'angolo va bene
    expect(campoGiusto([[5, 5]])).toBe(true);
  });
  it("campoGiusto: la neve non può chiudere una zona del campo", () => {
    // un muro di neve su tutta la riga 8 divide il campo in due
    const muro: [number, number][] = Array.from({ length: COLONNE }, (_, c) => [c, 8]);
    expect(campoGiusto(muro)).toBe(false);
  });
  it("in 60 partite con un bot che prende sempre i regali, la neve non crea mai angoli chiusi o zone isolate", () => {
    let arrivati = 0;
    for (let seme = 1; seme <= 60; seme++) {
      const s = trenino.crea(seme, m);
      for (let tick = 0; tick < 4000 && !s.fine; tick++) {
        // bot: strada più corta (a onde) verso il regalo, evitando neve e corpo
        scegli(s);
        trenino.aggiorna(s, 0.05, [], m);
        if (tick % 20 === 0) {
          expect(campoGiusto(s.sassi)).toBe(true);
          for (const [c, r] of [s.vagone, ...(s.oro ? [[s.oro.c, s.oro.r] as [number, number]] : [])]) {
            expect(vicineLibere(s.sassi, c, r)).toBeGreaterThanOrEqual(2);
            expect(s.sassi.some((p) => p[0] === c && p[1] === r)).toBe(false);
          }
        }
      }
      expect(campoGiusto(s.sassi)).toBe(true);
      if (s.conti.vagoni >= 10) arrivati++;
    }
    expect(arrivati).toBeGreaterThan(30); // il bot arriva davvero a prendere tanti regali, quindi la neve è stata messa
  }, 60_000);
});

// sceglie la prossima direzione con una ricerca a onde verso il regalo (il corpo conta come ostacolo)
function scegli(s: StatoTrenino) {
  if (s.coda.length) return;
  const [hc, hr] = s.corpo[0];
  const blocco = new Set([...s.sassi, ...s.corpo.slice(0, -1)].map(([c, r]) => c * RIGHE + r));
  const primo = new Map<number, number>();
  const da: [number, number, number][] = [];
  for (let d = 0; d < 4; d++) {
    if (d === (s.dir + 2) % 4) continue;
    const c = hc + DX[d];
    const r = hr + DY[d];
    if (c < 0 || c >= COLONNE || r < 0 || r >= RIGHE || blocco.has(c * RIGHE + r)) continue;
    primo.set(c * RIGHE + r, d);
    da.push([c, r, d]);
  }
  for (let i = 0; i < da.length; i++) {
    const [c, r, d] = da[i];
    if (c === s.vagone[0] && r === s.vagone[1]) return void (d !== s.dir && s.coda.push(d as Dir));
    for (let k = 0; k < 4; k++) {
      const nc = c + DX[k];
      const nr = r + DY[k];
      const id = nc * RIGHE + nr;
      if (nc < 0 || nc >= COLONNE || nr < 0 || nr >= RIGHE || blocco.has(id) || primo.has(id)) continue;
      primo.set(id, d);
      da.push([nc, nr, d]);
    }
  }
}
