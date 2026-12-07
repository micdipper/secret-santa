import { describe, expect, it } from "vitest";
import { motivoStella, righe, titoloStella } from "../../lib/stella";

describe("stella luminosa: testi", () => {
  it("col nome dice a chi va; senza nome è di tutti", () => {
    expect(titoloStella("Marzia")).toBe("La stella luminosa va a Marzia!");
    expect(titoloStella(null)).toBe("La stella luminosa è di tutti!");
    expect(motivoStella("Marzia")).toContain("tutti i giochi");
    expect(motivoStella(null)).toContain("tutto il gruppo");
  });
  it("righe: spezza senza superare il massimo e non perde parole", () => {
    const r = righe("La stella luminosa va a Marzia!", 14);
    expect(r).toEqual(["La stella", "luminosa va a", "Marzia!"]);
    expect(r.every((x) => x.length <= 14)).toBe(true);
  });
  it("righe: una parola più lunga del massimo resta intera e il testo vuoto non dà righe", () => {
    expect(righe("Supercalifragilistichespiralidoso ok", 10)).toEqual(["Supercalifragilistichespiralidoso", "ok"]);
    expect(righe("   ", 10)).toEqual([]);
  });
});
