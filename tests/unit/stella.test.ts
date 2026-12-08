import { describe, expect, it } from "vitest";
import { abbastanzaVicino, annuncioStella, avanzamento, faseIniziale, misuraStella, PAUSA_FRASE, PAUSA_SUSPANCE, type Stella } from "../../lib/stella";

const base: Stella = { pronta: true, member_id: "m1", somma: 100, scena_secondi: null, messa: false };

describe("stella luminosa: in che fase parte la pagina", () => {
  it("senza stella pronta non c'è niente", () => {
    expect(faseIniziale(null, true)).toBe("nascosta");
    expect(faseIniziale({ ...base, pronta: false }, true)).toBe("nascosta");
  });
  it("già appesa: sta sull'albero e basta", () => {
    expect(faseIniziale({ ...base, messa: true, scena_secondi: 500 }, false)).toBe("posata");
  });
  it("nessuno aspetta gli altri: chi non l'ha ancora vista vede l'introduzione, poi la stella aspetta in basso", () => {
    expect(faseIniziale(base, false)).toBe("intro");
    expect(faseIniziale({ ...base, scena_secondi: 500 }, false)).toBe("intro");
    expect(faseIniziale(base, true)).toBe("annuncio");
  });
  it("le pause tra i testi sul verde: 5 secondi e poi 3", () => {
    expect(PAUSA_FRASE).toBe(5);
    expect(PAUSA_SUSPANCE).toBe(3);
  });
});

describe("stella luminosa: trascinamento", () => {
  it("si rimpicciolisce man mano che si avvicina alla cima", () => {
    expect(avanzamento(400, 400)).toBe(0);
    expect(avanzamento(200, 400)).toBe(0.5);
    expect(avanzamento(0, 400)).toBe(1);
    expect(avanzamento(900, 400)).toBe(0); // più lontano della partenza: resta grande
    expect(avanzamento(10, 0)).toBe(1);
  });
  it("la misura va da grande a quella sull'albero, senza salti", () => {
    expect(misuraStella(180, 40, 0)).toBe(180);
    expect(misuraStella(180, 40, 1)).toBe(40);
    expect(misuraStella(180, 40, 0.5)).toBe(110);
  });
  it("si appende solo se la lasci vicino alla cima", () => {
    expect(abbastanzaVicino(30)).toBe(true);
    expect(abbastanzaVicino(80)).toBe(true);
    expect(abbastanzaVicino(81)).toBe(false);
  });
});

describe("stella luminosa: testi", () => {
  it("il testo sotto la stella parla di portarla in cima", () => {
    expect(annuncioStella("Marzia")).toBe("Marzia deve portare la stella fino in cima");
  });
});
