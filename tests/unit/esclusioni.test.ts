import { describe, expect, it } from "vitest";
import { estrazionePossibile, type Esclusione } from "@/components/esclusioni";

// La stessa regola dell'estrazione vera, usata dalla pagina Organizza per avvisare PRIMA di provare.
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const ex = (a: string, b: string, reason: Esclusione["reason"]): Esclusione => ({ member_a: a, member_b: b, reason });

describe("estrazionePossibile (esiste una catena unica che rispetta le esclusioni?)", () => {
  it("senza esclusioni è sempre possibile", () => {
    for (const n of [3, 4, 5, 12]) expect(estrazionePossibile(ids(n), [])).toBe(true);
  });
  it("una coppia ('si amano') non rende impossibile un gruppo di 4", () => {
    expect(estrazionePossibile(ids(4), [ex("p1", "p2", "coppia")])).toBe(true);
  });
  it("tre persone con una sola coppia sono ancora possibili solo in un verso, quindi sì (catena p1→p3→p2→p1?)", () => {
    // p1-p2 vietati nei due versi: catene di 3 = p1→p2→p3→p1 o p1→p3→p2→p1: entrambe toccano p1-p2 → impossibile
    expect(estrazionePossibile(ids(3), [ex("p1", "p2", "coppia")])).toBe(false);
  });
  it("tre persone: 'già regalato' in un solo verso lascia l'altro giro", () => {
    expect(estrazionePossibile(ids(3), [ex("p1", "p2", "anno_scorso")])).toBe(true); // p1→p3→p2→p1
  });
  it("tre persone, tutti i versi vietati tra due coppie: impossibile", () => {
    expect(estrazionePossibile(ids(3), [ex("p1", "p2", "odio"), ex("p1", "p3", "odio")])).toBe(false);
  });
  it("'si odiano' vale nei due versi come 'si amano'", () => {
    expect(estrazionePossibile(ids(3), [ex("p1", "p2", "odio")])).toBe(estrazionePossibile(ids(3), [ex("p1", "p2", "coppia")]));
  });
  it("'già regalato' vale solo nel verso indicato: A→B vietato, B→A no", () => {
    const solo = [ex("p1", "p2", "anno_scorso"), ex("p2", "p3", "anno_scorso"), ex("p3", "p1", "anno_scorso")]; // vieta il giro p1→p2→p3→p1
    expect(estrazionePossibile(ids(3), solo)).toBe(true); // resta il giro opposto
    expect(estrazionePossibile(ids(3), [...solo, ex("p2", "p1", "anno_scorso"), ex("p3", "p2", "anno_scorso"), ex("p1", "p3", "anno_scorso")])).toBe(false);
  });
  it("una persona che non può dare a nessuno rende impossibile tutto", () => {
    expect(estrazionePossibile(ids(4), [ex("p1", "p2", "anno_scorso"), ex("p1", "p3", "anno_scorso"), ex("p1", "p4", "anno_scorso")])).toBe(false);
  });
  it("una persona che non può ricevere da nessuno rende impossibile tutto", () => {
    expect(estrazionePossibile(ids(4), [ex("p2", "p1", "anno_scorso"), ex("p3", "p1", "anno_scorso"), ex("p4", "p1", "anno_scorso")])).toBe(false);
  });
  it("un gruppo grande con tante coppie resta possibile e risponde subito", () => {
    const coppie = [ex("p1", "p2", "coppia"), ex("p3", "p4", "coppia"), ex("p5", "p6", "coppia"), ex("p7", "p8", "coppia"), ex("p9", "p10", "coppia")];
    const inizio = Date.now();
    expect(estrazionePossibile(ids(12), coppie)).toBe(true);
    expect(Date.now() - inizio).toBeLessThan(1000);
  });
  it("è coerente con la regola del database: stesso risultato su tanti casi a caso con 4 persone", () => {
    // tutte le combinazioni di esclusioni 'anno_scorso' tra 4 persone (12 versi): la catena esiste se c'è un giro di 4 senza versi vietati
    const versi: [string, string][] = [];
    for (const a of ids(4)) for (const b of ids(4)) if (a !== b) versi.push([a, b]);
    const giri: string[][] = [];
    const perm = (resto: string[], corrente: string[]) => {
      if (!resto.length) return giri.push(corrente);
      resto.forEach((x, i) => perm([...resto.slice(0, i), ...resto.slice(i + 1)], [...corrente, x]));
    };
    perm(ids(4).slice(1), ["p1"]);
    for (let maschera = 0; maschera < 1 << versi.length; maschera += 37) {
      const vietati = versi.filter((_, i) => maschera & (1 << i));
      const set = new Set(vietati.map(([a, b]) => a + ">" + b));
      const atteso = giri.some((g) => g.every((x, i) => !set.has(x + ">" + g[(i + 1) % 4])));
      expect(estrazionePossibile(ids(4), vietati.map(([a, b]) => ex(a, b, "anno_scorso"))), `maschera ${maschera}`).toBe(atteso);
    }
  });
});
