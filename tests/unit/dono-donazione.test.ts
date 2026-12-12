import { describe, expect, it } from "vitest";
import { chiaveDonoVisto, mascheraOro } from "@/components/dono-donazione";

describe("pop-up del dono: transizione feltro → oro", () => {
  it("parte tutta feltro: nessun punto di oro visibile", () => {
    expect(mascheraOro(0)).toBe("linear-gradient(to top right, #000 -30%, transparent 0%)");
  });
  it("sale in diagonale dal basso a sinistra verso l'alto a destra", () => {
    expect(mascheraOro(60)).toContain("to top right");
  });
  it("a fine corsa il bordo morbido è già fuori e tutto è oro", () => {
    expect(mascheraOro(130)).toBe("linear-gradient(to top right, #000 100%, transparent 130%)");
  });
  it("si ricorda per posto nel gruppo, non per telefono", () => {
    expect(chiaveDonoVisto("a")).not.toBe(chiaveDonoVisto("b"));
  });
});

describe("sfondo oro come dono del guardaroba", () => {
  it("è tra i doni e si chiama sfondo oro olografico", async () => {
    const { ACCESSORI, SFONDO_ORO } = await import("@/components/avatar");
    expect(ACCESSORI.find((a) => a.id === SFONDO_ORO)?.nome).toBe("Sfondo oro olografico");
  });
  it("normalizzaLook lo tiene (così arriva in post, chat e classifiche) e non è esclusivo con gli altri accessori", async () => {
    const { normalizzaLook, SFONDO_ORO } = await import("@/components/avatar");
    const l = normalizzaLook({ accessori: [SFONDO_ORO, "cowboy", "occhiali"] });
    expect(l.accessori).toEqual([SFONDO_ORO, "cowboy", "occhiali"]);
  });
});
