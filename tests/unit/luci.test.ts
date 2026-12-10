import { describe, expect, it } from "vitest";
import { COLORI_ARCOBALENO, COLORI_LUCI, COLORI_TINSEL, LUCI, TINSEL, luciPerPersona, tinselPerPersona, coloreLampadina, luminosita, PERIODO_LUCI } from "../../lib/albero";
import { STOFFE } from "../../lib/parole";

describe("luci: colori", () => {
  it("blu e viola non esistono più tra le luci; c'è l'arcobaleno", () => {
    expect(Object.keys(COLORI_LUCI).sort()).toEqual(["arcobaleno", "bianco", "oro", "rosso", "verde"]);
  });
  it("l'arcobaleno usa solo colori della palette del sito e cambia a ogni lampadina", () => {
    const ammessi = [STOFFE.vermiglio.fondo, STOFFE.senape.fondo, "#5fd16a", STOFFE.ghiaccio.fondo, STOFFE.rosa.fondo];
    expect([...COLORI_ARCOBALENO]).toEqual(ammessi);
    const vicine = [0, 1, 2, 3, 4, 5].map((i) => coloreLampadina("arcobaleno", i));
    for (let i = 1; i < vicine.length; i++) expect(vicine[i]).not.toBe(vicine[i - 1]);
    expect(vicine[5]).toBe(vicine[0]); // dopo l'ultimo colore si ricomincia
  });
  it("le luci normali hanno un colore solo", () => {
    expect(coloreLampadina("rosso", 0)).toBe(coloreLampadina("rosso", 3));
  });
});

describe("tinsel: posti e quote", () => {
  it("sull'albero ci sono 6 posti per le luci e 4 per i tinsel", () => {
    expect(LUCI).toBe(6);
    expect(TINSEL).toBe(4);
  });
  it("quote a testa: da solo tutti i posti, in due metà, poi 2 o 1", () => {
    expect([1, 2, 3, 5, 6, 20, 21, 50].map(tinselPerPersona)).toEqual([4, 2, 2, 2, 1, 1, 1, 1]);
    expect([1, 2, 5, 6, 20, 21, 50].map(luciPerPersona)).toEqual([6, 3, 2, 2, 2, 1, 1]);
  });
});

describe("tinsel: colori", () => {
  it("sono 4: rosso, verde, argento, oro (blu e viola non esistono più)", () => {
    expect(Object.keys(COLORI_TINSEL).sort()).toEqual(["argento", "oro", "rosso", "verde"]);
  });
});

describe("luci: lampeggio vivace e alternato", () => {
  it("resta sempre tra 0 e 1 e non è mai fermo nel tempo", () => {
    const v = Array.from({ length: 200 }, (_, k) => luminosita(k * 50, 0, 0));
    expect(Math.min(...v)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...v)).toBeLessThanOrEqual(1);
    expect(Math.max(...v) - Math.min(...v)).toBeGreaterThan(0.9);
  });
  it("lampadine vicine si alternano: quando una è accesa l'altra è spenta", () => {
    for (const t of [0, 200, 400, 1350]) expect(luminosita(t, 0, 0) + luminosita(t, 1, 0)).toBeCloseTo(1, 5);
  });
  it("è vivace ma morbido: un ciclo ogni 1,5 secondi, e in 100 ms non salta", () => {
    expect(PERIODO_LUCI).toBe(1500);
    expect(luminosita(0, 0, 0)).toBeCloseTo(luminosita(PERIODO_LUCI, 0, 0), 5); // si ripete ogni ciclo
    for (let t = 0; t < 3000; t += 50) expect(Math.abs(luminosita(t, 0, 0) - luminosita(t + 100, 0, 0))).toBeLessThan(0.55);
  });
  it("con «riduci movimento» le luci restano accese", () => {
    expect(luminosita(1234, 0, 2, true)).toBe(1);
    expect(luminosita(99999, 1, 0, true)).toBe(1);
  });
});
