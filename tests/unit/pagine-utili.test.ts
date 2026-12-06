import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { avantiValido, indirizzoCodice } from "@/lib/codice-recupero";
import { conteggi, dataLunga, mese, numero, settimana } from "@/lib/disponibilita";
import { GIORNI_MINIMI_GIOCHI, GIORNO, NUMERO_GIOCHI, aperturaCalendario, benvenutoVisto, giorniAlloScambio, regaliScartati, segnaBenvenuto, segnaScartato } from "@/lib/giochi/avvento";
import { durataBreve, giornoGioco, scartoDa, statoDa } from "@/lib/giochi/ora";
import { AVVISO_POSTI_SOTTO, gruppoAlCompleto, leggiPosti } from "@/lib/posti";
import { FILI, NOMI_FILI, VUOTO } from "@/lib/ricamo";
import { NOVITA_SITO } from "@/lib/novita-sito";
import { MAX_FOTO_BACHECA, MAX_KB, PROFILO_BACHECA, PROFILO_FEED, PROFILO_FRANCOBOLLO } from "@/lib/foto";
import type { SupabaseClient } from "@supabase/supabase-js";

describe("codice di recupero: indirizzi", () => {
  it("la pagina del codice, con e senza 'avanti'", () => {
    expect(indirizzoCodice("g1")).toBe("/gruppo/g1/sicurezza?nuovo=1");
    expect(indirizzoCodice("g1", "/gruppo/g1/bacheca")).toBe("/gruppo/g1/sicurezza?nuovo=1&avanti=%2Fgruppo%2Fg1%2Fbacheca");
  });
  it("'avanti' si codifica: nessun carattere speciale rompe l'indirizzo", () => {
    expect(indirizzoCodice("g1", "/gruppo/g1/a?b=1&c=2")).toContain("avanti=%2Fgruppo%2Fg1%2Fa%3Fb%3D1%26c%3D2");
  });
  it("avantiValido accetta solo pagine dello stesso gruppo", () => {
    expect(avantiValido("g1", "/gruppo/g1")).toBe("/gruppo/g1");
    expect(avantiValido("g1", "/gruppo/g1/bacheca")).toBe("/gruppo/g1/bacheca");
  });
  it("avantiValido rifiuta indirizzi esterni e altri gruppi, tornando alla pagina del gruppo", () => {
    for (const cattivo of ["https://evil.example/", "//evil.example/", "javascript:alert(1)", "/gruppo/g2", "/gruppo/g2/bacheca", "/gruppo/g10", "/gruppo/g1evil", "/altro", "", "gruppo/g1"]) {
      expect(avantiValido("g1", cattivo), cattivo).toBe("/gruppo/g1");
    }
  });
});

describe("disponibilità: date e conteggi", () => {
  it("le date sono in italiano e non scivolano di giorno per il fuso", () => {
    expect(dataLunga("2026-12-25")).toBe("venerdì 25 dicembre");
    expect(settimana("2026-12-25")).toBe("ven");
    expect(numero("2026-12-25")).toBe("25");
    expect(mese("2026-12-25")).toBe("dic");
    expect(dataLunga("2027-01-01")).toBe("venerdì 1 gennaio");
  });
  it("conteggi: quante persone per giorno e qual è il più probabile", () => {
    const r = conteggi(["2026-12-20", "2026-12-21", "2026-12-22"], { a: ["2026-12-20", "2026-12-21"], b: ["2026-12-21"], c: ["2026-12-21", "2026-12-22"] });
    expect(r.chi["2026-12-21"]).toEqual(["a", "b", "c"]);
    expect(r.max).toBe(3);
    expect(r.migliori).toEqual(["2026-12-21"]);
  });
  it("a pari merito i giorni migliori sono tutti quelli con lo stesso massimo", () => {
    const r = conteggi(["d1", "d2", "d3"], { a: ["d1", "d3"], b: ["d1", "d3"], c: ["d2"] });
    expect(r.max).toBe(2);
    expect(r.migliori).toEqual(["d1", "d3"]);
  });
  it("se nessuno ha risposto non c'è nessun giorno migliore", () => {
    expect(conteggi(["d1", "d2"], {})).toEqual({ chi: { d1: [], d2: [] }, max: 0, migliori: [] });
    expect(conteggi(["d1"], { a: [] }).migliori).toEqual([]);
  });
  it("senza giorni proposti non rompe niente", () => expect(conteggi([], { a: ["x"] })).toEqual({ chi: {}, max: 0, migliori: [] }));
  it("i giorni scelti ma non proposti non contano", () => expect(conteggi(["d1"], { a: ["d9"] }).max).toBe(0));
});

describe("mini giochi: calendario e orologio", () => {
  let memoria: Map<string, string>;
  beforeEach(() => {
    memoria = new Map();
    vi.stubGlobal("localStorage", { getItem: (k: string) => memoria.get(k) ?? null, setItem: (k: string, v: string) => void memoria.set(k, v) });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("25 giochi, e servono 26 giorni da oggi allo scambio per averli (come nel database)", () => {
    expect(NUMERO_GIOCHI).toBe(25);
    expect(GIORNI_MINIMI_GIOCHI).toBe(26);
  });
  it("il calendario si apre un giorno prima del gioco 1", () => expect(aperturaCalendario(10 * GIORNO)).toBe(9 * GIORNO));
  it("giorniAlloScambio arrotonda per eccesso e non va mai sotto zero", () => {
    expect(giorniAlloScambio(5 * GIORNO, 0)).toBe(5);
    expect(giorniAlloScambio(5 * GIORNO, 0.5 * GIORNO)).toBe(5);
    expect(giorniAlloScambio(5 * GIORNO, 4.2 * GIORNO)).toBe(1);
    expect(giorniAlloScambio(5 * GIORNO, 9 * GIORNO)).toBe(0);
  });
  it("i regali scartati si ricordano nel telefono, senza doppioni, per gruppo", () => {
    expect(regaliScartati("g1")).toEqual([]);
    segnaScartato("g1", 2);
    segnaScartato("g1", 2);
    segnaScartato("g1", 4);
    expect(regaliScartati("g1")).toEqual([2, 4]);
    expect(regaliScartati("g2")).toEqual([]);
  });
  it("il benvenuto si vede una volta sola per gruppo", () => {
    expect(benvenutoVisto("g1")).toBe(false);
    segnaBenvenuto("g1");
    expect(benvenutoVisto("g1")).toBe(true);
    expect(benvenutoVisto("g2")).toBe(false);
  });
  it("durataBreve: giorni, ore, minuti e secondi", () => {
    expect(durataBreve(2 * 86400000 + 5 * 3600000)).toBe("2 g 5 h");
    expect(durataBreve(5 * 3600000 + 12 * 60000)).toBe("5 h 12 min");
    expect(durataBreve(12 * 60000 + 5000)).toBe("12:05");
    expect(durataBreve(9000)).toBe("0:09");
    expect(durataBreve(0)).toBe("0:00");
    expect(durataBreve(-5000)).toBe("0:00");
    expect(durataBreve(1)).toBe("0:01"); // arrotonda per eccesso: non mostra mai 0:00 mentre manca ancora qualcosa
  });
  it("statoDa: bloccato prima, aperto dentro, chiuso dopo (l'estremo di chiusura è già chiuso)", () => {
    expect(statoDa(100, 200, 99)).toBe("bloccato");
    expect(statoDa(100, 200, 100)).toBe("aperto");
    expect(statoDa(100, 200, 199)).toBe("aperto");
    expect(statoDa(100, 200, 200)).toBe("chiuso");
  });
  it("scartoDa: differenza tra l'ora del server e quella del telefono", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-20T10:00:00Z"));
    expect(scartoDa("2026-12-20T10:00:05Z")).toBe(5000);
    expect(scartoDa("2026-12-20T09:59:50Z")).toBe(-10000);
  });
  it("giornoGioco: giorno in italiano sul fuso di Roma (non UTC)", () => {
    expect(giornoGioco(new Date("2026-12-21T23:30:00Z").getTime())).toBe("mar 22 dic"); // 23:30 UTC del 21 = 00:30 del 22 a Roma
    expect(giornoGioco(new Date("2026-12-20T12:00:00Z").getTime())).toBe("dom 20 dic");
  });
});

describe("posti", () => {
  it("leggiPosti restituisce i numeri del database, o null se non rispondono", async () => {
    const dati = { posti_liberi: 12, persone_per_gruppo: 50, accessi_pieni: false };
    const ok = { rpc: async () => ({ data: dati }) } as unknown as SupabaseClient;
    const vuoto = { rpc: async () => ({ data: null }) } as unknown as SupabaseClient;
    expect(await leggiPosti(ok)).toEqual(dati);
    expect(await leggiPosti(vuoto)).toBeNull();
  });
  it("messaggio del gruppo al completo, con il numero giusto", () => {
    expect(gruppoAlCompleto(50)).toBe("Il gruppo è al completo: al massimo 50 persone, te compreso.");
  });
  it("il numero di posti si mostra solo quando ne restano meno di 50", () => expect(AVVISO_POSTI_SOTTO).toBe(50));
});

describe("ricamo e foto: costanti", () => {
  it("8 fili, ognuno con colore valido e nome, tutti diversi", () => {
    expect(FILI).toHaveLength(8);
    expect(NOMI_FILI).toHaveLength(FILI.length);
    for (const f of FILI) expect(f).toMatch(/^#[0-9a-f]{6}$/);
    expect(new Set(FILI).size).toBe(8);
    expect(new Set(NOMI_FILI).size).toBe(8);
  });
  it("la cella vuota del ricamo è il puntino, mai un colore", () => expect(VUOTO).toBe("."));
  it("limiti delle foto come da regole di Marzia: 2 foto in bacheca, 50 KB", () => {
    expect(MAX_FOTO_BACHECA).toBe(2);
    expect(MAX_KB).toBe(50);
    for (const p of [PROFILO_BACHECA, PROFILO_FRANCOBOLLO]) expect(p.maxKB).toBeLessThanOrEqual(50);
    expect(PROFILO_FEED.maxKB).toBeLessThanOrEqual(50);
  });
  it("le dimensioni dei profili hanno senso (minimo ≤ massimo)", () => {
    for (const p of [PROFILO_FEED, PROFILO_BACHECA]) expect(p.latoMin).toBeLessThanOrEqual(p.latoMax);
  });
});

describe("novità del sito (pop-up)", () => {
  it("la versione di ogni nota è una data e le più nuove stanno in cima", () => {
    const v = NOVITA_SITO.map((n) => n.versione);
    for (const x of v) expect(x).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect([...v].sort().reverse()).toEqual(v);
    expect(new Set(v).size).toBe(v.length);
  });
  it("ogni voce ha titolo e testo e il testo è brevissimo (una riga)", () => {
    for (const nota of NOVITA_SITO) {
      expect(nota.voci.length).toBeGreaterThan(0);
      for (const voce of nota.voci) {
        expect(voce.titolo.trim()).not.toBe("");
        expect(voce.testo.trim()).not.toBe("");
        expect(voce.testo.length, voce.titolo).toBeLessThanOrEqual(120);
      }
    }
  });
});
