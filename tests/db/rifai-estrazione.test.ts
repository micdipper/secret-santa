import { describe, expect, it } from "vitest";
import { admin, apriTutteLeBuste, come, destinatarioDi, gruppoConMembri, gruppoEstratto, nuovoUtente } from "./aiuti";

const rifai = (g: { gruppo: string }, utente: string | null) => come(utente, `select public.rifai_estrazione('${g.gruppo}')`);
const abbinamenti = (gruppo: string) => admin(`select count(*) from public.assignments where group_id='${gruppo}'`);

describe("rifai_estrazione: quando funziona", () => {
  it("cancella abbinamenti e messaggi, richiude le buste e riapre il gruppo", () => {
    const g = gruppoEstratto(4);
    come(g.utenti[1], `select public.invia_santa_message('${g.gruppo}', true, 'ciao')`);
    expect(abbinamenti(g.gruppo)).toBe("4");
    expect(admin(`select count(*) from public.santa_messages where group_id='${g.gruppo}'`)).toBe("1");
    const r = rifai(g, g.organizzatore);
    expect(r.ok, r.err).toBe(true);
    expect(abbinamenti(g.gruppo)).toBe("0");
    expect(admin(`select count(*) from public.santa_messages where group_id='${g.gruppo}'`)).toBe("0");
    expect(admin(`select count(*) from public.group_members where group_id='${g.gruppo}' and envelope_opened_at is not null`)).toBe("0");
    expect(admin(`select status from public.groups where id='${g.gruppo}'`)).toBe("aperto");
  });
  it("dopo averla rifatta si può estrarre di nuovo, con ancora una catena valida", () => {
    const g = gruppoEstratto(5);
    rifai(g, g.organizzatore);
    expect(come(g.organizzatore, `select public.run_draw('${g.gruppo}')`).ok).toBe(true);
    expect(abbinamenti(g.gruppo)).toBe("5");
    expect(admin(`select count(*) from public.assignments where giver_member_id = receiver_member_id and group_id='${g.gruppo}'`)).toBe("0");
  });
  it("il link d'invito torna a funzionare (il gruppo è di nuovo aperto)", () => {
    const g = gruppoEstratto(3);
    expect(come(nuovoUtente(), `select public.claim_member('${g.invito}', '${g.utenti.length}', 'a')`).ok).toBe(false); // chiuso dopo l'estrazione
    rifai(g, g.organizzatore);
    const libero = admin(`select id from public.group_members where group_id='${g.gruppo}' and user_id is not null and user_id <> '${g.organizzatore}' limit 1`);
    come(g.organizzatore, `select public.release_member('${libero}')`);
    expect(come(nuovoUtente(), `select public.claim_member('${g.invito}', '${libero}', 'a')`).ok).toBe(true);
  });
  it("i doni già ricevuti restano anche se la busta si richiude", () => {
    const g = gruppoEstratto(3);
    const u = g.utenti[1];
    expect(come(u, `select array_to_string(public.my_unlocked_accessories(), ',')`).out).toContain("occhiali");
    rifai(g, g.organizzatore);
    expect(admin(`select envelope_opened_at is null from public.group_members where user_id='${u}' and group_id='${g.gruppo}'`)).toBe("t");
    expect(come(u, `select array_to_string(public.my_unlocked_accessories(), ',')`).out).toContain("occhiali");
  });
  it("funziona anche senza data dello scambio e il giorno stesso dello scambio", () => {
    const g = gruppoEstratto(3);
    admin(`update public.groups set exchange_date = null where id='${g.gruppo}'`);
    expect(rifai(g, g.organizzatore).ok).toBe(true);
    const g2 = gruppoEstratto(3);
    admin(`update public.groups set exchange_date = (now() at time zone 'Europe/Rome')::date where id='${g2.gruppo}'`);
    expect(rifai(g2, g2.organizzatore).ok).toBe(true);
  });
});

describe("rifai_estrazione: quando deve dare errore", () => {
  it("solo l'organizzatore può rifarla: un membro, un estraneo e un visitatore no, e non cambia niente", () => {
    const g = gruppoEstratto(4);
    expect(rifai(g, g.utenti[1]).err).toContain("Solo l'organizzatore");
    expect(rifai(g, nuovoUtente()).ok).toBe(false);
    expect(rifai(g, null).ok).toBe(false);
    expect(abbinamenti(g.gruppo)).toBe("4");
    expect(admin(`select status from public.groups where id='${g.gruppo}'`)).toBe("estratto");
  });
  it("prima dell'estrazione non c'è niente da rifare", () => {
    const g = gruppoConMembri(3);
    expect(rifai(g, g.organizzatore).err).toContain("non è ancora stata fatta");
  });
  it("dopo la data dello scambio non si può più rifare, e gli abbinamenti restano", () => {
    const g = gruppoEstratto(3);
    admin(`update public.groups set exchange_date = (now() at time zone 'Europe/Rome')::date - 1 where id='${g.gruppo}'`);
    const r = rifai(g, g.organizzatore);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("Lo scambio è già passato");
    expect(abbinamenti(g.gruppo)).toBe("3");
  });
  it("l'organizzatore di un altro gruppo non può rifare questa estrazione", () => {
    const g = gruppoEstratto(3);
    const altro = gruppoEstratto(3);
    expect(come(altro.organizzatore, `select public.rifai_estrazione('${g.gruppo}')`).ok).toBe(false);
    expect(abbinamenti(g.gruppo)).toBe("3");
  });
});

describe("abbinamenti dopo aver rifatto: nessun residuo", () => {
  it("nessuno può leggere vecchi abbinamenti dopo rifai_estrazione", () => {
    const g = gruppoEstratto(4);
    const prima = destinatarioDi(g.gruppo, g.utenti[1]);
    expect(prima).not.toBe("");
    rifai(g, g.organizzatore);
    for (const u of g.utenti) expect(come(u, `select count(*) from public.assignments`).out).toBe("0");
    apriTutteLeBuste(g.gruppo); // anche con le buste aperte a mano non rispunta niente
    expect(abbinamenti(g.gruppo)).toBe("0");
  });
});
