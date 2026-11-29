import { describe, expect, it } from "vitest";
import { admin, come, gruppoConMembri, nuovoUtente } from "./aiuti";

type G = ReturnType<typeof gruppoConMembri>;
const tuttiIMembri = (g: G) =>
  admin(`select id from public.group_members where group_id='${g.gruppo}' order by display_name`).split("\n");
const abbinamenti = (g: G) =>
  admin(`select giver_member_id||'>'||receiver_member_id from public.assignments where group_id='${g.gruppo}'`)
    .split("\n").filter(Boolean).map((r) => r.split(">") as [string, string]);
const estrai = (g: G) => come(g.organizzatore, `select public.run_draw('${g.gruppo}')`);
const escludi = (g: G, a: string, b: string, motivo: "coppia" | "anno_scorso") =>
  admin(`insert into public.exclusions (group_id, member_a, member_b, reason) values ('${g.gruppo}', '${a}', '${b}', '${motivo}')`);

describe("run_draw: casi in cui funziona", () => {
  for (const n of [3, 4, 5, 12]) {
    it(`con ${n} persone: catena unica, nessuno pesca se stesso, nessuno si scambia il regalo, ognuno dà e riceve una volta`, () => {
      const g = gruppoConMembri(n);
      expect(estrai(g).ok).toBe(true);
      const ab = abbinamenti(g);
      expect(ab).toHaveLength(n);
      for (const [da, a] of ab) expect(da).not.toBe(a);
      expect(new Set(ab.map((x) => x[0])).size).toBe(n);
      expect(new Set(ab.map((x) => x[1])).size).toBe(n);
      const set = new Set(ab.map(([x, y]) => `${x}>${y}`));
      for (const [da, a] of ab) expect(set.has(`${a}>${da}`)).toBe(false);
      // un solo giro: partendo da uno e seguendo i regali si tocca tutti prima di tornare al punto di partenza
      const next = new Map(ab);
      let cur = ab[0][0];
      let passi = 0;
      do { cur = next.get(cur)!; passi++; } while (cur !== ab[0][0] && passi <= n);
      expect(passi).toBe(n);
      expect(admin(`select status from public.groups where id='${g.gruppo}'`)).toBe("estratto");
    });
  }
  it("rispetta la coppia in entrambi i versi (ripetuto, perché l'estrazione è casuale)", () => {
    for (let k = 0; k < 15; k++) {
      const g = gruppoConMembri(4);
      const [a, b] = tuttiIMembri(g);
      escludi(g, a < b ? a : b, a < b ? b : a, "coppia");
      expect(estrai(g).ok).toBe(true);
      const set = new Set(abbinamenti(g).map(([x, y]) => `${x}>${y}`));
      expect(set.has(`${a}>${b}`)).toBe(false);
      expect(set.has(`${b}>${a}`)).toBe(false);
    }
  });
  it("'anno scorso' vale solo nel verso indicato", () => {
    for (let k = 0; k < 15; k++) {
      const g = gruppoConMembri(4);
      const [a, b] = tuttiIMembri(g);
      escludi(g, a, b, "anno_scorso");
      expect(estrai(g).ok).toBe(true);
      expect(new Set(abbinamenti(g).map(([x, y]) => `${x}>${y}`)).has(`${a}>${b}`)).toBe(false);
    }
  });
});

describe("run_draw: casi in cui deve dare errore", () => {
  it("solo l'organizzatore può estrarre", () => {
    const g = gruppoConMembri(3);
    const r = come(g.utenti[1], `select public.run_draw('${g.gruppo}')`);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("Solo l'organizzatore");
    expect(abbinamenti(g)).toHaveLength(0);
  });
  it("un estraneo (non nel gruppo) non può estrarre", () => {
    const g = gruppoConMembri(3);
    expect(come(nuovoUtente(), `select public.run_draw('${g.gruppo}')`).ok).toBe(false);
  });
  it("un visitatore senza accesso non può estrarre", () => {
    const g = gruppoConMembri(3);
    expect(come(null, `select public.run_draw('${g.gruppo}')`).ok).toBe(false);
  });
  it("non si estrae finché qualcuno non è entrato", () => {
    const g = gruppoConMembri(4, { tutti: false });
    const r = estrai(g);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("Non sono ancora entrati tutti");
  });
  it("servono almeno 3 persone", () => {
    const g = gruppoConMembri(2);
    const r = estrai(g);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("almeno 3");
  });
  it("si esegue una sola volta per gruppo e il primo risultato resta", () => {
    const g = gruppoConMembri(5);
    expect(estrai(g).ok).toBe(true);
    const prima = abbinamenti(g).sort().join();
    const r = estrai(g);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("già stata fatta");
    expect(abbinamenti(g).sort().join()).toBe(prima);
  });
  it("con esclusioni impossibili dà un messaggio chiaro e non salva niente", () => {
    // 3 persone: A non può dare né a B né a C → nessuna catena possibile
    const g = gruppoConMembri(3);
    const [a, b, c] = tuttiIMembri(g);
    escludi(g, a, b, "anno_scorso");
    escludi(g, a, c, "anno_scorso");
    const r = estrai(g);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("non si trova una catena valida");
    expect(abbinamenti(g)).toHaveLength(0);
    expect(admin(`select status from public.groups where id='${g.gruppo}'`)).toBe("aperto");
  });
});
