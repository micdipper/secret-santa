import { describe, expect, it } from "vitest";
import { calcolaRighe, posizioni, type Persona, type Partita } from "../../components/giochi/classifica";
import { finestreDa, vittorieDa, type DatiGiochi } from "../../lib/giochi/dati";
import { unisciNomi } from "../../lib/giochi/frasi";

const persone: Persona[] = ["Anna Rossi", "Marco Verdi", "Sara Neri", "Luca Gialli"].map((nome, i) => ({ memberId: `m${i}`, nome, look: null }));
const partita = (m: number, score: number, fine: string): Partita => ({ member_id: `m${m}`, score, started_at: "2026-12-20T10:00:00Z", finished_at: fine });
const ORA = new Date("2026-12-20T12:00:00Z").getTime();

describe("ex aequo: classifica", () => {
  it("a pari punteggio la posizione è la stessa, anche se uno ha finito prima; chi viene dopo salta (1, 1, 3, 4)", () => {
    const righe = calcolaRighe(persone, [partita(0, 500, "2026-12-20T10:05:00Z"), partita(1, 500, "2026-12-20T10:01:00Z"), partita(2, 300, "2026-12-20T10:02:00Z"), partita(3, 100, "2026-12-20T10:03:00Z")], ORA, 60);
    const pos = posizioni(righe);
    expect([pos.m0, pos.m1, pos.m2, pos.m3]).toEqual([1, 1, 3, 4]);
  });
  it("chi non ha giocato non ha posizione e punteggi diversi hanno posizioni diverse", () => {
    const righe = calcolaRighe(persone, [partita(0, 500, "2026-12-20T10:05:00Z"), partita(1, 499, "2026-12-20T10:01:00Z")], ORA, 60);
    const pos = posizioni(righe);
    expect([pos.m0, pos.m1, pos.m2]).toEqual([1, 2, null]);
  });
});

describe("ex aequo: vincitori nel calendario", () => {
  const dati = (ids: string[], deciso = true): DatiGiochi => ({
    attivi: true,
    ora_server: "2026-12-21T00:00:00Z",
    mio_member_id: "m1",
    giochi: [{ n: 1, apre_alle: "2026-12-20T00:00:00Z", chiude_alle: "2026-12-21T00:00:00Z", miei_tentativi: 1, deciso, vincitore_member_id: ids[0] ?? null, vincitori_member_ids: ids }],
  });
  it("più vincitori: nome con tutti, il primo in vetrina, gli altri tra i pari, e se ci sono anch'io è 'mio'", () => {
    const [f] = finestreDa(dati(["m0", "m1"]), persone);
    expect(f.vincitore?.nome).toBe("Anna Rossi e Marco Verdi");
    expect(f.vincitore?.pari?.map((p) => p.nome)).toEqual(["Marco Verdi"]);
    expect(f.vincitore?.mio).toBe(true);
    expect(vittorieDa([f])).toHaveLength(1);
    expect(vittorieDa([f])[0].pari).toHaveLength(1);
  });
  it("un solo vincitore o nessuno: come prima", () => {
    const [uno] = finestreDa(dati(["m0"]), persone);
    expect(uno.vincitore).toMatchObject({ nome: "Anna Rossi", mio: false, pari: [] });
    const [nessuno] = finestreDa(dati([]), persone);
    expect(nessuno.vincitore).toBeNull();
    expect(vittorieDa([nessuno])).toEqual([]);
  });
  it("il database vecchio (solo vincitore_member_id) funziona ancora", () => {
    const d = dati([]);
    d.giochi[0].vincitori_member_ids = undefined;
    d.giochi[0].vincitore_member_id = "m2";
    expect(finestreDa(d, persone)[0].vincitore?.nome).toBe("Sara Neri");
  });
  it("unisciNomi", () => {
    expect(unisciNomi([])).toBe("");
    expect(unisciNomi(["Anna"])).toBe("Anna");
    expect(unisciNomi(["Anna", "Marco"])).toBe("Anna e Marco");
    expect(unisciNomi(["Anna", "Marco", "Sara"])).toBe("Anna, Marco e Sara");
  });
});
