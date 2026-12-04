import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { DOMANDE_PREDEFINITE, PROFILI, TOTEM_PREDEFINITI } from "../../lib/totem";
import { admin, come, gruppoConMembri, idMembroDi, nuovoUtente } from "./aiuti";

const nuovaToppa = (utente: string | null, gruppo: string, tipo: string, membro: string | null, contenuto: object = { nome: "x" }) =>
  come(utente, `insert into public.group_toppe (group_id, tipo, contenuto, member_id) values ('${gruppo}', '${tipo}', '${JSON.stringify(contenuto)}'::jsonb, ${membro ? `'${membro}'` : "null"})`);

describe("toppe del gruppo (le crea l'organizzatore)", () => {
  it("l'organizzatore ne crea fino a 4 per tipo; la quinta è rifiutata, ma un altro tipo è libero", () => {
    const g = gruppoConMembri(3);
    for (let i = 1; i <= 4; i++) expect(nuovaToppa(g.organizzatore, g.gruppo, "simbolo", null, { nome: `s${i}` }).ok, `toppa ${i}`).toBe(true);
    const quinta = nuovaToppa(g.organizzatore, g.gruppo, "simbolo", null);
    expect(quinta.ok).toBe(false);
    expect(quinta.err).toContain("Al massimo 4");
    expect(nuovaToppa(g.organizzatore, g.gruppo, "parola", null).ok).toBe(true);
  });
  it("gli altri membri, gli estranei e i visitatori non ne creano", () => {
    const g = gruppoConMembri(3);
    expect(nuovaToppa(g.utenti[1], g.gruppo, "simbolo", null).ok).toBe(false);
    expect(nuovaToppa(nuovoUtente(), g.gruppo, "simbolo", null).ok).toBe(false);
    expect(nuovaToppa(null, g.gruppo, "simbolo", null).ok).toBe(false);
    expect(admin(`select count(*) from public.group_toppe where group_id='${g.gruppo}'`)).toBe("0");
  });
  it("l'organizzatore le toglie, gli altri no", () => {
    const g = gruppoConMembri(3);
    nuovaToppa(g.organizzatore, g.gruppo, "simbolo", null);
    come(g.utenti[1], `delete from public.group_toppe where group_id='${g.gruppo}'`);
    expect(admin(`select count(*) from public.group_toppe where group_id='${g.gruppo}'`)).toBe("1");
    come(g.organizzatore, `delete from public.group_toppe where group_id='${g.gruppo}'`);
    expect(admin(`select count(*) from public.group_toppe where group_id='${g.gruppo}'`)).toBe("0");
  });
});

describe("toppe personali (un simbolo e una parola a testa)", () => {
  it("ognuno crea il proprio simbolo e la propria parola, non di più", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    expect(nuovaToppa(g.utenti[1], g.gruppo, "simbolo", m).ok).toBe(true);
    expect(nuovaToppa(g.utenti[1], g.gruppo, "parola", m).ok).toBe(true);
    const r = nuovaToppa(g.utenti[1], g.gruppo, "simbolo", m);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("Hai già creato tutte le toppe di questo tipo che puoi avere");
    expect(nuovaToppa(g.utenti[1], g.gruppo, "parola", m).ok).toBe(false);
  });
  it("nessuno crea toppe a nome di un altro, né in un altro gruppo", () => {
    const g = gruppoConMembri(3);
    const altro = gruppoConMembri(3);
    expect(nuovaToppa(g.utenti[1], g.gruppo, "simbolo", idMembroDi(g.gruppo, g.utenti[2])).ok).toBe(false);
    expect(nuovaToppa(g.utenti[1], altro.gruppo, "simbolo", idMembroDi(g.gruppo, g.utenti[1])).ok).toBe(false);
  });
  it("il gruppo le vede, un estraneo no; solo il proprietario le cambia o le toglie (l'organizzatore no)", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    nuovaToppa(g.utenti[1], g.gruppo, "simbolo", m);
    expect(come(g.utenti[2], `select count(*) from public.group_toppe`).out).toBe("1");
    expect(come(nuovoUtente(), `select count(*) from public.group_toppe`).out).toBe("0");
    come(g.organizzatore, `delete from public.group_toppe where member_id='${m}'`);
    come(g.utenti[2], `update public.group_toppe set ordine = 9 where member_id='${m}'`);
    expect(admin(`select count(*) from public.group_toppe where member_id='${m}'`)).toBe("1");
    expect(admin(`select ordine from public.group_toppe where member_id='${m}'`)).not.toBe("9");
    expect(come(g.utenti[1], `delete from public.group_toppe where member_id='${m}'`).ok).toBe(true);
    expect(admin(`select count(*) from public.group_toppe where member_id='${m}'`)).toBe("0");
  });
  it("le toppe personali non fanno notizia nelle Novità", () => {
    const g = gruppoConMembri(3);
    nuovaToppa(g.utenti[1], g.gruppo, "simbolo", idMembroDi(g.gruppo, g.utenti[1]));
    expect(admin(`select count(*) from public.feed_events where group_id='${g.gruppo}' and tipo='toppe'`)).toBe("0");
  });
});

describe("le toppe del gruppo fanno notizia (una voce sola ogni ora)", () => {
  it("la prima toppa del gruppo crea la voce, le successive entro un'ora la aggiornano senza duplicarla", () => {
    const g = gruppoConMembri(3);
    nuovaToppa(g.organizzatore, g.gruppo, "simbolo", null, { nome: "a" });
    nuovaToppa(g.organizzatore, g.gruppo, "simbolo", null, { nome: "b" });
    expect(admin(`select count(*) from public.feed_events where group_id='${g.gruppo}' and tipo='toppe'`)).toBe("1");
  });
  it("dopo più di un'ora nasce una voce nuova", () => {
    const g = gruppoConMembri(3);
    nuovaToppa(g.organizzatore, g.gruppo, "simbolo", null, { nome: "a" });
    admin(`update public.feed_events set quando = now() - interval '2 hours' where group_id='${g.gruppo}' and tipo='toppe'`);
    nuovaToppa(g.organizzatore, g.gruppo, "simbolo", null, { nome: "b" });
    expect(admin(`select count(*) from public.feed_events where group_id='${g.gruppo}' and tipo='toppe'`)).toBe("2");
  });
});

describe("i simboli si ricamano: niente foto nelle toppe", () => {
  it("una toppa nuova con una foto è rifiutata", () => {
    const g = gruppoConMembri(3);
    const r = nuovaToppa(g.organizzatore, g.gruppo, "simbolo", null, { foto: "a/b/c.jpg" });
    expect(r.ok).toBe(false);
    expect(r.err).toContain("si ricamano");
  });
  it("una toppa vecchia che ha già la foto resta com'è e si può ancora spostare", () => {
    const g = gruppoConMembri(3);
    const id = randomUUID();
    admin(`set session_replication_role = replica; insert into public.group_toppe (id, group_id, tipo, contenuto) values ('${id}', '${g.gruppo}', 'simbolo', '{"foto":"vecchia.jpg"}')`);
    expect(come(g.organizzatore, `update public.group_toppe set ordine = 3, contenuto = '{"foto":"vecchia.jpg"}'::jsonb where id='${id}'`).ok).toBe(true);
    expect(come(g.organizzatore, `update public.group_toppe set contenuto = '{"foto":"nuova.jpg"}'::jsonb where id='${id}'`).ok).toBe(false);
  });
});

describe("bacheca: foto e toppe", () => {
  const voce = (utente: string | null, membro: string, kind: string, contenuto: object) =>
    come(utente, `insert into public.moodboard_items (member_id, kind, content) values ('${membro}', '${kind}', '${JSON.stringify(contenuto)}'::jsonb)`);

  it("al massimo 2 foto o immagini da link per persona; la terza è rifiutata", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    expect(voce(g.utenti[1], m, "foto", { path: "a" }).ok).toBe(true);
    expect(voce(g.utenti[1], m, "immagine_link", { url: "b" }).ok).toBe(true);
    for (const kind of ["foto", "immagine_link"]) {
      const r = voce(g.utenti[1], m, kind, { path: "c" });
      expect(r.ok).toBe(false);
      expect(r.err).toContain("al massimo 2 foto");
    }
  });
  it("il limite è per persona: gli altri hanno le loro 2", () => {
    const g = gruppoConMembri(3);
    for (const u of g.utenti) {
      const m = idMembroDi(g.gruppo, u);
      expect(voce(u, m, "foto", { path: "a" }).ok).toBe(true);
      expect(voce(u, m, "foto", { path: "b" }).ok).toBe(true);
    }
  });
  it("togliendo una foto se ne può aggiungere un'altra", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    voce(g.utenti[1], m, "foto", { path: "a" });
    voce(g.utenti[1], m, "foto", { path: "b" });
    come(g.utenti[1], `delete from public.moodboard_items where content->>'path' = 'a'`);
    expect(voce(g.utenti[1], m, "foto", { path: "c" }).ok).toBe(true);
  });
  it("non si aggira il limite trasformando un'altra voce in foto; una foto già presente si può invece spostare", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    voce(g.utenti[1], m, "foto", { path: "a" });
    voce(g.utenti[1], m, "foto", { path: "b" });
    voce(g.utenti[1], m, "toppa", { tipo: "simbolo", toppa: "luna" });
    const r = come(g.utenti[1], `update public.moodboard_items set kind = 'foto' where kind = 'toppa'`);
    expect(r.ok).toBe(false);
    expect(r.err).toContain("al massimo 2 foto");
    expect(come(g.utenti[1], `update public.moodboard_items set x = 120 where kind = 'foto'`).ok).toBe(true);
  });
  it("le toppe e i ricami non hanno il limite delle foto", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    for (let i = 0; i < 12; i++) expect(voce(g.utenti[1], m, "toppa", { tipo: "simbolo", toppa: `t${i}` }).ok).toBe(true);
    expect(voce(g.utenti[1], m, "ricamo", { celle: "1:1" }).ok).toBe(true);
  });
  it("ogni toppa si attacca una sola volta (un solo esemplare per persona)", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    expect(voce(g.utenti[1], m, "toppa", { tipo: "simbolo", toppa: "luna" }).ok).toBe(true);
    const r = voce(g.utenti[1], m, "toppa", { tipo: "simbolo", toppa: "luna" });
    expect(r.ok).toBe(false);
    expect(r.err).toContain("moodboard_items_una_toppa");
    expect(voce(g.utenti[2], idMembroDi(g.gruppo, g.utenti[2]), "toppa", { tipo: "simbolo", toppa: "luna" }).ok).toBe(true);
  });
});

describe("archivio foto: tetti per persona", () => {
  const riempi = (gruppo: string, membro: string, quante: number) =>
    admin(`insert into storage.objects (bucket_id, name) select 'moodboard', '${gruppo}/${membro}/' || gen_random_uuid() || '.jpg' from generate_series(1, ${quante})`);
  const carica = (utente: string, gruppo: string, membro: string) =>
    come(utente, `insert into storage.objects (bucket_id, name) values ('moodboard', '${gruppo}/${membro}/${randomUUID()}.jpg')`);

  it("un membro comune arriva a 40 file, il 41° è rifiutato", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    riempi(g.gruppo, m, 39);
    expect(carica(g.utenti[1], g.gruppo, m).ok).toBe(true); // il 40°
    expect(carica(g.utenti[1], g.gruppo, m).ok).toBe(false); // il 41°
  });
  it("l'organizzatore arriva a 60", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.organizzatore);
    riempi(g.gruppo, m, 59);
    expect(carica(g.organizzatore, g.gruppo, m).ok).toBe(true);
    expect(carica(g.organizzatore, g.gruppo, m).ok).toBe(false);
  });
  it("il conto è per persona: i 40 file di uno non bloccano gli altri", () => {
    const g = gruppoConMembri(3);
    riempi(g.gruppo, idMembroDi(g.gruppo, g.utenti[1]), 40);
    expect(carica(g.utenti[2], g.gruppo, idMembroDi(g.gruppo, g.utenti[2])).ok).toBe(true);
  });
  it("quando l'archivio di tutto il sito supera 850 MB nessuno carica più", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.utenti[1]);
    const enorme = `${g.gruppo}/${m}/${randomUUID()}.jpg`;
    admin(`insert into storage.objects (bucket_id, name, metadata) values ('moodboard', '${enorme}', '{"size": ${900 * 1024 * 1024}}')`);
    try {
      expect(carica(g.utenti[1], g.gruppo, m).ok).toBe(false);
    } finally {
      admin(`delete from storage.objects where name = '${enorme}'`);
    }
    expect(carica(g.utenti[1], g.gruppo, m).ok).toBe(true);
  });
});

describe("foto del totem (le sceglie l'organizzatore nel sondaggio)", () => {
  const salvaConFoto = (g: { gruppo: string; organizzatore: string }, immagine: string) => {
    const totem = PROFILI.map((p) => ({ profilo: p, nome: TOTEM_PREDEFINITI[p].nome, descrizione: "", immagine: p === "BONUS" ? immagine : "" }));
    return come(g.organizzatore, `select public.save_quiz('${g.gruppo}', '${JSON.stringify(DOMANDE_PREDEFINITE).replace(/'/g, "''")}'::jsonb, '${JSON.stringify(totem).replace(/'/g, "''")}'::jsonb)`);
  };

  it("una foto piccola in formato data è accettata", () => {
    const g = gruppoConMembri(3);
    expect(salvaConFoto(g, "data:image/jpeg;base64," + "A".repeat(1000)).ok).toBe(true);
  });
  it("una foto in formato data troppo pesante (oltre 50 KB) è rifiutata e non si salva niente", () => {
    const g = gruppoConMembri(3);
    const r = salvaConFoto(g, "data:image/jpeg;base64," + "A".repeat(70000));
    expect(r.ok).toBe(false);
    expect(r.err).toMatch(/troppo pesante|violates check/);
    expect(admin(`select count(*) from public.quiz_totems where group_id='${g.gruppo}'`)).toBe("0");
  });
  it("una foto nello Storage nella cartella dell'organizzatore, già caricata, è accettata", () => {
    const g = gruppoConMembri(3);
    const m = idMembroDi(g.gruppo, g.organizzatore);
    const percorso = `${g.gruppo}/${m}/${randomUUID()}.jpg`;
    admin(`insert into storage.objects (bucket_id, name) values ('moodboard', '${percorso}')`);
    expect(salvaConFoto(g, percorso).ok).toBe(true);
  });
  it("un percorso inventato o di un'altra persona è rifiutato", () => {
    const g = gruppoConMembri(3);
    const inventato = `${g.gruppo}/${idMembroDi(g.gruppo, g.organizzatore)}/${randomUUID()}.jpg`; // non è stato caricato
    expect(salvaConFoto(g, inventato).err).toContain("Foto del totem non valida");
    const altroMembro = idMembroDi(g.gruppo, g.utenti[1]);
    const altrui = `${g.gruppo}/${altroMembro}/${randomUUID()}.jpg`;
    admin(`insert into storage.objects (bucket_id, name) values ('moodboard', '${altrui}')`);
    expect(salvaConFoto(g, altrui).err).toContain("Foto del totem non valida");
  });
});
