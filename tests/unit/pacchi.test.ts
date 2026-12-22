import { describe, expect, it } from "vitest";
import { PASSO } from "../../lib/giochi/base";
import { geometria, latoGiusto, pacchi, type StatoPacchi } from "../../lib/giochi/pacchi";
import { MONDI } from "./giochi-bot";

const m = MONDI[0];
const avanti = (s: StatoPacchi, secondi: number, tocchi: Parameters<typeof pacchi.aggiorna>[2] = []) => {
  const n = Math.round(secondi / PASSO);
  for (let i = 0; i < n; i++) pacchi.aggiorna(s, PASSO, i === 0 ? tocchi : [], m);
};
// porta la partita a pochi istanti da un certo momento, senza regali in giro
const finoA = (s: StatoPacchi, t: number) => {
  s.prossimo = 1e9;
  while (s.t < t - PASSO / 2) pacchi.aggiorna(s, PASSO, [], m);
};
const lancia = (s: StatoPacchi, lato: -1 | 1) => {
  const g = geometria(m);
  const r = s.regali[0];
  avanti(s, PASSO, [{ tipo: "giu", id: 1, x: g.cx, y: g.y(r.p) }]);
  avanti(s, PASSO, [{ tipo: "muovi", id: 1, x: g.cx + lato * 60, y: g.y(r.p) }]);
};
const nuovoRegalo = (s: StatoPacchi, tipo: number) => {
  s.regali.push({ id: 900 + s.regali.length, tipo, p: 0.3, stato: "scende", lato: 0, volo_t: 0, da_p: 0, giusto: 0 });
};

describe("pacchi sul nastro: lo scambio degli scatoloni", () => {
  it("l'avviso parte almeno un secondo prima, e le regole non cambiano durante l'avviso", () => {
    const s = pacchi.crea(1, m) as StatoPacchi;
    finoA(s, 24 - 1.2);
    expect(s.eventi.some((e) => e.tipo === "avviso")).toBe(false);
    avanti(s, 0.2);
    expect(s.eventi.filter((e) => e.tipo === "avviso")).toHaveLength(1);
    expect(s.scambiati).toBe(false);
    expect(latoGiusto(s, 0)).toBe(-1); // il rosso sta ancora a sinistra
    avanti(s, 0.8);
    expect(s.eventi.filter((e) => e.tipo === "avviso")).toHaveLength(1); // una sola volta
    expect(s.scambiati).toBe(false); // ancora non scambiato, nemmeno un attimo prima
  });
  it("le regole cambiano solo a metà del movimento, non all'inizio", () => {
    const s = pacchi.crea(1, m) as StatoPacchi;
    finoA(s, 24);
    avanti(s, 0.2);
    expect(s.scambi_fatti).toBe(1);
    expect(s.scambiati).toBe(false);
    avanti(s, 0.3);
    expect(s.scambiati).toBe(true);
  });
  it("un regalo messo giusto subito prima dello scambio resta giusto anche se gli scatoloni si scambiano mentre vola", () => {
    for (const tipo of [0, 1]) {
      const s = pacchi.crea(2, m) as StatoPacchi;
      finoA(s, 24 - 0.05); // un istante prima dell'inizio dello scambio
      nuovoRegalo(s, tipo);
      const vite = s.vite;
      lancia(s, latoGiusto(s, tipo));
      avanti(s, 1.5); // tutto lo scambio e l'arrivo
      expect(s.scambiati).toBe(true);
      expect(s.vite).toBe(vite);
      expect(s.conti.sbagliati).toBe(0);
      expect(s.conti.smistati).toBe(1);
    }
  });
  it("un regalo lanciato verso il lato che era giusto prima dello scambio, a scambio già fatto, è sbagliato", () => {
    const s = pacchi.crea(2, m) as StatoPacchi;
    finoA(s, 24 + 0.8); // scambio concluso
    expect(s.scambiati).toBe(true);
    nuovoRegalo(s, 0);
    lancia(s, -1); // il rosso ora sta a destra
    avanti(s, 1);
    expect(s.conti.sbagliati).toBe(1);
  });
  it("i regali continuano a scendere durante l'avviso e lo scambio, senza nessuna pausa", () => {
    const s = pacchi.crea(3, m) as StatoPacchi;
    finoA(s, 24 - 1.3);
    const previsto = 24 - 1.0;
    s.prossimo = previsto; // un regalo in arrivo proprio durante l'avviso
    avanti(s, 0.5);
    expect(s.regali.length).toBeGreaterThan(0);
    expect(s.prossimo).toBeLessThan(24 + 1); // il prossimo non è stato spostato oltre lo scambio
  });
});
