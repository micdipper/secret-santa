import { describe, expect, it } from "vitest";
import { GIOCHI, GIOCHI_NUOVI } from "../../lib/giochi/elenco";
import { NOMI_DONI_PERSONAGGIO, PREMI_POSIZIONE } from "../../lib/giochi/probabilita";

describe("«Come ottenere i doni»", () => {
  it("per ogni posizione le percentuali fanno 100", () => {
    for (const p of PREMI_POSIZIONE) expect(p.righe.reduce((s, r) => s + r.perc, 0), p.posizione).toBe(100);
  });
  it("le posizioni sono 1°, 2°, 3° e dal 4° in poi, con le annaffiate bonus 3, 2, 1, 0", () => {
    expect(PREMI_POSIZIONE.map((p) => p.bonus)).toEqual([3, 2, 1, 0]);
  });
  it("i doni del personaggio sono tutti e 25, senza ripetizioni e in ordine alfabetico (non si capisce da quale gioco arrivano)", () => {
    expect(NOMI_DONI_PERSONAGGIO).toHaveLength(25);
    expect(new Set(NOMI_DONI_PERSONAGGIO).size).toBe(25);
    expect(NOMI_DONI_PERSONAGGIO).toEqual([...NOMI_DONI_PERSONAGGIO].sort((a, b) => a.localeCompare(b, "it")));
    expect(NOMI_DONI_PERSONAGGIO).not.toEqual([...GIOCHI, ...GIOCHI_NUOVI].map((g) => g.nomePremio)); // non nell'ordine dei giorni
  });
});
