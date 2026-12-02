import { describe, expect, it } from "vitest";
import { BYTE_MASSIMI_PASSWORD, LUNGHEZZA_MINIMA_PASSWORD, erroreNuovaPassword, nuovaEmailFinta } from "@/lib/accesso";

describe("erroreNuovaPassword (vuoto = la password va bene)", () => {
  it("accetta 8 caratteri esatti", () => expect(erroreNuovaPassword("12345678")).toBe(""));
  it("accetta password più lunghe, con simboli e spazi", () => expect(erroreNuovaPassword("a b!c d?e f")).toBe(""));
  it("rifiuta 7 caratteri con un messaggio chiaro", () => expect(erroreNuovaPassword("1234567")).toBe("La password deve avere almeno 8 caratteri."));
  it("rifiuta la stringa vuota", () => expect(erroreNuovaPassword("")).toContain("almeno 8"));
  it("accetta esattamente 72 byte", () => expect(erroreNuovaPassword("x".repeat(72))).toBe(""));
  it("rifiuta più di 72 byte", () => expect(erroreNuovaPassword("x".repeat(73))).toContain("troppo lunga"));
  it("il limite è sui byte, non sui caratteri: 25 emoji (100 byte) sono troppe", () => {
    expect(erroreNuovaPassword("🎄".repeat(25))).toContain("troppo lunga");
    expect(erroreNuovaPassword("🎄".repeat(18))).toBe(""); // 72 byte
  });
  it("i limiti sono quelli del brief e del sistema di accesso", () => {
    expect(LUNGHEZZA_MINIMA_PASSWORD).toBe(8);
    expect(BYTE_MASSIMI_PASSWORD).toBe(72);
  });
});

describe("nuovaEmailFinta", () => {
  it("ha il dominio finto del sito", () => expect(nuovaEmailFinta()).toMatch(/^[0-9a-f-]{36}@users\.secretsanta\.local$/));
  it("non si ripete mai", () => {
    const viste = new Set(Array.from({ length: 200 }, nuovaEmailFinta));
    expect(viste.size).toBe(200);
  });
});
