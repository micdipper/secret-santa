import { describe, expect, it } from "vitest";
import { DOMANDE_PREDEFINITE, PROFILI, SLOT, TOTEM_PREDEFINITI, descrizioneDi, profiloDa, type Punti } from "@/lib/totem";

describe("profiloDa (stessa regola della funzione submit_quiz nel database)", () => {
  it("impegno > 0 ed esigenza < 0", () => expect(profiloDa(3, -2)).toBe("IMPEGNO_ALTO_RICEVE_TUTTO"));
  it("impegno > 0 ed esigenza > 0", () => expect(profiloDa(1, 5)).toBe("IMPEGNO_ALTO_ESIGENTE"));
  it("impegno < 0 ed esigenza < 0", () => expect(profiloDa(-1, -1)).toBe("IMPEGNO_BASSO_RICEVE_TUTTO"));
  it("impegno < 0 ed esigenza > 0", () => expect(profiloDa(-6, 2)).toBe("IMPEGNO_BASSO_ESIGENTE"));
  it("impegno = 0 → bonus", () => expect(profiloDa(0, 4)).toBe("BONUS"));
  it("esigenza = 0 → bonus", () => expect(profiloDa(-4, 0)).toBe("BONUS"));
  it("entrambi 0 → bonus", () => expect(profiloDa(0, 0)).toBe("BONUS"));
  it("restituisce sempre uno dei 5 profili fissi", () => {
    for (let i = -6; i <= 6; i++) for (let e = -6; e <= 6; e++) expect(PROFILI).toContain(profiloDa(i, e));
  });
});

describe("contenuto predefinito del sondaggio", () => {
  it("ci sono 5 profili fissi, ciascuno con nome e descrizione", () => {
    expect(PROFILI).toHaveLength(5);
    for (const p of PROFILI) {
      expect(TOTEM_PREDEFINITI[p].nome.length).toBeGreaterThan(0);
      expect(TOTEM_PREDEFINITI[p].descrizione.length).toBeGreaterThan(0);
    }
  });
  it("6 domande: 3 per parametro, alternate come da brief", () => {
    expect(DOMANDE_PREDEFINITE.map((d) => d.parametro)).toEqual(["impegno", "esigenza", "impegno", "esigenza", "impegno", "esigenza"]);
  });
  it("ogni domanda ha esattamente le 4 risposte con punti +2, +1, −1, −2 e nessuna vuota", () => {
    for (const d of DOMANDE_PREDEFINITE) {
      expect(Object.keys(d.risposte).sort()).toEqual(["-1", "-2", "1", "2"]);
      for (const k of Object.keys(d.risposte) as Punti[]) expect(d.risposte[k].trim()).not.toBe("");
    }
  });
  it("gli slot fissi sono i 4 punteggi permessi", () => {
    expect(SLOT.map((s) => s.punti).sort()).toEqual(["-1", "-2", "1", "2"]);
  });
  it("estremi del punteggio: tutte le risposte +2 e tutte −2 danno profili coerenti", () => {
    expect(profiloDa(6, 6)).toBe("IMPEGNO_ALTO_ESIGENTE");
    expect(profiloDa(-6, -6)).toBe("IMPEGNO_BASSO_RICEVE_TUTTO");
  });
});

describe("descrizioneDi", () => {
  it("usa quella dell'organizzatore se c'è", () => expect(descrizioneDi({ profilo: "BONUS", descrizione: "mia" })).toBe("mia"));
  it("ripiega sulla predefinita se è null", () => {
    expect(descrizioneDi({ profilo: "BONUS", descrizione: null })).toBe(TOTEM_PREDEFINITI.BONUS.descrizione);
  });
  it("ripiega sulla predefinita se è vuota", () => {
    expect(descrizioneDi({ profilo: "BONUS", descrizione: "" })).toBe(TOTEM_PREDEFINITI.BONUS.descrizione);
  });
});
