import { describe, expect, it } from "vitest";
import { abbastanzaVicino, annuncioStella, avanzamento, faseIniziale, misuraStella, attesaStella, contoAllaRovescia, contoBreve, PAUSA_FRASE, PAUSA_SUSPANCE, quandoStella, type Stella } from "../../lib/stella";

const base: Stella = { pronta: true, member_id: "m1", somma: 100, scena_secondi: null, messa: false, sblocca_tra: 0 };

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

describe("stella luminosa: conto alla rovescia", () => {
  it("con i secondi per la scena", () => {
    expect(contoAllaRovescia(0)).toBe("00:00:00");
    expect(contoAllaRovescia(3723)).toBe("01:02:03");
    expect(contoAllaRovescia(18 * 3600 + 5)).toBe("18:00:05");
    expect(contoAllaRovescia(-5)).toBe("00:00:00");
  });
  it("senza secondi per la scheda, sempre arrotondato per eccesso", () => {
    expect(contoBreve(30)).toBe("1 min");
    expect(contoBreve(61)).toBe("2 min");
    expect(contoBreve(3600)).toBe("1 h 0 min");
    expect(contoBreve(5 * 3600 + 12 * 60)).toBe("5 h 12 min");
    expect(contoBreve(30 * 3600)).toBe("1 g 6 h");
  });
  it("dice oggi, domani o la data, sempre alle 18 ora italiana", () => {
    const adesso = new Date("2026-12-08T10:00:00Z"); // 11:00 a Roma
    expect(quandoStella(new Date("2026-12-08T17:00:00Z"), adesso)).toBe("oggi alle 18");
    expect(quandoStella(new Date("2026-12-09T17:00:00Z"), adesso)).toBe("domani alle 18");
    expect(quandoStella(new Date("2026-12-12T17:00:00Z"), adesso)).toBe("il 12 dicembre alle 18");
    expect(attesaStella("Marzia", "domani alle 18")).toBe("Marzia potrà mettere la stella domani alle 18");
  });
});
