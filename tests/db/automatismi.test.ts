import { describe, expect, it } from "vitest";
import { DOMANDE_PREDEFINITE, PROFILI, TOTEM_PREDEFINITI } from "../../lib/totem";
import { admin, come, comeServizio, gruppoConMembri, gruppoEstratto, idMembroDi, nuovoUtente } from "./aiuti";

const voci = (gruppo: string, tipo: string) => Number(admin(`select count(*) from public.feed_events where group_id='${gruppo}' and tipo='${tipo}'`));

describe("voci automatiche delle Novità: 'entrato'", () => {
  it("chi prende il suo nome dall'invito lascia una voce 'entrato' (l'organizzatore ha 'creato')", () => {
    const g = gruppoConMembri(3, { tutti: false });
    expect(voci(g.gruppo, "entrato")).toBe(0);
    come(nuovoUtente(), `select public.claim_member('${g.invito}', '${g.membri[0]}', 'a')`);
    expect(voci(g.gruppo, "entrato")).toBe(1);
    expect(voci(g.gruppo, "creato")).toBe(1);
    expect(admin(`select member_id from public.feed_events where group_id='${g.gruppo}' and tipo='entrato'`)).toBe(g.membri[0]);
  });
  it("se l'organizzatore libera il nome, la voce 'entrato' sparisce", () => {
    const g = gruppoConMembri(3);
    expect(voci(g.gruppo, "entrato")).toBe(2);
    come(g.organizzatore, `select public.release_member('${g.membri[0]}')`);
    expect(voci(g.gruppo, "entrato")).toBe(1);
  });
});

describe("voci automatiche: 'estrazione' e 'busta'", () => {
  it("l'estrazione lascia una sola voce", () => {
    const g = gruppoEstratto(4, { buste: false });
    expect(voci(g.gruppo, "estrazione")).toBe(1);
  });
  it("ogni persona che apre la busta lascia una voce, una volta sola (riaprire non ne fa altre)", () => {
    const g = gruppoEstratto(3, { buste: false });
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    admin(`update public.group_members set envelope_opened_at = now() where id='${m}'`);
    expect(voci(g.gruppo, "busta")).toBe(1);
    admin(`update public.group_members set envelope_opened_at = now() where id='${m}'`);
    expect(voci(g.gruppo, "busta")).toBe(1);
    admin(`update public.group_members set envelope_opened_at = now() where id='${idMembroDi(g.gruppo, g.utenti[2])}'`);
    expect(voci(g.gruppo, "busta")).toBe(2);
  });
});

describe("voci automatiche: 'bacheca' (una sola voce ogni ora)", () => {
  const aggiungi = (membro: string, nome: string) =>
    admin(`insert into public.moodboard_items (member_id, kind, content) values ('${membro}', 'toppa', '{"tipo":"simbolo","toppa":"${nome}"}')`);
  const bacheca = (gruppo: string, membro: string) => Number(admin(`select count(*) from public.feed_events where group_id='${gruppo}' and member_id='${membro}' and tipo='bacheca'`));

  it("la prima toppa crea la voce, le successive entro un'ora la aggiornano senza duplicarla", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    aggiungi(m, "luna");
    aggiungi(m, "stella");
    aggiungi(m, "cuore");
    expect(bacheca(g.gruppo, m)).toBe(1);
  });
  it("anche togliere o spostare una toppa conta come aggiornamento, ma sempre una voce", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    aggiungi(m, "luna");
    admin(`update public.moodboard_items set x = 50 where member_id='${m}'`);
    admin(`delete from public.moodboard_items where member_id='${m}'`);
    expect(bacheca(g.gruppo, m)).toBe(1);
  });
  it("dopo più di un'ora nasce una voce nuova", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    aggiungi(m, "luna");
    admin(`update public.feed_events set quando = now() - interval '2 hours' where member_id='${m}' and tipo='bacheca'`);
    aggiungi(m, "stella");
    expect(bacheca(g.gruppo, m)).toBe(2);
  });
  it("ognuno ha la sua voce: la bacheca di uno non aggiorna quella di un altro", () => {
    const g = gruppoConMembri(3);
    aggiungi(idMembroDi(g.gruppo, g.utenti[1]), "luna");
    aggiungi(idMembroDi(g.gruppo, g.utenti[2]), "luna");
    expect(voci(g.gruppo, "bacheca")).toBe(2);
  });
});

describe("voce automatica: 'totem'", () => {
  it("quando si scopre il totem compare una voce con il profilo", () => {
    const g = gruppoConMembri(3);
    const totem = PROFILI.map((p) => ({ profilo: p, nome: TOTEM_PREDEFINITI[p].nome, descrizione: "", immagine: "" }));
    come(g.organizzatore, `select public.save_quiz('${g.gruppo}', '${JSON.stringify(DOMANDE_PREDEFINITE).replace(/'/g, "''")}'::jsonb, '${JSON.stringify(totem).replace(/'/g, "''")}'::jsonb)`);
    const ids = admin(`select a.id from public.quiz_answers a join public.quiz_questions q on q.id=a.question_id where q.group_id='${g.gruppo}' and a.punti = 2`).split("\n");
    expect(come(g.utenti[1], `select public.submit_quiz('${g.gruppo}', array[${ids.map((i) => `'${i}'`).join(",")}]::uuid[])`).ok).toBe(true);
    expect(voci(g.gruppo, "totem")).toBe(1);
    expect(admin(`select dati->>'profilo' from public.feed_events where group_id='${g.gruppo}' and tipo='totem'`)).toBe("IMPEGNO_ALTO_ESIGENTE");
    expect(admin(`select member_id from public.feed_events where group_id='${g.gruppo}' and tipo='totem'`)).toBe(idMembroDi(g.gruppo, g.utenti[1]));
  });
});

describe("liberare un nome toglie la persona scelta (gruppi con estrazione fatta fuori dal sito)", () => {
  const scegli = (g: { gruppo: string }, u: string, dest: string) => come(u, `select public.scegli_destinatario('${g.gruppo}', '${dest}')`);

  it("se il nome liberato aveva già scelto a chi regalare, la sua scelta sparisce", () => {
    const g = gruppoConMembri(4);
    come(g.organizzatore, `select public.imposta_estrazione_fatta('${g.gruppo}', true)`);
    const m = g.utenti.map((u) => idMembroDi(g.gruppo, u));
    expect(scegli(g, g.utenti[1], m[2]).ok).toBe(true);
    expect(scegli(g, g.utenti[2], m[3]).ok).toBe(true);
    come(g.organizzatore, `select public.release_member('${m[1]}')`);
    expect(admin(`select count(*) from public.assignments where giver_member_id='${m[1]}'`)).toBe("0");
    expect(admin(`select count(*) from public.assignments where giver_member_id='${m[2]}'`)).toBe("1"); // le scelte degli altri restano
  });
  it("a gruppo già estratto il trigger non tocca gli abbinamenti (anche se il nome fosse liberato a mano)", () => {
    const g = gruppoEstratto(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    admin(`update public.group_members set user_id = null where id='${m}'`);
    expect(admin(`select count(*) from public.assignments where group_id='${g.gruppo}'`)).toBe("3");
  });
});

describe("profilo creato all'ingresso e personaggio casuale", () => {
  const look = (utente: string) => JSON.parse(admin(`select look::text from public.profiles where user_id='${utente}'`)) as Record<string, unknown>;

  it("chi crea il gruppo e chi entra dall'invito ha subito un personaggio, con i soli campi previsti", () => {
    const g = gruppoConMembri(3);
    for (const u of g.utenti) {
      const l = look(u);
      expect(Object.keys(l).sort()).toEqual(["accessori", "capelli", "coloreCapelli", "maglione", "pelle"]);
      expect(l.accessori).toEqual([]);
    }
  });
  it("il personaggio casuale non ha MAI doni da sbloccare: niente taglio Super (12), niente colore olografico (7), niente accessori", () => {
    const r = admin(`select count(*) filter (where (look->>'capelli')::int between 0 and 5 and (look->>'pelle')::int between 0 and 5 and (look->>'coloreCapelli')::int between 0 and 6 and (look->>'maglione')::int between 0 and 5 and look->'accessori' = '[]'::jsonb) || '/' || count(*) from (select private.look_casuale() as look from generate_series(1, 2000)) x`);
    expect(r).toBe("2000/2000");
  });
  it("il personaggio casuale varia davvero (non è sempre lo stesso)", () => {
    expect(Number(admin(`select count(distinct private.look_casuale()::text) from generate_series(1, 200)`))).toBeGreaterThan(50);
  });
  it("un personaggio già scelto non viene sovrascritto quando si rientra in un gruppo", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    admin(`update public.profiles set look = '{"capelli": 4, "pelle": 1, "coloreCapelli": 2, "maglione": 3, "accessori": []}'::jsonb where user_id='${u}'`);
    const m = idMembroDi(g.gruppo, u);
    come(g.organizzatore, `select public.release_member('${m}')`);
    expect(come(u, `select public.claim_member('${g.invito}', '${m}', 'a')`).ok).toBe(true);
    expect(look(u)).toMatchObject({ capelli: 4, pelle: 1, coloreCapelli: 2, maglione: 3 });
  });
  it("look_casuale non è chiamabile da chi non ha l'accesso", () => {
    expect(come(null, `select private.look_casuale()`).ok).toBe(false);
  });
});

describe("link di reimposta creato a mano (private.crea_link_reimposta)", () => {
  const link = (membro: string) => admin(`select private.crea_link_reimposta('${membro}')`);

  it("nessuno lo può chiamare dal sito: né utenti, né visitatori, né il servizio del sito", () => {
    const g = gruppoConMembri(3);
    expect(come(g.organizzatore, `select private.crea_link_reimposta('${idMembroDi(g.gruppo, g.utenti[1])}')`).ok).toBe(false);
    expect(come(null, `select private.crea_link_reimposta('${idMembroDi(g.gruppo, g.utenti[1])}')`).ok).toBe(false);
    expect(comeServizio(`select private.crea_link_reimposta('${idMembroDi(g.gruppo, g.utenti[1])}')`).ok).toBe(false);
  });
  it("chi gestisce il database ottiene '/reimposta/<codice>' e il codice funziona una volta sola", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    const l = link(m);
    expect(l).toMatch(/^\/reimposta\/[0-9a-f]{48}$/);
    const token = l.split("/").pop()!;
    expect(come(null, `select login_email from public.use_password_reset('${token}', 'nuova-password-1')`).out).toBe(`${g.utenti[1]}@users.secretsanta.local`);
    expect(come(null, `select login_email from public.use_password_reset('${token}', 'nuova-password-2')`).ok).toBe(false);
  });
  it("nel database resta solo l'impronta del codice, mai il codice", () => {
    const g = gruppoConMembri(3);
    const token = link(idMembroDi(g.gruppo, g.utenti[1])).split("/").pop()!;
    expect(admin(`select count(*) from private.password_resets where token_hash='${token}'`)).toBe("0");
  });
  it("un nuovo link annulla il vecchio ancora non usato", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    const vecchio = link(m).split("/").pop()!;
    const nuovo = link(m).split("/").pop()!;
    expect(come(null, `select login_email from public.use_password_reset('${vecchio}', 'nuova-password-1')`).ok).toBe(false);
    expect(come(null, `select login_email from public.use_password_reset('${nuovo}', 'nuova-password-1')`).ok).toBe(true);
  });
  it("per un posto non ancora preso o inesistente dà un errore chiaro", () => {
    const g = gruppoConMembri(3, { tutti: false });
    expect(() => link(g.membri[0])).toThrow(/non è ancora entrata/);
    expect(() => link("00000000-0000-0000-0000-000000000000")).toThrow(/Posto non trovato/);
  });
});
