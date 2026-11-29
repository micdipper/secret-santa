import { describe, expect, it } from "vitest";
import { admin, come, gruppoConMembri, idMembroDi, nuovoUtente } from "./aiuti";

const aggiungi = (utente: string | null, membro: string, kind = "toppa", content: object = { tipo: "simbolo", toppa: "tazza" }) =>
  come(utente, `insert into public.moodboard_items (member_id, kind, content) values ('${membro}', '${kind}', '${JSON.stringify(content)}'::jsonb)`);
const inBacheca = (membro: string, kind: string, content: object) =>
  admin(`insert into public.moodboard_items (member_id, kind, content) values ('${membro}', '${kind}', '${JSON.stringify(content)}'::jsonb)`);
const sbloccati = (utente: string) => come(utente, `select array_to_string(public.my_unlocked_accessories(), ',')`).out;
const salvaLook = (utente: string | null, look: object) => come(utente, `select public.save_avatar('${JSON.stringify(look)}'::jsonb)`);

describe("bacheca (moodboard_items): chi vede e chi modifica", () => {
  const g = gruppoConMembri(3);
  const [org, amico, altro] = g.utenti;
  const mOrg = idMembroDi(g.gruppo, org);
  const mAmico = idMembroDi(g.gruppo, amico);
  inBacheca(mAmico, "toppa", { tipo: "simbolo", toppa: "luna" });

  it("tutto il gruppo vede la bacheca degli altri", () => {
    expect(come(org, `select count(*) from public.moodboard_items where member_id='${mAmico}'`).out).toBe("1");
    expect(come(altro, `select count(*) from public.moodboard_items where member_id='${mAmico}'`).out).toBe("1");
  });
  it("un estraneo e un visitatore non vedono niente", () => {
    expect(come(nuovoUtente(), `select count(*) from public.moodboard_items`).out).toBe("0");
    expect(come(null, `select count(*) from public.moodboard_items`).ok).toBe(false);
  });
  it("ognuno aggiunge alla propria bacheca", () => {
    expect(aggiungi(org, mOrg).ok).toBe(true);
    expect(admin(`select count(*) from public.moodboard_items where member_id='${mOrg}'`)).toBe("1");
  });
  it("nessuno aggiunge alla bacheca di un altro", () => {
    expect(aggiungi(org, mAmico).ok).toBe(false);
    expect(aggiungi(nuovoUtente(), mAmico).ok).toBe(false);
    expect(aggiungi(null, mAmico).ok).toBe(false);
    expect(admin(`select count(*) from public.moodboard_items where member_id='${mAmico}'`)).toBe("1");
  });
  it("ognuno sposta le proprie toppe, ma non quelle degli altri", () => {
    expect(come(amico, `update public.moodboard_items set x = 50 where member_id='${mAmico}'`).ok).toBe(true);
    expect(admin(`select x from public.moodboard_items where member_id='${mAmico}'`)).toBe("50");
    come(org, `update public.moodboard_items set x = 999 where member_id='${mAmico}'`);
    expect(admin(`select x from public.moodboard_items where member_id='${mAmico}'`)).toBe("50");
  });
  it("non si può passare una propria toppa a un altro membro", () => {
    expect(come(amico, `update public.moodboard_items set member_id='${mOrg}' where member_id='${mAmico}'`).ok).toBe(false);
  });
  it("ognuno cancella solo le proprie toppe", () => {
    come(org, `delete from public.moodboard_items where member_id='${mAmico}'`);
    expect(admin(`select count(*) from public.moodboard_items where member_id='${mAmico}'`)).toBe("1");
    expect(come(amico, `delete from public.moodboard_items where member_id='${mAmico}'`).ok).toBe(true);
    expect(admin(`select count(*) from public.moodboard_items where member_id='${mAmico}'`)).toBe("0");
  });
});

describe("save_avatar e premi sbloccati", () => {
  it("senza accesso viene rifiutato", () => {
    expect(salvaLook(null, { capelli: 1 }).ok).toBe(false);
  });
  it("salva un personaggio base e lo aggiorna invece di duplicarlo", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    expect(salvaLook(u, { capelli: 3, pelle: 2 }).ok).toBe(true);
    expect(salvaLook(u, { capelli: 5, pelle: 2 }).ok).toBe(true);
    expect(admin(`select count(*) from public.profiles where user_id='${u}'`)).toBe("1");
    expect(admin(`select look->>'capelli' from public.profiles where user_id='${u}'`)).toBe("5");
  });
  it("un accessorio non sbloccato viene rifiutato e non si salva nulla", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    const prima = admin(`select look::text from public.profiles where user_id='${u}'`);
    for (const acc of ["stellina", "fiocco", "sciarpa", "occhiali"]) {
      const r = salvaLook(u, { capelli: 1, accessori: [acc] });
      expect(r.ok).toBe(false);
      expect(r.err).toContain("non è ancora sbloccato");
    }
    expect(salvaLook(u, { capelli: 1, accessori: ["inventato"] }).ok).toBe(false);
    expect(admin(`select look::text from public.profiles where user_id='${u}'`)).toBe(prima);
  });
  it("completare il sondaggio sblocca la stellina", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    expect(sbloccati(u)).toBe("");
    admin(`insert into public.quiz_results (group_id, user_id, punteggio_impegno, punteggio_esigenza, profilo) values ('${g.gruppo}','${u}',3,3,'IMPEGNO_ALTO_ESIGENTE')`);
    expect(sbloccati(u)).toBe("stellina");
    expect(salvaLook(u, { capelli: 1, accessori: ["stellina"] }).ok).toBe(true);
  });
  it("aprire la busta sblocca gli occhiali", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    admin(`update public.group_members set envelope_opened_at = now() where user_id='${u}' and group_id='${g.gruppo}'`);
    expect(sbloccati(u)).toBe("occhiali");
  });
  it("il fiocco richiede 10 cose in bacheca con foto, ricamo e una toppa per ognuno dei 3 tipi", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    const m = idMembroDi(g.gruppo, u);
    inBacheca(m, "foto", {});
    inBacheca(m, "ricamo", { celle: "1:2:3" });
    inBacheca(m, "toppa", { tipo: "simbolo", toppa: "tazza" });
    inBacheca(m, "toppa", { tipo: "parola", toppa: "comodo" });
    inBacheca(m, "toppa", { tipo: "palette", toppa: "pois" });
    for (let i = 0; i < 4; i++) inBacheca(m, "toppa", { tipo: "simbolo", toppa: "luna" });
    expect(sbloccati(u)).toBe(""); // 9 cose: non basta
    inBacheca(m, "toppa", { tipo: "simbolo", toppa: "neve" });
    expect(sbloccati(u)).toBe("fiocco");
  });
  it("con 10 cose ma senza una foto il fiocco resta bloccato", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    const m = idMembroDi(g.gruppo, u);
    inBacheca(m, "ricamo", { celle: "1:2:3" });
    inBacheca(m, "toppa", { tipo: "parola", toppa: "comodo" });
    inBacheca(m, "toppa", { tipo: "palette", toppa: "pois" });
    for (let i = 0; i < 8; i++) inBacheca(m, "toppa", { tipo: "simbolo", toppa: "luna" });
    expect(sbloccati(u)).toBe("");
  });
  it("un ricamo vuoto non conta come ricamo", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    const m = idMembroDi(g.gruppo, u);
    inBacheca(m, "foto", {});
    inBacheca(m, "ricamo", { celle: "" });
    expect(sbloccati(u)).toBe("");
  });
  it("il premio di un altro non vale per me", () => {
    const g = gruppoConMembri(3);
    admin(`update public.group_members set envelope_opened_at = now() where user_id='${g.utenti[1]}' and group_id='${g.gruppo}'`);
    expect(sbloccati(g.utenti[2])).toBe("");
    expect(salvaLook(g.utenti[2], { capelli: 1, accessori: ["occhiali"] }).ok).toBe(false);
  });
  // Il taglio "Super" si sblocca solo con la Santa Chat, non ancora costruita: finché non esiste è irraggiungibile.
  // Quando arriva la chat, questo test va aggiornato insieme alla funzione private.unlocked_accessories.
  it("taglio Super (12) e capelli olografici (colore 7) restano bloccati finché non esiste la chat", () => {
    const g = gruppoConMembri(3);
    const u = g.utenti[1];
    expect(salvaLook(u, { capelli: "12" }).err).toContain("taglio non è ancora sbloccato");
    expect(salvaLook(u, { capelli: 1, coloreCapelli: "7" }).err).toContain("colore non è ancora sbloccato");
  });
  it("i personaggi si vedono tra compagni di gruppo, non dagli estranei", () => {
    const g = gruppoConMembri(3);
    salvaLook(g.utenti[1], { capelli: 4 });
    expect(come(g.utenti[2], `select look->>'capelli' from public.profiles where user_id='${g.utenti[1]}'`).out).toBe("4");
    expect(come(nuovoUtente(), `select count(*) from public.profiles where user_id='${g.utenti[1]}'`).out).toBe("0");
  });
  it("nessuno modifica il personaggio di un altro", () => {
    const g = gruppoConMembri(3);
    salvaLook(g.utenti[1], { capelli: 4 });
    come(g.utenti[2], `update public.profiles set look='{"capelli": 9}'::jsonb where user_id='${g.utenti[1]}'`);
    expect(admin(`select look->>'capelli' from public.profiles where user_id='${g.utenti[1]}'`)).toBe("4");
  });
});
