import { describe, expect, it } from "vitest";
import { chiaveVapid, OPZIONI_INVIO, statoPush, TIPI_PUSH, urlInterno } from "../../lib/push";

describe("chiaveVapid", () => {
  it("converte la base64 url-safe in byte (con o senza riempimento)", () => {
    expect(Array.from(chiaveVapid("AQID"))).toEqual([1, 2, 3]);
    expect(Array.from(chiaveVapid("AQI"))).toEqual([1, 2]);
    expect(Array.from(chiaveVapid("-_8"))).toEqual([251, 255]); // - e _ al posto di + e /
    expect(Array.from(chiaveVapid("  AQID \n"))).toEqual([1, 2, 3]);
  });
});

describe("statoPush", () => {
  const base = { haPush: true, ios: false, installata: false, permesso: "default" };
  it("Android o computer: funziona anche dal browser", () => expect(statoPush(base)).toBe("ok"));
  it("iPhone nel browser: serve la schermata Home, anche se il browser dichiara di non avere push", () => {
    expect(statoPush({ ...base, ios: true })).toBe("serve-home");
    expect(statoPush({ ...base, ios: true, haPush: false })).toBe("serve-home");
  });
  it("iPhone dalla Home: ok", () => expect(statoPush({ ...base, ios: true, installata: true })).toBe("ok"));
  it("senza supporto o con il permesso negato lo dice", () => {
    expect(statoPush({ ...base, haPush: false })).toBe("non-supportato");
    expect(statoPush({ ...base, permesso: "denied" })).toBe("negato");
  });
});

describe("urlInterno", () => {
  it("lascia passare solo indirizzi del sito", () => {
    expect(urlInterno("/gruppo/1/novita")).toBe("/gruppo/1/novita");
    expect(urlInterno("https://evil.test/x")).toBe("/");
    expect(urlInterno("//evil.test/x")).toBe("/");
    expect(urlInterno("javascript:alert(1)")).toBe("/");
    expect(urlInterno("")).toBe("/");
  });
});

describe("TIPI_PUSH", () => {
  it("ha i quattro tipi, uguali alle colonne del database", () => {
    expect(TIPI_PUSH.map((t) => t.chiave)).toEqual(["chat", "novita", "giochi", "albero"]);
  });
});

describe("OPZIONI_INVIO", () => {
  it("urgenza alta (arriva anche a telefono fermo) e validità di 12 ore", () => {
    expect(OPZIONI_INVIO).toEqual({ TTL: 43200, urgency: "high" });
  });
});
