import { describe, expect, it } from "vitest";
import { DOMANDE_PREDEFINITE, PROFILI, TOTEM_PREDEFINITI } from "../../lib/totem";
import { admin, come, conImpostazione, giorno, gruppoConMembri, gruppoEstratto, idMembroDi, nuovoUtente } from "./aiuti";

const creaGruppo = (utente: string | null, altri: string[], data = "null") =>
  come(utente, `select group_id from public.create_group('G', 10, ${data}, null, 'Io', 'a', array[${altri.map((n) => `'${n}'`).join(",")}]::text[])`);

describe("posti: tetto di persone per gruppo", () => {
  it("un gruppo può arrivare al tetto ma non superarlo (creazione)", () => {
    conImpostazione("persone_per_gruppo", 4, () => {
      expect(creaGruppo(nuovoUtente(), ["A1", "B2", "C3"]).ok).toBe(true); // 1 + 3 = 4
      const r = creaGruppo(nuovoUtente(), ["A1", "B2", "C3", "D4"]); // 5
      expect(r.ok).toBe(false);
      expect(r.err).toContain("al completo");
    });
  });
  it("un gruppo pieno non accetta un nome in più dall'organizzatore", () => {
    const g = gruppoConMembri(3);
    conImpostazione("persone_per_gruppo", 3, () => {
      const r = come(g.organizzatore, `insert into public.group_members (group_id, display_name) values ('${g.gruppo}', 'Quarto')`);
      expect(r.ok).toBe(false);
      expect(r.err).toContain("al completo");
    });
    expect(come(g.organizzatore, `insert into public.group_members (group_id, display_name) values ('${g.gruppo}', 'Quarto')`).ok).toBe(true);
  });
  it("un gruppo fallito non lascia niente a metà (nemmeno il gruppo)", () => {
    const u = nuovoUtente();
    const prima = admin(`select count(*) from public.groups`);
    conImpostazione("persone_per_gruppo", 2, () => creaGruppo(u, ["A1", "B2"]));
    expect(admin(`select count(*) from public.groups`)).toBe(prima);
  });
});

describe("posti: tetto di posti nel sito e posti_sito()", () => {
  it("quando il sito è pieno nessun nuovo nome entra, in nessun gruppo", () => {
    const g = gruppoConMembri(3);
    conImpostazione("posti_sito", `(select count(*) from public.group_members)`, () => {
      const r = creaGruppo(nuovoUtente(), ["A1"]);
      expect(r.ok).toBe(false);
      expect(r.err).toContain("Il sito è al completo");
      expect(come(g.organizzatore, `insert into public.group_members (group_id, display_name) values ('${g.gruppo}', 'Extra')`).ok).toBe(false);
    });
  });
  it("posti_sito() funziona anche senza accesso e dà solo numeri", () => {
    const r = come(null, `select public.posti_sito()`);
    expect(r.ok).toBe(true);
    const j = JSON.parse(r.out) as Record<string, unknown>;
    expect(Object.keys(j).sort()).toEqual(["accessi_pieni", "persone_per_gruppo", "posti_liberi"]);
    expect(j.persone_per_gruppo).toBe(50);
    expect(typeof j.posti_liberi).toBe("number");
    expect(j.accessi_pieni).toBe(false);
  });
  it("posti_liberi scende quando entrano persone e non va mai sotto zero", () => {
    const prima = JSON.parse(come(null, `select public.posti_sito()`).out).posti_liberi as number;
    gruppoConMembri(3);
    expect(JSON.parse(come(null, `select public.posti_sito()`).out).posti_liberi).toBe(prima - 3);
    conImpostazione("posti_sito", 0, () => expect(JSON.parse(come(null, `select public.posti_sito()`).out).posti_liberi).toBe(0));
  });
});

describe("tetto degli accessi", () => {
  it("quando gli accessi sono al massimo non se ne creano di nuovi", () => {
    conImpostazione("accessi_sito", `(select count(*) from auth.users)`, () => {
      expect(() => nuovoUtente()).toThrow(/Siamo al completo/);
      expect(JSON.parse(come(null, `select public.posti_sito()`).out).accessi_pieni).toBe(true);
    });
    expect(() => nuovoUtente()).not.toThrow();
  });
});

describe("get_lobby (la lista dei nomi nel link d'invito)", () => {
  const conSondaggio = (n = 4, { tutti = false } = {}) => {
    const g = gruppoConMembri(n, { tutti });
    const totem = PROFILI.map((p) => ({ profilo: p, nome: TOTEM_PREDEFINITI[p].nome, descrizione: "", immagine: "" }));
    const r = come(g.organizzatore, `select public.save_quiz('${g.gruppo}', '${JSON.stringify(DOMANDE_PREDEFINITE).replace(/'/g, "''")}'::jsonb, '${JSON.stringify(totem).replace(/'/g, "''")}'::jsonb)`);
    expect(r.ok, r.err).toBe(true);
    return g;
  };
  const lobby = (utente: string | null, invito: string) =>
    come(utente, `select display_name || '|' || claimed || '|' || (login_email is not null) from public.get_lobby('${invito}')`);

  it("prima di salvare il sondaggio l'invito non mostra niente", () => {
    const g = gruppoConMembri(3, { tutti: false });
    expect(lobby(null, g.invito).out).toBe("");
  });
  it("dopo il sondaggio mostra tutti i nomi, in ordine alfabetico, anche a chi non è collegato", () => {
    const g = conSondaggio(4);
    const r = lobby(null, g.invito);
    expect(r.ok).toBe(true);
    expect(r.out.split("\n").map((x) => x.split("|")[0])).toEqual(["Amico 1", "Amico 2", "Amico 3", "Organizzatrice"]);
  });
  it("segna chi ha già preso il nome e restituisce l'accesso solo per chi l'ha preso", () => {
    const g = conSondaggio(3, { tutti: false });
    expect(lobby(null, g.invito).out.split("\n")).toEqual(["Amico 1|false|false", "Amico 2|false|false", "Organizzatrice|true|true"]);
    come(nuovoUtente(), `select public.claim_member('${g.invito}', '${g.membri[0]}', 'a')`);
  });
  it("un codice sbagliato o vuoto non mostra niente", () => {
    expect(lobby(null, "codice-finto").out).toBe("");
    expect(lobby(null, "").out).toBe("");
  });
  it("mostra solo il gruppo di quel link, non gli altri", () => {
    const a = conSondaggio(3);
    const b = conSondaggio(4);
    expect(lobby(null, a.invito).out.split("\n")).toHaveLength(3);
    expect(lobby(null, b.invito).out.split("\n")).toHaveLength(4);
  });
  it("dopo l'estrazione lo stato del gruppo è visibile (l'invito poi non fa più entrare)", () => {
    const g = conSondaggio(3, { tutti: true });
    come(g.organizzatore, `select public.run_draw('${g.gruppo}')`);
    expect(come(null, `select group_status from public.get_lobby('${g.invito}') limit 1`).out).toBe("estratto");
  });
});

describe("disponibilità (sondaggio sulla data)", () => {
  const propone = (g: { gruppo: string; organizzatore: string }, giorni: string[]) =>
    come(g.organizzatore, `update public.groups set giorni_proposti = array[${giorni.map((d) => `'${d}'`).join(",")}]::date[] where id='${g.gruppo}'`);
  const scegli = (utente: string | null, g: { gruppo: string }, giorni: string[]) =>
    come(utente, `select public.imposta_disponibilita('${g.gruppo}', array[${giorni.map((d) => `'${d}'`).join(",")}]::date[])`);
  const [d1, d2, d3] = [giorno(20), giorno(21), giorno(22)];

  it("l'organizzatore propone dei giorni, i membri scelgono tra quelli", () => {
    const g = gruppoConMembri(3);
    expect(propone(g, [d1, d2, d3]).ok).toBe(true);
    expect(scegli(g.utenti[1], g, [d1, d3]).ok).toBe(true);
    expect(admin(`select array_to_string(giorni, ',') from public.disponibilita where group_id='${g.gruppo}'`)).toBe(`${d1},${d3}`);
  });
  it("ordina e toglie i doppioni, e si può cambiare idea (una riga a persona)", () => {
    const g = gruppoConMembri(3);
    propone(g, [d1, d2, d3]);
    scegli(g.utenti[1], g, [d3, d1, d3]);
    expect(admin(`select array_to_string(giorni, ',') from public.disponibilita where group_id='${g.gruppo}'`)).toBe(`${d1},${d3}`);
    scegli(g.utenti[1], g, [d2]);
    expect(admin(`select array_to_string(giorni, ',') from public.disponibilita where group_id='${g.gruppo}'`)).toBe(d2);
    expect(admin(`select count(*) from public.disponibilita where group_id='${g.gruppo}'`)).toBe("1");
  });
  it("si può non esserci in nessun giorno (lista vuota)", () => {
    const g = gruppoConMembri(3);
    propone(g, [d1, d2]);
    expect(scegli(g.utenti[1], g, []).ok).toBe(true);
    expect(admin(`select cardinality(giorni) from public.disponibilita where group_id='${g.gruppo}'`)).toBe("0");
  });
  it("un giorno non proposto è rifiutato e non cambia niente", () => {
    const g = gruppoConMembri(3);
    propone(g, [d1, d2]);
    scegli(g.utenti[1], g, [d1]);
    const r = scegli(g.utenti[1], g, [d1, d3]);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("solo tra i giorni proposti");
    expect(admin(`select array_to_string(giorni, ',') from public.disponibilita where group_id='${g.gruppo}'`)).toBe(d1);
  });
  it("senza sondaggio aperto (data già fissata) non si può scegliere", () => {
    const g = gruppoConMembri(3);
    const r = scegli(g.utenti[1], g, [d1]);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("sondaggio è chiuso");
  });
  it("estranei e visitatori non possono scegliere", () => {
    const g = gruppoConMembri(3);
    propone(g, [d1]);
    expect(scegli(nuovoUtente(), g, [d1]).err).toContain("Non fai parte");
    expect(scegli(null, g, [d1]).ok).toBe(false);
  });
  it("solo l'organizzatore propone i giorni", () => {
    const g = gruppoConMembri(3);
    come(g.utenti[1], `update public.groups set giorni_proposti = array['${d1}']::date[] where id='${g.gruppo}'`);
    expect(admin(`select giorni_proposti is null from public.groups where id='${g.gruppo}'`)).toBe("t");
  });
  it("il gruppo vede le scelte di tutti, un estraneo no", () => {
    const g = gruppoConMembri(3);
    propone(g, [d1, d2]);
    scegli(g.utenti[1], g, [d1]);
    scegli(g.utenti[2], g, [d2]);
    expect(come(g.utenti[2], `select count(*) from public.disponibilita`).out).toBe("2");
    expect(come(nuovoUtente(), `select count(*) from public.disponibilita`).out).toBe("0");
  });
  it("nessuno può scrivere la tabella direttamente (nemmeno per sé)", () => {
    const g = gruppoConMembri(3);
    propone(g, [d1]);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    expect(come(g.utenti[1], `insert into public.disponibilita (member_id, group_id, giorni) values ('${m}', '${g.gruppo}', array['${d1}']::date[])`).ok).toBe(false);
  });
  it("proporre un nuovo sondaggio cancella le vecchie risposte", () => {
    const g = gruppoConMembri(3);
    propone(g, [d1, d2]);
    scegli(g.utenti[1], g, [d1]);
    admin(`update public.groups set giorni_proposti = null where id='${g.gruppo}'`);
    propone(g, [d2, d3]);
    expect(admin(`select count(*) from public.disponibilita where group_id='${g.gruppo}'`)).toBe("0");
  });
});

describe("data dello scambio e mini giochi", () => {
  it("i giochi sono attivi se almeno uno cade da dopodomani in poi (scambio a 2 giorni o più), prima no", () => {
    const g = gruppoConMembri(3);
    for (const [n, atteso] of [[30, "t"], [5, "t"], [2, "t"], [1, "f"], [0, "f"]] as const) {
      admin(`update public.groups set exchange_date = '${giorno(n)}' where id='${g.gruppo}'`);
      expect(admin(`select giochi_attivi from public.groups where id='${g.gruppo}'`), `a ${n} giorni`).toBe(atteso);
    }
    admin(`update public.groups set exchange_date = null where id='${g.gruppo}'`);
    expect(admin(`select giochi_attivi from public.groups where id='${g.gruppo}'`)).toBe("f");
  });
  it("l'organizzatore cambia la data finché i giochi non stanno per iniziare", () => {
    const g = gruppoConMembri(3);
    admin(`update public.groups set exchange_date = '${giorno(30)}' where id='${g.gruppo}'`);
    expect(come(g.organizzatore, `update public.groups set exchange_date = '${giorno(40)}' where id='${g.gruppo}'`).ok).toBe(true);
    expect(admin(`select exchange_date::text from public.groups where id='${g.gruppo}'`)).toBe(giorno(40));
  });
  it("dal primo giorno di gioco la data è bloccata (anche dopo lo scambio)", () => {
    const g = gruppoConMembri(3);
    admin(`update public.groups set exchange_date = '${giorno(30)}' where id='${g.gruppo}'`);
    // il primo gioco è aperto oggi: si scrive nel calendario come se la data fosse stata presa tempo fa
    admin(`insert into public.group_games (group_id, game, day) values ('${g.gruppo}', 1, '${giorno(0)}') on conflict (group_id, game) do update set day = excluded.day`);
    const r = come(g.organizzatore, `update public.groups set exchange_date = '${giorno(40)}' where id='${g.gruppo}'`);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("La data è bloccata");
    expect(admin(`select exchange_date::text from public.groups where id='${g.gruppo}'`)).toBe(giorno(30));
  });
  it("cambiare nome, budget o tema non è mai bloccato", () => {
    const g = gruppoConMembri(3);
    admin(`update public.groups set exchange_date = '${giorno(30)}' where id='${g.gruppo}'`);
    admin(`insert into public.group_games (group_id, game, day) values ('${g.gruppo}', 1, '${giorno(0)}') on conflict (group_id, game) do update set day = excluded.day`);
    expect(come(g.organizzatore, `update public.groups set name = 'Nuovo nome', budget_eur = 25 where id='${g.gruppo}'`).ok).toBe(true);
    expect(admin(`select name || '|' || budget_eur from public.groups where id='${g.gruppo}'`)).toBe("Nuovo nome|25");
  });
  it("un gruppo senza giochi può cambiare la data anche vicino allo scambio", () => {
    const g = gruppoConMembri(3);
    admin(`update public.groups set exchange_date = '${giorno(1)}' where id='${g.gruppo}'`);
    expect(admin(`select giochi_attivi from public.groups where id='${g.gruppo}'`)).toBe("f");
    expect(come(g.organizzatore, `update public.groups set exchange_date = '${giorno(3)}' where id='${g.gruppo}'`).ok).toBe(true);
  });
});

describe("estrazione già fatta fuori dal sito (ognuno sceglie a chi regala)", () => {
  const modalita = (g: { gruppo: string }, utente: string | null, attiva: boolean) =>
    come(utente, `select public.imposta_estrazione_fatta('${g.gruppo}', ${attiva})`);
  const scegli = (g: { gruppo: string }, utente: string | null, destinatario: string) =>
    come(utente, `select public.scegli_destinatario('${g.gruppo}', '${destinatario}')`);
  const membri = (g: { gruppo: string }) => admin(`select id from public.group_members where group_id='${g.gruppo}' order by display_name`).split("\n");

  it("solo l'organizzatore attiva e disattiva la modalità", () => {
    const g = gruppoConMembri(3);
    expect(modalita(g, g.utenti[1], true).err).toContain("Solo l'organizzatore");
    expect(modalita(g, nuovoUtente(), true).ok).toBe(false);
    expect(modalita(g, null, true).ok).toBe(false);
    expect(modalita(g, g.organizzatore, true).ok).toBe(true);
    expect(admin(`select estrazione_fatta from public.groups where id='${g.gruppo}'`)).toBe("t");
    expect(modalita(g, g.organizzatore, false).ok).toBe(true);
    expect(admin(`select estrazione_fatta from public.groups where id='${g.gruppo}'`)).toBe("f");
  });
  it("non si cambia più dopo l'estrazione", () => {
    const g = gruppoEstratto(3);
    expect(modalita(g, g.organizzatore, true).err).toContain("Non si può più cambiare");
  });
  it("senza la modalità attiva, scegliere è vietato: l'estrazione la fa il sito", () => {
    const g = gruppoConMembri(3);
    expect(scegli(g, g.utenti[1], membri(g)[0]).err).toContain("l'estrazione la fa il sito");
  });
  it("ognuno sceglie la propria persona; quando hanno scelto tutti il gruppo passa a 'estratto'", () => {
    const g = gruppoConMembri(3);
    modalita(g, g.organizzatore, true);
    const [a, b, c] = g.utenti.map((u) => idMembroDi(g.gruppo, u));
    expect(scegli(g, g.utenti[0], b).ok).toBe(true);
    expect(scegli(g, g.utenti[1], c).ok).toBe(true);
    expect(admin(`select status from public.groups where id='${g.gruppo}'`)).toBe("aperto");
    expect(scegli(g, g.utenti[2], a).ok).toBe(true);
    expect(admin(`select status from public.groups where id='${g.gruppo}'`)).toBe("estratto");
    expect(admin(`select count(*) from public.assignments where group_id='${g.gruppo}'`)).toBe("3");
  });
  it("si può cambiare idea finché non hanno scelto tutti", () => {
    const g = gruppoConMembri(3);
    modalita(g, g.organizzatore, true);
    const [, b, c] = g.utenti.map((u) => idMembroDi(g.gruppo, u));
    scegli(g, g.utenti[0], b);
    expect(scegli(g, g.utenti[0], c).ok).toBe(true);
    expect(admin(`select receiver_member_id from public.assignments where giver_member_id='${idMembroDi(g.gruppo, g.utenti[0])}'`)).toBe(c);
    expect(admin(`select count(*) from public.assignments where group_id='${g.gruppo}'`)).toBe("1");
  });
  it("non si sceglie sé stessi, né una persona di un altro gruppo, né una già scelta da un altro", () => {
    const g = gruppoConMembri(3);
    const altro = gruppoConMembri(3);
    modalita(g, g.organizzatore, true);
    const [a, b, c] = g.utenti.map((u) => idMembroDi(g.gruppo, u));
    expect(scegli(g, g.utenti[0], a).err).toContain("a te stess");
    expect(scegli(g, g.utenti[0], idMembroDi(altro.gruppo, altro.utenti[1])).err).toContain("non è nel gruppo");
    scegli(g, g.utenti[0], b);
    expect(scegli(g, g.utenti[2], b).err).toContain("GIA_SCELTA");
    expect(scegli(g, g.utenti[2], c).err).toContain("a te stess");
  });
  it("estranei e visitatori non possono scegliere", () => {
    const g = gruppoConMembri(3);
    modalita(g, g.organizzatore, true);
    expect(scegli(g, nuovoUtente(), membri(g)[0]).err).toContain("Non fai parte");
    expect(scegli(g, null, membri(g)[0]).ok).toBe(false);
  });
  it("dopo che hanno scelto tutti non si cambia più", () => {
    const g = gruppoConMembri(3);
    modalita(g, g.organizzatore, true);
    const [a, b, c] = g.utenti.map((u) => idMembroDi(g.gruppo, u));
    scegli(g, g.utenti[0], b);
    scegli(g, g.utenti[1], c);
    scegli(g, g.utenti[2], a);
    expect(scegli(g, g.utenti[0], c).err).toContain("Hanno già scelto tutti");
  });
  it("ognuno vede solo la propria scelta, e quanti_hanno_scelto dà solo il numero (solo al gruppo)", () => {
    const g = gruppoConMembri(4);
    modalita(g, g.organizzatore, true);
    const m = g.utenti.map((u) => idMembroDi(g.gruppo, u));
    scegli(g, g.utenti[0], m[1]);
    scegli(g, g.utenti[2], m[3]);
    expect(come(g.utenti[0], `select count(*) from public.assignments`).out).toBe("1");
    expect(come(g.organizzatore, `select count(*) from public.assignments where giver_member_id <> '${m[0]}'`).out).toBe("0");
    expect(come(g.utenti[3], `select public.quanti_hanno_scelto('${g.gruppo}')`).out).toBe("2");
    expect(come(nuovoUtente(), `select coalesce(public.quanti_hanno_scelto('${g.gruppo}')::text, 'niente')`).out).toBe("niente");
  });
});
