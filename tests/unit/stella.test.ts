import { describe, expect, it } from "vitest";
import { abbastanzaVicino, annuncioStella, avanzamento, faseIniziale, misuraStella, SECONDI_INTRO, tuttiSullAlbero, type Stella } from "../../lib/stella";

const base: Stella = { pronta: true, member_id: "m1", somma: 100, scena_secondi: null, messa: false };

describe("stella luminosa: in che fase parte la pagina", () => {
  it("senza stella pronta non c'è niente", () => {
    expect(faseIniziale(null, true)).toBe("nascosta");
    expect(faseIniziale({ ...base, pronta: false }, true)).toBe("nascosta");
  });
  it("già appesa: sta sull'albero e basta", () => {
    expect(faseIniziale({ ...base, messa: true, scena_secondi: 500 }, false)).toBe("posata");
  });
  it("scena non ancora partita: sala d'attesa finché non ci sono tutti, poi parte", () => {
    expect(faseIniziale(base, false)).toBe("sala");
    expect(faseIniziale(base, true)).toBe("intro");
  });
  it("scena appena partita: si vede dall'inizio; passata da un po': solo la stella da portare in cima", () => {
    expect(faseIniziale({ ...base, scena_secondi: 2 }, false)).toBe("intro");
    expect(faseIniziale({ ...base, scena_secondi: SECONDI_INTRO + 1 }, false)).toBe("annuncio");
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

describe("stella luminosa: testi e presenti", () => {
  it("l'annuncio ha il nome della persona", () => {
    expect(annuncioStella("Marzia")).toBe("Marzia deve portare la stella fino in cima");
  });
  it("la scena parte solo con tutti sull'albero", () => {
    expect(tuttiSullAlbero(["a", "b", "c"], ["c", "a", "b"])).toBe(true);
    expect(tuttiSullAlbero(["a", "b", "c"], ["a", "b"])).toBe(false);
    expect(tuttiSullAlbero([], ["a"])).toBe(false);
    expect(tuttiSullAlbero(["a"], ["a", "estraneo"])).toBe(true);
  });
});
