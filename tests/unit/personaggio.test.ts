import { describe, expect, it } from "vitest";
import {
  ACCESSORI,
  BARBA_PERFORMATIVO,
  CAPELLI_BIGODINI,
  CAPELLI_HIJAB,
  COLORI_VELO,
  NOMI_VELO,
  ordinaTagli,
  LOOK_BASE,
  MAGLIONE_NATALE,
  MAGLIONI,
  NOMI_BARBA,
  NOMI_CAPELLI,
  NOMI_ORECCHINI,
  PREMI_MAGLIONI,
  PREMI_TAGLI,
  lookConDono,
  lookIniziale,
  normalizzaLook,
  prossimoOrecchini,
} from "@/components/avatar";

describe("tagli nuovi", () => {
  it("i 10 tagli nuovi stanno in coda, dopo i premi (i numeri salvati non si spostano)", () => {
    expect(NOMI_CAPELLI).toHaveLength(27);
    expect(NOMI_CAPELLI[CAPELLI_BIGODINI]).toBe("Bigodini");
    expect(NOMI_CAPELLI.slice(16)).toEqual(["Mullet riccio", "Pompadour", "Man bun", "Frangia dritta", "Sfumato", "Pixie riccio", "Shag a tendina", "Lob a onde", "Coda alta", "Due chignon", "Hijab"]);
  });
  it("sono per tutti: non sono doni", () => {
    for (let i = 16; i < 27; i++) expect(PREMI_TAGLI[i]).toBeUndefined();
  });
  it("si possono salvare e rileggere", () => {
    for (let i = 16; i < 27; i++) expect(normalizzaLook({ capelli: i }).capelli).toBe(i);
  });
  it("un numero fuori elenco torna al taglio di partenza", () => {
    expect(normalizzaLook({ capelli: 27 }).capelli).toBe(LOOK_BASE.capelli);
    expect(normalizzaLook({ capelli: -1 }).capelli).toBe(LOOK_BASE.capelli);
  });
  it("il personaggio iniziale non pesca mai un taglio premio o nuovo non scelto", () => {
    for (const seme of ["a", "Giulia", "Marco", "zzz", "123"]) expect(lookIniziale(seme).capelli).toBeLessThan(12);
  });
});

describe("hijab", () => {
  it("è l'ultimo taglio, per tutti, e ha un colore del velo per ogni nome", () => {
    expect(NOMI_CAPELLI[CAPELLI_HIJAB]).toBe("Hijab");
    expect(CAPELLI_HIJAB).toBe(NOMI_CAPELLI.length - 1);
    expect(NOMI_VELO).toHaveLength(COLORI_VELO.length);
  });
  it("niente velo nero: i colori sono quelli della palette", () => {
    expect(COLORI_VELO).not.toContain("#3a3d40");
    expect(COLORI_VELO).toEqual(["#e5481e", "#2c4a32", "#e9a81c", "#f4a9c4", "#24304a", "#7d3c5a"]);
  });
  it("nell'editor sta in mezzo agli altri tagli, i premi restano in fondo; il numero salvato non cambia", () => {
    const voci = NOMI_CAPELLI.map((v, i) => ({ v, i })).filter(({ i }) => !PREMI_TAGLI[i] || i === 12);
    const ordine = ordinaTagli(voci).map((t) => t.i);
    const pos = ordine.indexOf(CAPELLI_HIJAB);
    expect(pos).toBeGreaterThan(3);
    expect(pos).toBeLessThan(ordine.length - 4);
    expect(ordine[ordine.length - 1]).toBe(12);
    expect([...ordine].sort((a, b) => a - b)).toEqual(voci.map((t) => t.i).sort((a, b) => a - b));
    expect(CAPELLI_HIJAB).toBe(26);
  });
  it("il colore del velo si salva e si rilegge; un numero fuori elenco torna al primo", () => {
    expect(normalizzaLook({ capelli: CAPELLI_HIJAB, coloreVelo: 3 }).coloreVelo).toBe(3);
    expect(normalizzaLook({ coloreVelo: COLORI_VELO.length }).coloreVelo).toBe(0);
    expect(normalizzaLook({ coloreVelo: -1 }).coloreVelo).toBe(0);
    expect(normalizzaLook({}).coloreVelo).toBe(0);
  });
  it("si disegna col colore scelto e senza gli effetti dei capelli", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { createElement } = await import("react");
    const { Avatar } = await import("@/components/avatar");
    const look = normalizzaLook({ capelli: CAPELLI_HIJAB, coloreVelo: 4, coloreCapelli: 7 });
    const html = renderToStaticMarkup(createElement(Avatar, { look }));
    expect(html).toContain(`fill="${COLORI_VELO[4]}"`);
    expect(html).not.toContain("capelli-olografici");
  });
  it("copre le orecchie: gli orecchini non si disegnano sopra il velo", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { createElement } = await import("react");
    const { Avatar } = await import("@/components/avatar");
    const conVelo = renderToStaticMarkup(createElement(Avatar, { look: normalizzaLook({ capelli: CAPELLI_HIJAB, orecchini: 3 }) }));
    const senza = renderToStaticMarkup(createElement(Avatar, { look: normalizzaLook({ capelli: CAPELLI_HIJAB, orecchini: 0 }) }));
    const conCapelli = renderToStaticMarkup(createElement(Avatar, { look: normalizzaLook({ capelli: 0, orecchini: 3 }) }));
    const senzaCapelli = renderToStaticMarkup(createElement(Avatar, { look: normalizzaLook({ capelli: 0, orecchini: 0 }) }));
    expect(conVelo).toBe(senza);
    expect(conCapelli).not.toBe(senzaCapelli);
  });
});

describe("baffo performativo", () => {
  it("è l'ultima barba, per tutti (non è un dono)", () => {
    expect(NOMI_BARBA[BARBA_PERFORMATIVO]).toBe("Baffo performativo");
    expect(normalizzaLook({ barba: BARBA_PERFORMATIVO }).barba).toBe(BARBA_PERFORMATIVO);
    expect(normalizzaLook({ barba: BARBA_PERFORMATIVO + 1 }).barba).toBe(0);
  });
});

describe("maglione di Natale e lupetto", () => {
  it("il dono 'palline' ora è il maglione di Natale (stesso numero e stesso dono: i personaggi già salvati restano validi)", () => {
    expect(MAGLIONE_NATALE).toBe(8);
    expect(PREMI_MAGLIONI[MAGLIONE_NATALE]).toBe("palline");
    expect(lookConDono(LOOK_BASE, "palline").maglione).toBe(MAGLIONE_NATALE);
    expect(MAGLIONI[MAGLIONE_NATALE]).toBe("#e2d4b0"); // panna: è il fondo del maglione nordico
  });
  it("il lupetto si chiama 'da restituire'", () => {
    expect(ACCESSORI.find((a) => a.id === "sciarpa")?.nome).toBe("Lupetto grigio da restituire");
  });
});

describe("accessori per il viso", () => {
  it("di base non c'è niente", () => {
    const l = normalizzaLook({});
    expect(l.orecchini).toBe(0);
    expect(l.girocollo).toBe(false);
    expect(l.stellina).toBe(false);
  });
  it("si salvano e si rileggono", () => {
    const l = normalizzaLook({ orecchini: 3, girocollo: true, stellina: true });
    expect([l.orecchini, l.girocollo, l.stellina]).toEqual([3, true, true]);
  });
  it("valori strani vengono ignorati", () => {
    const l = normalizzaLook({ orecchini: 4, girocollo: "sì", stellina: 1 });
    expect([l.orecchini, l.girocollo, l.stellina]).toEqual([0, false, false]);
    expect(normalizzaLook({ orecchini: -1 }).orecchini).toBe(0);
  });
  it("gli orecchini hanno un solo tasto: uno → l'altro → tutti e due → niente", () => {
    expect(NOMI_ORECCHINI).toHaveLength(4);
    let stato = 0;
    const giro = [1, 2, 3, 0].map(() => (stato = prossimoOrecchini(stato)));
    expect(giro).toEqual([1, 2, 3, 0]);
  });
  it("non sono doni: non entrano nella lista accessori sbloccabili", () => {
    expect(ACCESSORI.some((a) => /orecchin|girocollo|stellina/i.test(a.id))).toBe(false);
  });
});
