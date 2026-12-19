import { describe, expect, it } from "vitest";
import { estraiCodiceInvito } from "../../lib/codice-invito";

describe("estraiCodiceInvito", () => {
  it("prende il codice da un link intero", () => {
    expect(estraiCodiceInvito("https://secret-santa.vercel.app/invito/abc123_-XY")).toBe("abc123_-XY");
  });
  it("prende il codice da un messaggio con dentro il link, anche con spazi e a capo", () => {
    expect(estraiCodiceInvito("  Ciao! Entra qui:\nhttps://sito.it/invito/k9Dd2fQ7?x=1\nci vediamo ")).toBe("k9Dd2fQ7");
  });
  it("accetta il solo codice", () => {
    expect(estraiCodiceInvito(" k9Dd2fQ7 ")).toBe("k9Dd2fQ7");
  });
  it("rifiuta testo vuoto, frasi e codici troppo corti", () => {
    expect(estraiCodiceInvito("")).toBeNull();
    expect(estraiCodiceInvito("ciao a tutti")).toBeNull();
    expect(estraiCodiceInvito("abc")).toBeNull();
    expect(estraiCodiceInvito("https://sito.it/gruppo/123")).toBeNull();
  });
});
