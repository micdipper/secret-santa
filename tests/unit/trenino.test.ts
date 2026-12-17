import { describe, expect, it } from "vitest";
import { trenino } from "../../lib/giochi/trenino";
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
