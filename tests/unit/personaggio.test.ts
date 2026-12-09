import { describe, expect, it } from "vitest";
import {
  ACCESSORI,
  BARBA_PERFORMATIVO,
  CAPELLI_BIGODINI,
  LOOK_BASE,
  MAGLIONE_NATALE,
  MAGLIONI,
  NOMI_BARBA,
  NOMI_CAPELLI,
  NOMI_ORECCHINI,
  PREMI_MAGLIONI,
  PREMI_TAGLI,
  lookConDono,
  lookIniziale,
  normalizzaLook,
  prossimoOrecchini,
} from "@/components/avatar";

describe("tagli nuovi", () => {
  it("i 10 tagli nuovi stanno in coda, dopo i premi (i numeri salvati non si spostano)", () => {
    expect(NOMI_CAPELLI).toHaveLength(26);
    expect(NOMI_CAPELLI[CAPELLI_BIGODINI]).toBe("Bigodini");
    expect(NOMI_CAPELLI.slice(16)).toEqual(["Mullet riccio", "Onde a tendina", "Man bun", "Frangia dritta", "Sfumato", "Pixie riccio", "Shag a tendina", "Lob a onde", "Coda alta", "Due chignon"]);
  });
  it("sono per tutti: non sono doni", () => {
    for (let i = 16; i < 26; i++) expect(PREMI_TAGLI[i]).toBeUndefined();
  });
  it("si possono salvare e rileggere", () => {
    for (let i = 16; i < 26; i++) expect(normalizzaLook({ capelli: i }).capelli).toBe(i);
  });
  it("un numero fuori elenco torna al taglio di partenza", () => {
    expect(normalizzaLook({ capelli: 26 }).capelli).toBe(LOOK_BASE.capelli);
    expect(normalizzaLook({ capelli: -1 }).capelli).toBe(LOOK_BASE.capelli);
  });
  it("il personaggio iniziale non pesca mai un taglio premio o nuovo non scelto", () => {
    for (const seme of ["a", "Giulia", "Marco", "zzz", "123"]) expect(lookIniziale(seme).capelli).toBeLessThan(12);
  });
});

describe("baffo performativo", () => {
  it("è l'ultima barba, per tutti (non è un dono)", () => {
    expect(NOMI_BARBA[BARBA_PERFORMATIVO]).toBe("Baffo performativo");
    expect(normalizzaLook({ barba: BARBA_PERFORMATIVO }).barba).toBe(BARBA_PERFORMATIVO);
    expect(normalizzaLook({ barba: BARBA_PERFORMATIVO + 1 }).barba).toBe(0);
  });
});

describe("maglione di Natale e lupetto", () => {
  it("il dono 'palline' ora è il maglione di Natale (stesso numero e stesso dono: i personaggi già salvati restano validi)", () => {
    expect(MAGLIONE_NATALE).toBe(8);
    expect(PREMI_MAGLIONI[MAGLIONE_NATALE]).toBe("palline");
    expect(lookConDono(LOOK_BASE, "palline").maglione).toBe(MAGLIONE_NATALE);
    expect(MAGLIONI[MAGLIONE_NATALE]).toBe("#ece3cc"); // panna: è il fondo del maglione nordico
  });
  it("il lupetto si chiama 'da restituire'", () => {
    expect(ACCESSORI.find((a) => a.id === "sciarpa")?.nome).toBe("Lupetto grigio da restituire");
  });
});

describe("accessori per il viso", () => {
  it("di base non c'è niente", () => {
    const l = normalizzaLook({});
    expect(l.orecchini).toBe(0);
    expect(l.girocollo).toBe(false);
    expect(l.stellina).toBe(false);
  });
  it("si salvano e si rileggono", () => {
    const l = normalizzaLook({ orecchini: 3, girocollo: true, stellina: true });
    expect([l.orecchini, l.girocollo, l.stellina]).toEqual([3, true, true]);
  });
  it("valori strani vengono ignorati", () => {
    const l = normalizzaLook({ orecchini: 4, girocollo: "sì", stellina: 1 });
    expect([l.orecchini, l.girocollo, l.stellina]).toEqual([0, false, false]);
    expect(normalizzaLook({ orecchini: -1 }).orecchini).toBe(0);
  });
  it("gli orecchini hanno un solo tasto: uno → l'altro → tutti e due → niente", () => {
    expect(NOMI_ORECCHINI).toHaveLength(4);
    let stato = 0;
    const giro = [1, 2, 3, 0].map(() => (stato = prossimoOrecchini(stato)));
    expect(giro).toEqual([1, 2, 3, 0]);
  });
  it("non sono doni: non entrano nella lista accessori sbloccabili", () => {
    expect(ACCESSORI.some((a) => /orecchin|girocollo|stellina/i.test(a.id))).toBe(false);
  });
});
