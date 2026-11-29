import { describe, expect, it } from "vitest";
import { admin, come, gruppoConMembri, idMembroDi, nuovoUtente } from "./aiuti";

describe("segretezza degli abbinamenti (RLS)", () => {
  const g = gruppoConMembri(5);
  come(g.organizzatore, `select public.run_draw('${g.gruppo}')`);

  it("ognuno vede esattamente un abbinamento: il proprio", () => {
    for (const u of g.utenti) {
      const mio = idMembroDi(g.gruppo, u);
      const r = come(u, `select giver_member_id from public.assignments`);
      expect(r.ok).toBe(true);
      expect(r.out.split("\n")).toEqual([mio]);
    }
  });
  it("l'organizzatore non vede gli abbinamenti degli altri", () => {
    const r = come(g.organizzatore, `select count(*) from public.assignments where giver_member_id <> (select id from public.group_members where user_id='${g.organizzatore}' and group_id='${g.gruppo}')`);
    expect(r.out).toBe("0");
  });
  it("un estraneo non vede niente", () => {
    expect(come(nuovoUtente(), `select count(*) from public.assignments`).out).toBe("0");
  });
  it("un visitatore senza accesso non può nemmeno leggere la tabella", () => {
    expect(come(null, `select count(*) from public.assignments`).ok).toBe(false);
  });
  it("nessuno può scrivere o cambiare abbinamenti dal browser", () => {
    const u = g.utenti[1];
    expect(come(u, `delete from public.assignments`).ok).toBe(false);
    expect(come(u, `update public.assignments set receiver_member_id = giver_member_id`).ok).toBe(false);
    expect(come(u, `insert into public.assignments (group_id, giver_member_id, receiver_member_id) select group_id, giver_member_id, giver_member_id from public.assignments`).ok).toBe(false);
    expect(admin(`select count(*) from public.assignments where group_id='${g.gruppo}'`)).toBe("5");
  });
  it("dopo la rivelazione tutto il gruppo vede tutti gli abbinamenti, ma un estraneo no", () => {
    admin(`update public.groups set status='rivelato' where id='${g.gruppo}'`);
    expect(come(g.utenti[2], `select count(*) from public.assignments`).out).toBe("5");
    expect(come(nuovoUtente(), `select count(*) from public.assignments`).out).toBe("0");
  });
});

describe("regole sulle esclusioni e sui gruppi", () => {
  it("solo l'organizzatore vede e crea esclusioni", () => {
    const g = gruppoConMembri(4);
    const [a, b] = admin(`select (array_agg(id order by id))[1] || E'\\n' || (array_agg(id order by id))[2] from (select id from public.group_members where group_id='${g.gruppo}' limit 2) x`).split("\n");
    const ins = `insert into public.exclusions (group_id, member_a, member_b, reason) values ('${g.gruppo}','${a}','${b}','coppia')`;
    expect(come(g.utenti[1], ins).ok).toBe(false);
    expect(come(g.organizzatore, ins).ok).toBe(true);
    expect(come(g.utenti[1], `select count(*) from public.exclusions`).out).toBe("0");
    expect(come(g.organizzatore, `select count(*) from public.exclusions`).out).toBe("1");
  });
  it("dopo l'estrazione non si aggiungono più esclusioni", () => {
    const g = gruppoConMembri(3);
    come(g.organizzatore, `select public.run_draw('${g.gruppo}')`);
    const [a, b] = admin(`select (array_agg(id order by id))[1] || E'\\n' || (array_agg(id order by id))[2] from (select id from public.group_members where group_id='${g.gruppo}' limit 2) x`).split("\n");
    expect(come(g.organizzatore, `insert into public.exclusions (group_id, member_a, member_b, reason) values ('${g.gruppo}','${a}','${b}','coppia')`).ok).toBe(false);
  });
  it("un estraneo non vede il gruppo né i suoi membri", () => {
    const g = gruppoConMembri(3);
    const x = nuovoUtente();
    expect(come(x, `select count(*) from public.groups where id='${g.gruppo}'`).out).toBe("0");
    expect(come(x, `select count(*) from public.group_members where group_id='${g.gruppo}'`).out).toBe("0");
  });
  it("un membro non può cambiare i dati del gruppo", () => {
    const g = gruppoConMembri(3);
    come(g.utenti[1], `update public.groups set name='hackerato' where id='${g.gruppo}'`);
    expect(admin(`select name from public.groups where id='${g.gruppo}'`)).toBe("Gruppo prova");
  });
});
