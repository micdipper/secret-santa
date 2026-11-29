import { describe, expect, it } from "vitest";
import { LUNGHEZZA_MINIMA_PASSWORD, nuovaEmailFinta, passwordValida } from "@/lib/accesso";

describe("passwordValida", () => {
  it("accetta 8 caratteri esatti", () => expect(passwordValida("12345678")).toBe(true));
  it("accetta password più lunghe, con simboli e spazi", () => expect(passwordValida("a b!c d?e f")).toBe(true));
  it("rifiuta 7 caratteri", () => expect(passwordValida("1234567")).toBe(false));
  it("rifiuta la stringa vuota", () => expect(passwordValida("")).toBe(false));
  it("il minimo è 8, come da brief", () => expect(LUNGHEZZA_MINIMA_PASSWORD).toBe(8));
});

describe("nuovaEmailFinta", () => {
  it("ha il dominio finto del sito", () => expect(nuovaEmailFinta()).toMatch(/^[0-9a-f-]{36}@users\.secretsanta\.local$/));
  it("non si ripete mai", () => {
    const viste = new Set(Array.from({ length: 200 }, nuovaEmailFinta));
    expect(viste.size).toBe(200);
  });
});
