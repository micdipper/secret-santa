import { describe, expect, it } from "vitest";
import { CORPO, LARGHEZZA_TESTO_MAX, STOFFE, STOFFE_PERSONALIZZABILI, impagina, larghezzaTesto, righeDa } from "@/lib/parole";

describe("larghezzaTesto (toppe-parola)", () => {
  it("testo vuoto → 0", () => expect(larghezzaTesto("", 32)).toBe(0));
  it("somma le larghezze delle lettere misurate, per il corpo", () => {
    expect(larghezzaTesto("a", 100)).toBeCloseTo(67, 5);
    expect(larghezzaTesto("ab", 100)).toBeCloseTo(139, 5);
  });
  it("cresce in proporzione al corpo", () => expect(larghezzaTesto("Natale", 64)).toBeCloseTo(larghezzaTesto("Natale", 32) * 2, 5));
  it("maiuscole e minuscole hanno larghezze diverse (la M è più larga della i)", () => expect(larghezzaTesto("M", 10)).toBeGreaterThan(larghezzaTesto("i", 10)));
  it("un'emoji vale 1,2 em e un carattere sconosciuto 0,75 em", () => {
    expect(larghezzaTesto("🎄", 100)).toBeCloseTo(120, 5);
    expect(larghezzaTesto("§", 100)).toBeCloseTo(75, 5);
  });
  it("conta un'emoji composta da più codici come caratteri interi, senza spezzarla a metà", () => {
    expect(larghezzaTesto("🎄", 10)).toBeGreaterThan(0);
    expect(Number.isFinite(larghezzaTesto("👨‍👩‍👧", 10))).toBe(true);
  });
});

describe("impagina: dimensioni della toppa-parola", () => {
  it("una riga corta: toppa piccola, con la larghezza minima e altezza minima di 80", () => {
    const p = impagina(righeDa("Ciao"));
    expect(p.w).toBeGreaterThanOrEqual(110);
    expect(p.h).toBeGreaterThanOrEqual(80);
    expect(p.corpo).toBe(CORPO);
    expect(p.righe).toHaveLength(1);
  });
  it("la toppa cresce con la parola", () => {
    expect(impagina(righeDa("Buon Natale a tutti")).w).toBeGreaterThan(impagina(righeDa("Ciao")).w);
  });
  it("più righe → toppa più alta, righe una sotto l'altra in ordine", () => {
    const una = impagina(righeDa("uno"));
    const tre = impagina(righeDa("uno\ndue\ntre"));
    expect(tre.h).toBeGreaterThan(una.h);
    expect(tre.righe.map((r) => r.testo)).toEqual(["uno", "due", "tre"]);
    expect(tre.righe[0].y).toBeLessThan(tre.righe[1].y);
    expect(tre.righe[1].y).toBeLessThan(tre.righe[2].y);
  });
  it("un testo troppo lungo si rimpicciolisce e non esce mai dal bordo", () => {
    const p = impagina(righeDa("Una frase davvero molto lunga che non ci starebbe mai"));
    expect(p.corpo).toBeLessThan(CORPO);
    for (const r of p.righe) expect(r.larghezza).toBeLessThanOrEqual(LARGHEZZA_TESTO_MAX + 0.001);
  });
  it("il corpo è uno solo per tutte le righe normali, deciso dalla più lunga", () => {
    const p = impagina(righeDa("corta\nUna riga lunghissima per forzare la riduzione del corpo"));
    expect(new Set(p.righe.map((r) => r.corpo)).size).toBe(1);
  });
  it("le righe piccole hanno un corpo più piccolo di quelle normali", () => {
    const p = impagina([{ testo: "Titolo" }, { testo: "nota", piccola: true }]);
    expect(p.righe[1].corpo).toBeLessThan(p.righe[0].corpo);
  });
  it("l'icona aggiunge spazio alla riga", () => {
    const senza = impagina([{ testo: "Ciao" }]).righe[0].larghezza;
    const con = impagina([{ testo: "Ciao", icona: "cuore" }]).righe[0].larghezza;
    expect(con).toBeGreaterThan(senza);
  });
  it("il raggio degli angoli non supera 38 né metà dell'altezza", () => {
    for (const t of ["a", "a\nb\nc\nd\ne"]) {
      const p = impagina(righeDa(t));
      expect(p.raggio).toBeLessThanOrEqual(38);
      expect(p.raggio).toBeLessThanOrEqual(p.h / 2);
    }
  });
  it("nessun valore è NaN o infinito, nemmeno con testo vuoto o senza righe normali", () => {
    for (const righe of [righeDa(""), [{ testo: "solo piccola", piccola: true }], righeDa("   ")]) {
      const p = impagina(righe);
      for (const n of [p.w, p.h, p.raggio, p.corpo, ...p.righe.flatMap((r) => [r.y, r.corpo, r.larghezza])]) expect(Number.isFinite(n)).toBe(true);
    }
  });
  it("le righe stanno tutte dentro la toppa", () => {
    const p = impagina(righeDa("uno\ndue\ntre\nquattro"));
    for (const r of p.righe) {
      expect(r.y).toBeGreaterThan(0);
      expect(r.y).toBeLessThan(p.h);
    }
  });
});

describe("righeDa", () => {
  it("una riga per ogni a-capo", () => expect(righeDa("a\nb\nc").map((r) => r.testo)).toEqual(["a", "b", "c"]));
  it("testo vuoto → una riga vuota", () => expect(righeDa("").map((r) => r.testo)).toEqual([""]));
});

describe("stoffe", () => {
  it("le stoffe personalizzabili esistono tutte nell'elenco delle stoffe", () => {
    for (const s of STOFFE_PERSONALIZZABILI) expect(STOFFE).toHaveProperty(s);
  });
});
