import { describe, expect, it } from "vitest";
import { admin, come, gruppoConMembri, nuovoUtente } from "./aiuti";

describe("create_group", () => {
  it("senza accesso viene rifiutato", () => {
    const r = come(null, `select * from public.create_group('X', 10, null, null, 'Io', 'a', array['B'])`);
    expect(r.ok).toBe(false);
  });
  it("crea il gruppo, l'organizzatore come primo membro già dentro e gli altri nomi liberi", () => {
    const g = gruppoConMembri(4, { tutti: false });
    expect(admin(`select count(*) from public.group_members where group_id='${g.gruppo}'`)).toBe("4");
    expect(admin(`select count(*) from public.group_members where group_id='${g.gruppo}' and user_id is null`)).toBe("3");
    expect(admin(`select organizer_id from public.groups where id='${g.gruppo}'`)).toBe(g.organizzatore);
    expect(admin(`select status from public.groups where id='${g.gruppo}'`)).toBe("aperto");
  });
  it("ignora i nomi vuoti o fatti di soli spazi", () => {
    const u = nuovoUtente();
    const r = come(u, `select group_id from public.create_group('G', 10, null, null, 'Io', 'a', array['Ada', '', '   ', 'Bea'])`);
    expect(admin(`select count(*) from public.group_members where group_id='${r.out}'`)).toBe("3");
  });
});

describe("claim_member (entrare dal link d'invito)", () => {
  it("un amico prende il proprio nome", () => {
    const g = gruppoConMembri(3, { tutti: false });
    const u = nuovoUtente();
    expect(come(u, `select public.claim_member('${g.invito}', '${g.membri[0]}', 'a')`).ok).toBe(true);
    expect(admin(`select user_id from public.group_members where id='${g.membri[0]}'`)).toBe(u);
  });
  it("un nome già preso è bloccato", () => {
    const g = gruppoConMembri(3, { tutti: false });
    expect(come(nuovoUtente(), `select public.claim_member('${g.invito}', '${g.membri[0]}', 'a')`).ok).toBe(true);
    const r = come(nuovoUtente(), `select public.claim_member('${g.invito}', '${g.membri[0]}', 'a')`);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("già stato preso");
  });
  it("la stessa persona non può prendere due nomi", () => {
    const g = gruppoConMembri(4, { tutti: false });
    const u = nuovoUtente();
    expect(come(u, `select public.claim_member('${g.invito}', '${g.membri[0]}', 'a')`).ok).toBe(true);
    const r = come(u, `select public.claim_member('${g.invito}', '${g.membri[1]}', 'a')`);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("già dentro");
  });
  it("un link d'invito sbagliato è rifiutato", () => {
    const g = gruppoConMembri(3, { tutti: false });
    const r = come(nuovoUtente(), `select public.claim_member('codice-finto', '${g.membri[0]}', 'a')`);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("non valido");
  });
  it("non si può prendere un nome di un altro gruppo usando il link del proprio", () => {
    const a = gruppoConMembri(3, { tutti: false });
    const b = gruppoConMembri(3, { tutti: false });
    const r = come(nuovoUtente(), `select public.claim_member('${a.invito}', '${b.membri[0]}', 'a')`);
    expect(r.ok).toBe(false);
  });
  it("senza accesso viene rifiutato", () => {
    const g = gruppoConMembri(3, { tutti: false });
    expect(come(null, `select public.claim_member('${g.invito}', '${g.membri[0]}', 'a')`).ok).toBe(false);
  });
  it("dopo l'estrazione il link d'invito non funziona più", () => {
    const g = gruppoConMembri(3);
    expect(come(g.organizzatore, `select public.run_draw('${g.gruppo}')`).ok).toBe(true);
    const r = come(nuovoUtente(), `select public.claim_member('${g.invito}', '${g.membri[0]}', 'a')`);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("estrazione è già stata fatta");
  });
});

describe("release_member (reimposta il nome)", () => {
  it("l'organizzatore libera un nome preso per errore", () => {
    const g = gruppoConMembri(3);
    expect(come(g.organizzatore, `select public.release_member('${g.membri[0]}')`).ok).toBe(true);
    expect(admin(`select user_id is null from public.group_members where id='${g.membri[0]}'`)).toBe("t");
  });
  it("un altro membro non può liberare i nomi", () => {
    const g = gruppoConMembri(3);
    const r = come(g.utenti[1], `select public.release_member('${g.membri[1]}')`);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("Solo l'organizzatore");
  });
  it("l'organizzatore non può liberare il proprio nome", () => {
    const g = gruppoConMembri(3);
    const mio = admin(`select id from public.group_members where group_id='${g.gruppo}' and user_id='${g.organizzatore}'`);
    expect(come(g.organizzatore, `select public.release_member('${mio}')`).ok).toBe(false);
  });
  it("dopo l'estrazione non si libera più nulla", () => {
    const g = gruppoConMembri(3);
    come(g.organizzatore, `select public.run_draw('${g.gruppo}')`);
    const r = come(g.organizzatore, `select public.release_member('${g.membri[0]}')`);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("Dopo l'estrazione");
  });
});
