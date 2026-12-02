import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dataBreve, giorniMancanti } from "@/lib/date";

// "Oggi" bloccato: 20 dicembre 2026, ore 10:00 a Roma (UTC+1 d'inverno).
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-20T09:00:00Z"));
});
afterEach(() => vi.useRealTimers());

describe("giorniMancanti", () => {
  it("restituisce null senza data", () => expect(giorniMancanti(null)).toBeNull());
  it("oggi = 0", () => expect(giorniMancanti("2026-12-20")).toBe(0));
  it("domani = 1", () => expect(giorniMancanti("2026-12-21")).toBe(1));
  it("Natale = 5", () => expect(giorniMancanti("2026-12-25")).toBe(5));
  it("una data passata è negativa", () => expect(giorniMancanti("2026-12-19")).toBe(-1));
  it("usa il giorno di Roma, non quello UTC (23:30 UTC del 20 è già il 21 a Roma)", () => {
    vi.setSystemTime(new Date("2026-12-20T23:30:00Z"));
    expect(giorniMancanti("2026-12-21")).toBe(0);
  });
  it("attraversa il cambio d'anno", () => expect(giorniMancanti("2027-01-01")).toBe(12));
});

describe("dataBreve", () => {
  it("restituisce null senza data", () => expect(dataBreve(null)).toBeNull());
  it("scrive giorno della settimana, giorno e mese in italiano", () => {
    expect(dataBreve("2026-12-25")).toBe("ven 25 dic");
  });
});
