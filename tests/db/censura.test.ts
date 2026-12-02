import { describe, expect, it } from "vitest";
import { come } from "./aiuti";

// Regola ferrea anti-spoiler: i nomi dei partecipanti diventano asterischi (CLAUDE.md, punto 10bis).
const NOMI = ["Giulia Rossi", "Luna", "Ale"];
const censura = (testo: string, nomi: string[] = NOMI) => {
  const r = come(null, `select public.prova_censura(array[${nomi.map((n) => `'${n}'`).join(",")}]::text[], '${testo.replace(/'/g, "''")}')`);
  expect(r.ok, r.err).toBe(true);
  return r.out;
};

describe("censura dei nomi: cosa viene coperto", () => {
  it("il nome, in qualunque posizione, e il resto del testo resta uguale", () => {
    expect(censura("ciao Giulia come stai")).toBe("ciao ****** come stai");
    expect(censura("Giulia")).toBe("******");
    expect(censura("ho visto Luna ieri")).toBe("ho visto **** ieri");
  });
  it("sia il nome sia il cognome", () => {
    expect(censura("ciao giulia rossi")).toBe("ciao ****** *****");
    expect(censura("Rossi")).toBe("*****");
  });
  it("maiuscole e minuscole", () => {
    expect(censura("GIULIA")).toBe("******");
    expect(censura("gIuLiA")).toBe("******");
  });
  it("accenti", () => {
    expect(censura("giùlia")).toBe("******");
    expect(censura("GIÙLIA")).toBe("******");
  });
  it("cifre e simboli al posto delle lettere (leet)", () => {
    expect(censura("g1ul1a")).toBe("******");
    expect(censura("G1ULI4")).toBe("******");
  });
  it("lettere doppie", () => expect(censura("giuulia")).toBe("*******"));
  it("puntini, spazi e trattini tra le lettere", () => {
    expect(censura("g.i.u.l.i.a")).toBe("*.*.*.*.*.*");
    expect(censura("g i u l i a")).toBe("* * * * * *");
  });
  it("nome spezzato in due", () => expect(censura("giu lia")).toBe("*** ***"));
  it("un asterisco al posto di una lettera", () => expect(censura("g*ulia")).toBe("******"));
  it("due lettere scambiate di posto", () => expect(censura("giulai")).toBe("******"));
  it("nome seguito da punteggiatura", () => expect(censura("Giulia!!!")).toBe("******!!!"));
  it("nome di 3 lettere scritto uguale", () => {
    expect(censura("ciao Ale")).toBe("ciao ***");
    expect(censura("ciao ale")).toBe("ciao ***");
  });
  it("la lunghezza del testo non cambia mai (un asterisco per lettera)", () => {
    for (const t of ["Giulia", "g.i.u.l.i.a", "ciao GIÙLIA e Luna!", "g1ul1a rossi"]) expect(censura(t).length).toBe(t.length);
  });
});

describe("censura dei nomi: cosa NON viene coperto", () => {
  it("un testo senza nomi resta identico", () => {
    expect(censura("buon Natale a tutti")).toBe("buon Natale a tutti");
    expect(censura("ciao 🎄 ❤️")).toBe("ciao 🎄 ❤️");
  });
  it("parole che solo assomigliano a un nome: giulietta, Giulio", () => {
    expect(censura("giulietta")).toBe("giulietta");
    expect(censura("ciao Giulio")).toBe("ciao Giulio");
  });
  it("parole comuni vicine ai nomi: mare, rosso, alex", () => {
    expect(censura("mare")).toBe("mare");
    expect(censura("rosso")).toBe("rosso");
    expect(censura("alex")).toBe("alex");
  });
  it("con nessun nome nel gruppo non copre niente", () => {
    expect(censura("ciao Giulia", [])).toBe("ciao Giulia");
  });
  it("i nomi di 1-2 lettere non contano", () => {
    expect(censura("ciao Al", ["Al"])).toBe("ciao Al");
  });
});

describe("censura dei nomi: limiti di sicurezza", () => {
  it("testo vuoto → niente da fare", () => expect(censura("")).toBe(""));
  it("oltre 500 caratteri non viene elaborato (restituisce null)", () => {
    expect(censura("a".repeat(501))).toBe("");
    expect(censura("a".repeat(500))).toBe("a".repeat(500));
  });
  it("oltre 20 nomi non viene elaborato (restituisce null)", () => {
    const molti = Array.from({ length: 21 }, (_, i) => `Nome${String.fromCharCode(97 + i)}`);
    expect(censura("ciao", molti)).toBe("");
    expect(censura("ciao", molti.slice(0, 20))).toBe("ciao");
  });
  it("le virgolette nel testo non rompono niente", () => {
    expect(censura("l'amico di Giulia")).toBe("l'amico di ******");
  });
});
