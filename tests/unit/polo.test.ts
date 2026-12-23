import { describe, expect, it } from "vitest";
import { PASSO, type Mondo, type Tocco } from "../../lib/giochi/base.ts";
import { GIOCHI, GIOCHI_BOZZE, GIOCHI_NUOVI, infoGioco } from "../../lib/giochi/elenco.ts";
import { CUORI, DURATA, MAPPA, PUNTI_MAX, distanze, levettaSguardo, polo, spinta, tastoTira, tira, type StatoPolo } from "../../lib/giochi/polo.ts";

const m: Mondo = { w: 375, h: 700, sopra: 88, sotto: 16 };

function gioca(s: StatoPolo, secondi: number, tocchi: Tocco[] = []) {
  for (let i = 0; i < secondi / PASSO && !s.fine; i++) polo.aggiorna(s, PASSO, i === 0 ? tocchi : [], m);
}
const nemico = (x: number, y: number, tipo: "zenzero" | "pupazzo" = "zenzero", vita = 1) => ({ tipo, x, y, vita, colpito: -9, morto: -1, prossimoCarbone: 999, fermo: 0, fase: 0 });

describe("Pandoom (bozza in sala prove)", () => {
  it("la mappa è chiusa e tutto il pavimento si raggiunge", () => {
    for (const r of MAPPA) expect(r).toHaveLength(MAPPA.length);
    expect(MAPPA[0] + MAPPA[15]).not.toContain(".");
    for (const r of MAPPA) expect(r[0] + r[15]).not.toContain(".");
    const d = distanze(2.5, 2.5);
    MAPPA.forEach((r, y) => [...r].forEach((c, x) => c === "." && expect(d[y * 16 + x], `${x},${y}`).toBeGreaterThanOrEqual(0)));
    for (const c of polo.crea(1, m).cose) expect(MAPPA[Math.floor(c.y)][Math.floor(c.x)]).toBe(".");
  });

  it("stesso seme e stessi tocchi = stessa partita", () => {
    const partita = () => {
      const s = polo.crea(42, m);
      gioca(s, 20, [{ tipo: "giu", id: 1, x: 70, y: 500 }, { tipo: "muovi", id: 1, x: 90, y: 450 }, { tipo: "giu", id: 2, ...tastoTira(m) }]);
      return [s.x, s.y, s.punti, s.cuori, s.palle, s.nemici.length];
    };
    expect(partita()).toEqual(partita());
  });

  it("stando fermi i cuori finiscono o scade il minuto, senza punti", () => {
    for (let seme = 1; seme <= 5; seme++) {
      const s = polo.crea(seme, m);
      gioca(s, DURATA + 1);
      expect(s.fine).toBe(true);
      expect(s.cuori).toBeLessThan(CUORI);
      expect(s.punti).toBe(0);
    }
  });

  it("la palla prende il nemico davanti; il pupazzo vuole due colpi", () => {
    const s = polo.crea(1, m);
    s.a = 0;
    s.prossimo = 999;
    s.nemici = [nemico(5.5, 2.5, "pupazzo", 2)];
    tira(s);
    gioca(s, 0.4);
    expect(s.punti).toBe(0);
    tira(s);
    gioca(s, 0.4);
    expect(s.conti.presi).toBe(1);
    expect(s.punti).toBeGreaterThanOrEqual(90);
  });

  it("senza palle non si tira, poi ne torna una", () => {
    const s = polo.crea(1, m);
    s.prossimo = 999;
    s.palle = 0;
    tira(s);
    expect(s.conti.tiri).toBe(0);
    gioca(s, 1.4);
    expect(s.palle).toBe(1);
  });

  it("la levetta ha una zona morta e non va oltre il massimo", () => {
    expect(spinta({ id: 1, x0: 100, y0: 100, x: 104, y: 97 })).toEqual([0, 0]);
    expect(spinta({ id: 1, x0: 100, y0: 100, x: 500, y: -500 })).toEqual([1, 1]);
    expect(spinta(null)).toEqual([0, 0]);
  });

  it("la levetta sinistra muove (anche di lato) e non gira; quella destra gira e non muove", () => {
    const s = polo.crea(1, m);
    s.prossimo = 999;
    gioca(s, 0.5, [{ tipo: "giu", id: 1, x: 70, y: 500 }, { tipo: "muovi", id: 1, x: 130, y: 500 }]);
    expect(s.a).toBe(0);
    expect(s.x).toBeCloseTo(2.5);
    expect(s.y).toBeGreaterThan(3); // di lato, a destra di chi guarda

    const g = polo.crea(1, m);
    g.prossimo = 999;
    gioca(g, 0.5, [{ tipo: "giu", id: 2, ...levettaSguardo(m) }, { tipo: "muovi", id: 2, x: levettaSguardo(m).x + 60, y: levettaSguardo(m).y }]);
    expect(g.a).toBeGreaterThan(0.5);
    expect([g.x, g.y]).toEqual([2.5, 2.5]);
    expect(g.conti.tiri).toBe(0); // toccare la levetta non tira
  });

  it("si tira solo dal tasto, di continuo finché è premuto; trascinando dal tasto si gira", () => {
    const s = polo.crea(1, m);
    s.prossimo = 999;
    const b = tastoTira(m);
    gioca(s, 1, [{ tipo: "giu", id: 3, x: b.x, y: b.y }]);
    expect(s.conti.tiri).toBeGreaterThanOrEqual(3);
    gioca(s, 0.3, [{ tipo: "muovi", id: 3, x: b.x - 60, y: b.y }]);
    expect(s.a).toBeLessThan(0);
    const tiri = s.conti.tiri;
    gioca(s, 1, [{ tipo: "su", id: 3, x: b.x, y: b.y }]);
    expect(s.conti.tiri).toBe(tiri);
  });

  it("il punteggio non supera il massimo e la bozza non entra nel calendario", () => {
    const s = polo.crea(1, m);
    s.a = 0;
    s.prossimo = 999;
    s.punti = PUNTI_MAX - 1;
    s.nemici = [nemico(4.5, 2.5)];
    tira(s);
    gioca(s, 0.4);
    expect(s.punti).toBe(PUNTI_MAX);
    expect(GIOCHI_BOZZE.map((g) => g.nome)).toEqual(["Pandoom"]);
    expect(infoGioco(26)).toBeUndefined();
    expect([...GIOCHI, ...GIOCHI_NUOVI].some((g) => g.n === 26)).toBe(false);
  });
});
